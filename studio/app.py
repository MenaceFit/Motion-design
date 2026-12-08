#!/usr/bin/env python3
"""Faith Studio — appli locale : colle un lien YouTube/TikTok/Instagram → vidéos prêtes à poster.

Lance un petit serveur sur http://127.0.0.1:8765 (accessible uniquement depuis ton ordinateur) et
ouvre le navigateur. Chaque tâche :
  1. télécharge la ou les vidéos (tools/fetch_video.py, yt-dlp, jusqu'en 1080p) ;
  2. découpe en plans, mesure chaque plan, retire les doublons (tools/pick_clips.py) ;
  3. l'IA (Claude) regarde les clips, écarte ceux qui ont du texte/logo/watermark ou sont ratés,
     répartit les clips entre les vidéos sans jamais en réutiliser un, et écrit la phrase,
     la légende et les hashtags de chaque vidéo (tools/ai_director.py) ;
  4. rend chaque vidéo au format des comptes (tools/faith_edit.py : 9:16, miroir, N&B, texte,
     musique, QC).
Sans clé Claude, la sélection se fait par les mesures seules et les textes de la config.

Lancement : python studio/app.py   (ou double-clic sur LANCER-STUDIO.bat / LANCER-STUDIO.command)
"""
import json, mimetypes, os, re, subprocess, sys, threading, time, uuid, webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from fetch_video import ensure_ffmpeg, fetch, find_urls  # noqa: E402

HOST, PORT = "127.0.0.1", int(os.environ.get("STUDIO_PORT", "8765"))
DATA = ROOT / "renders" / "studio"
UPLOADS = DATA / "_uploads"
DOWNLOADS = DATA / "_downloads"
CONF = ROOT / "studio" / "config.json"          # clé API + réglages (gitignoré, reste sur ton PC)
ACCOUNTS = json.loads((ROOT / "templates/faith-edit/accounts.json").read_text(encoding="utf-8"))["accounts"]

JOBS, LOCK = {}, threading.Lock()
QUEUE = []
WAKE = threading.Event()


