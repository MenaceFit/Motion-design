#!/usr/bin/env python3
"""Lien YouTube / TikTok / Instagram (ou fichier local) → vidéo mp4 locale, via yt-dlp.

- Meilleure qualité jusqu'en 1080p (vidéo + audio fusionnés en mp4).
- Instagram demande souvent d'être connecté : --cookies chrome|edge|firefox|safari lit les cookies
  du navigateur où tu es connecté (rien n'est envoyé ailleurs que sur le site lui-même).
- YouTube : yt-dlp a besoin d'un moteur JavaScript (deno, installé par requirements.txt).

Exemples :
  python3 tools/fetch_video.py "https://www.youtube.com/watch?v=..." --out inbox/
  python3 tools/fetch_video.py "https://www.instagram.com/reel/..." --cookies chrome
"""
import argparse, json, re, shutil, sys
from pathlib import Path

URL_RE = re.compile(r"https?://\S+")


def ensure_ffmpeg():
    """Ajoute ffmpeg/ffprobe au PATH si absents (paquet static-ffmpeg, téléchargé au 1er lancement)."""
    if shutil.which("ffmpeg") and shutil.which("ffprobe"):
        return True
    try:
        import static_ffmpeg
        static_ffmpeg.add_paths()
    except Exception as e:  # noqa: BLE001
        print(f"⚠ ffmpeg introuvable et static-ffmpeg indisponible : {e}", file=sys.stderr)
    return bool(shutil.which("ffmpeg") and shutil.which("ffprobe"))


def find_urls(text):
    return [u.rstrip(").,;'\"") for u in URL_RE.findall(text or "")]


def fetch(url, out_dir, cookies=None, max_height=1080, log=print):
    """Télécharge `url` dans out_dir. Retourne (chemin_mp4, titre)."""
    p = Path(url).expanduser()
    if p.is_file():                       # fichier local : rien à télécharger
        return p, p.stem
    import yt_dlp
    ensure_ffmpeg()
    out_dir = Path(out_dir); out_dir.mkdir(parents=True, exist_ok=True)
    h = int(max_height)
    opts = {
        "format": (f"bv*[height<={h}][ext=mp4]+ba[ext=m4a]/bv*[height<={h}]+ba/"
                   f"b[height<={h}][ext=mp4]/b[height<={h}]/b"),
        "merge_output_format": "mp4",
        "outtmpl": str(out_dir / "%(extractor)s_%(id)s.%(ext)s"),
        "restrictfilenames": True,
        "noplaylist": True,
        "quiet": True, "no_warnings": True, "noprogress": True,
        "retries": 3,
    }
    try:
        import deno
        opts["js_runtimes"] = {"deno": {"path": deno.find_deno_bin()}}
    except Exception:  # noqa: BLE001 — deno absent : yt-dlp cherche lui-même deno/node dans le PATH
        pass
    if cookies:
        opts["cookiesfrombrowser"] = (cookies,)
    ff = shutil.which("ffmpeg")
    if ff:
        opts["ffmpeg_location"] = str(Path(ff).parent)
    log(f"⇣ téléchargement : {url}")
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=True)
        if info.get("_type") == "playlist" and info.get("entries"):
            info = next(e for e in info["entries"] if e)
        path = Path(info.get("requested_downloads", [{}])[0].get("filepath") or ydl.prepare_filename(info))
    if path.suffix.lower() != ".mp4" and path.with_suffix(".mp4").exists():
        path = path.with_suffix(".mp4")
    title = info.get("title") or path.stem
    log(f"  ✓ {path.name} · {info.get('width', '?')}x{info.get('height', '?')} · "
        f"{info.get('duration') or 0:.0f} s · « {title[:80]} »")
    if (info.get("height") or 0) and info["height"] < 720:
        log("  ⚠ source en dessous de 720p : l'image finale sera douce")
    return path, title


def main():
    ap = argparse.ArgumentParser(description="Lien YouTube/TikTok/Instagram → mp4 local (yt-dlp).")
    ap.add_argument("urls", nargs="+")
    ap.add_argument("--out", default="inbox")
    ap.add_argument("--cookies", help="navigateur où tu es connecté : chrome | edge | firefox | safari | brave")
    ap.add_argument("--max-height", type=int, default=1080)
    a = ap.parse_args()
    res = []
    for u in a.urls:
        path, title = fetch(u, a.out, a.cookies, a.max_height)
        res.append({"url": u, "file": str(path), "title": title})
    print(json.dumps(res, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