def load_conf():
    try:
        return json.loads(CONF.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save_conf(c):
    CONF.write_text(json.dumps(c, indent=1), encoding="utf-8")


def has_ai_credentials():
    if load_conf().get("api_key") or os.environ.get("ANTHROPIC_API_KEY"):
        return True
    cfg = Path.home() / ".config" / "anthropic"           # profil `ant auth login`
    return cfg.exists() and any(cfg.rglob("*"))


# ───────────────────────────── tâches ─────────────────────────────
STAGES = [("⇣ téléchargement", "Téléchargement"), ("▶ analyse", "Analyse des plans"),
          ("▶ sélection par l'IA", "L'IA regarde les clips"), ("IA : analyse", "L'IA regarde les clips"),
          ("edit monté", "Montage"), ("▶ pick_", "Rendu 9:16"), ("QC :", "Rendu 9:16")]


def log(job, line):
    line = line.rstrip()
    if not line:
        return
    with LOCK:
        job["log"].append(line)
        job["log"] = job["log"][-400:]
        for key, stage in STAGES:
            if key in line:
                job["stage"] = stage


def collect(job):
    vids = []
    jd = DATA / job["id"]
    for acc in ACCOUNTS:
        for mp4 in sorted((jd / acc).glob("*.mp4")):
            txt = mp4.with_suffix(".txt")
            cap = txt.read_text(encoding="utf-8") if txt.exists() else ""
            man = jd / acc / "manifest.json"
            entry = {}
            if man.exists():
                entry = next((x for x in json.loads(man.read_text(encoding="utf-8")) if x["file"] == mp4.name), {})
            vids.append({"account": acc, "label": ACCOUNTS[acc].get("label", acc), "file": mp4.name,
                         "url": "/media/" + str(mp4.relative_to(DATA)).replace(os.sep, "/"),
                         "caption": cap.strip(), "text": entry.get("text", ""), "qc": entry.get("qc", ""),
                         "duration": entry.get("duration")})
    return vids


def run_job(job):
    conf = load_conf()
    jd = DATA / job["id"]; jd.mkdir(parents=True, exist_ok=True)
    o = job["opts"]
    files, titles = [], []
    for src in job["sources"]:
        if job.get("cancel"):
            raise RuntimeError("annulé")
        try:
            path, title = fetch(src, DOWNLOADS, cookies=o.get("cookies") or conf.get("cookies") or None,
                                log=lambda s: log(job, s))
        except Exception as e:  # noqa: BLE001
            msg = str(e).splitlines()[0][:300]
            log(job, f"✗ téléchargement impossible : {msg}")
            if "instagram" in src and not (o.get("cookies") or conf.get("cookies")):
                log(job, "  → Instagram : choisis ton navigateur (où tu es connecté) dans Réglages › Cookies.")
            continue
        files.append(str(path)); titles.append(title)
    if not files:
        raise RuntimeError("aucune vidéo récupérée")
    job["title"] = " + ".join(titles)[:120]

    cmd = [sys.executable, "-u", str(ROOT / "tools" / "pick_clips.py"), *files,
           "--accounts", ",".join(o["accounts"]), "--videos", str(o["videos"]),
           "--duration", str(o["duration"]), "--clip", str(o["clip"]),
           "--out", str(jd / "picks"), "--render", f"--faith=--out {json.dumps(str(jd))}"]
    if o.get("ai"):
        cmd += ["--ai", "--text-mode", o.get("text_mode", "ia"), "--title", job["title"]]
    env = dict(os.environ, PYTHONIOENCODING="utf-8", PYTHONUTF8="1")
    if conf.get("api_key"):
        env["ANTHROPIC_API_KEY"] = conf["api_key"]
    log(job, "▶ analyse et sélection des clips…")
    proc = subprocess.Popen(cmd, cwd=ROOT, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            text=True, encoding="utf-8", errors="replace")
    job["_proc"] = proc
    for line in proc.stdout:
        log(job, line)
    proc.wait()
    job["videos"] = collect(job)
    if job.get("cancel"):
        raise RuntimeError("annulé")
    if not job["videos"]:
        raise RuntimeError("aucune vidéo produite (voir le journal)")
    if proc.returncode != 0:
        log(job, "⚠ une partie du contrôle qualité a échoué : vérifie les vidéos marquées ÉCHEC")


def worker():
    while True:
        WAKE.wait()
        with LOCK:
            job = QUEUE.pop(0) if QUEUE else None
            if not QUEUE:
                WAKE.clear()
        if not job:
            continue
        job["status"] = "running"; job["started"] = time.time()
        try:
            run_job(job)
            job["status"] = "done"; job["stage"] = "Terminé"
        except Exception as e:  # noqa: BLE001
            job["status"] = "error"; job["stage"] = f"Erreur : {e}"
            job["videos"] = collect(job)
            log(job, f"✗ {e}")
        job["ended"] = time.time()
        job.pop("_proc", None)


def new_job(payload):
    sources = find_urls(payload.get("text", "")) + [u for u in payload.get("uploads", []) if u]
    if not sources:
        raise ValueError("Colle au moins un lien YouTube / TikTok / Instagram ou dépose une vidéo.")
    accounts = [a for a in payload.get("accounts", []) if a in ACCOUNTS] or list(ACCOUNTS)
    opts = {"accounts": accounts,
            "videos": max(0, min(10, int(payload.get("videos", 2)))),
            "duration": max(6.0, min(60.0, float(payload.get("duration", 15)))),
            "clip": max(1.0, min(6.0, float(payload.get("clip", 2.5)))),
            "ai": bool(payload.get("ai", True)),
            "text_mode": "ref" if payload.get("text_mode") == "ref" else "ia",
            "cookies": payload.get("cookies") or ""}
    jid = time.strftime("%Y%m%d-%H%M%S-") + uuid.uuid4().hex[:4]
    job = {"id": jid, "sources": sources, "opts": opts, "status": "queued", "stage": "En attente",
           "log": [], "videos": [], "created": time.time(), "title": ""}
    with LOCK:
        JOBS[jid] = job; QUEUE.append(job)
    WAKE.set()
    return job


def public(job):
    return {k: v for k, v in job.items() if not k.startswith("_")}


# ───────────────────────────── HTTP ─────────────────────────────
class H(BaseHTTPRequestHandler):
    server_version = "FaithStudio/1"

    def log_message(self, *a):  # silencieux
        pass

    def _json(self, obj, code=200):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers(); self.wfile.write(b)

    def _body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return self.rfile.read(n) if n else b""

    def _local_only(self):
        # protège contre les requêtes venues d'autres sites (le serveur n'écoute déjà que 127.0.0.1)
        origin = self.headers.get("Origin")
        if origin and urlparse(origin).hostname not in ("127.0.0.1", "localhost"):
            self._json({"error": "origine refusée"}, 403); return False
        return True

    def do_GET(self):
        u = urlparse(self.path)
        if u.path in ("/", "/index.html"):
            b = (ROOT / "studio" / "index.html").read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers(); self.wfile.write(b); return
        if u.path == "/api/state":
            with LOCK:
                jobs = sorted((public(j) for j in JOBS.values()), key=lambda j: -j["created"])
            c = load_conf()
            return self._json({"jobs": jobs, "accounts": {k: v.get("label", k) for k, v in ACCOUNTS.items()},
                               "ai_ready": has_ai_credentials(), "cookies": c.get("cookies", ""),
                               "key_hint": ("…" + c["api_key"][-4:]) if c.get("api_key") else ""})
        if u.path.startswith("/media/"):
            return self._media(unquote(u.path[len("/media/"):]))
        self._json({"error": "introuvable"}, 404)

    def _media(self, relp):
        p = (DATA / relp).resolve()
        if DATA.resolve() not in p.parents or not p.is_file():
            return self._json({"error": "introuvable"}, 404)
        size = p.stat().st_size
        ctype = mimetypes.guess_type(p.name)[0] or "application/octet-stream"
        rng = re.match(r"bytes=(\d*)-(\d*)", self.headers.get("Range", ""))
        start, end = 0, size - 1
        if rng and (rng.group(1) or rng.group(2)):
            if rng.group(1):
                start = int(rng.group(1)); end = int(rng.group(2)) if rng.group(2) else size - 1
            else:
                start = max(0, size - int(rng.group(2)))
            end = min(end, size - 1)
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        else:
            self.send_response(200)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(end - start + 1))
        if "dl=1" in (urlparse(self.path).query or ""):
            self.send_header("Content-Disposition", f'attachment; filename="{p.name}"')
        self.end_headers()
        with open(p, "rb") as f:
            f.seek(start); left = end - start + 1
            while left > 0:
                chunk = f.read(min(1 << 20, left))
                if not chunk:
                    break
                try:
                    self.wfile.write(chunk)
                except (BrokenPipeError, ConnectionResetError):
                    return
                left -= len(chunk)

    def do_POST(self):
        if not self._local_only():
            return
        u = urlparse(self.path)
        try:
            if u.path == "/api/jobs":
                return self._json(public(new_job(json.loads(self._body() or b"{}"))))
            if u.path == "/api/upload":
                name = parse_qs(u.query).get("name", ["video.mp4"])[0]
                safe = re.sub(r"[^\w.\-]+", "_", Path(name).name)[-80:] or "video.mp4"
                UPLOADS.mkdir(parents=True, exist_ok=True)
                dest = UPLOADS / f"{uuid.uuid4().hex[:6]}_{safe}"
                n = int(self.headers.get("Content-Length") or 0)
                with open(dest, "wb") as f:
                    while n > 0:
                        chunk = self.rfile.read(min(1 << 20, n))
                        if not chunk:
                            break
                        f.write(chunk); n -= len(chunk)
                return self._json({"path": str(dest)})
            if u.path == "/api/settings":
                d = json.loads(self._body() or b"{}"); c = load_conf()
                if "api_key" in d:
                    k = d["api_key"].strip()
                    if k:
                        c["api_key"] = k
                    else:
                        c.pop("api_key", None)
                if "cookies" in d:
                    c["cookies"] = d["cookies"]
                save_conf(c)
                return self._json({"ok": True})
            if u.path.startswith("/api/jobs/") and u.path.endswith("/cancel"):
                job = JOBS.get(u.path.split("/")[3])
                if job:
                    job["cancel"] = True
                    if job.get("_proc"):
                        job["_proc"].terminate()
                    with LOCK:
                        if job in QUEUE:
                            QUEUE.remove(job); job["status"] = "error"; job["stage"] = "Annulé"
                return self._json({"ok": True})
            if u.path.startswith("/api/jobs/") and u.path.endswith("/open"):
                d = DATA / u.path.split("/")[3]
                if d.is_dir():
                    if sys.platform.startswith("win"):
                        os.startfile(d)  # noqa: S606
                    else:
                        subprocess.Popen(["open" if sys.platform == "darwin" else "xdg-open", str(d)])
                return self._json({"ok": True})
        except ValueError as e:
            return self._json({"error": str(e)}, 400)
        self._json({"error": "introuvable"}, 404)


def main():
    DATA.mkdir(parents=True, exist_ok=True)
    print("Faith Studio — vérification de ffmpeg…")
    if not ensure_ffmpeg():
        sys.exit("ffmpeg introuvable. Installe-le (voir studio/README.md) puis relance.")
    threading.Thread(target=worker, daemon=True).start()
    srv = ThreadingHTTPServer((HOST, PORT), H)
    url = f"http://{HOST}:{PORT}/"
    print(f"✔ Studio prêt : {url}   (laisse cette fenêtre ouverte · Ctrl+C pour arrêter)")
    if "--no-browser" not in sys.argv:
        threading.Timer(0.8, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print("\nArrêt.")


if __name__ == "__main__":
    main()
