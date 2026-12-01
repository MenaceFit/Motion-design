#!/usr/bin/env python3
"""Plan « Clarity » (style ref09 : fond blanc, 1 accent, une scène-device par phrase) → vidéo finale.

Étapes : voix (tts_voice.py) → timings mot à mot → scènes calées → SFX fonctionnels synthétisés →
musique « minimal » → mix (ducking) → props Remotion → rendu ClarityStory → finish.sh → qc_check.py.

Schéma du plan (voir projects/clarity-demo/plan.json et la skill clarity-explainer) :
{
  "slug": "focus-choix", "theme": "green" | {"accent": "#..."}, "fps": 60,
  "voice": {"engine": "pico" | "elevenlabs", "speed": 1.05, "pitch": -60},   # + "audio_file" par scène pour une prise fournie
  "music": {"mood": "minimal", "bpm": 112, "seed": 3, "db": -21},
  "scenes": [
    {"type": "title", "text": "Ton focus vaut cher.", "accent": ["cher"], "symbol": "€"},
    {"type": "dial",  "text": "Parce que chaque minute", "serif": ["chaque", "minute"], "body": "…"},
    {"type": "hex",   "text": "Idées perdues. Élan cassé.", "items": [{"text": "Idées perdues", "icon": "bulb"}]},
    {"type": "punch", "text": "Le focus n'est pas un talent. C'est un choix.", "punch": "C'est un choix."},
    {"type": "outro", "handle": "@moncompte", "cta": "Abonne-toi", "hold": 1.6}
  ]
}
Types : title dial focus cards ring hex words serif pills punch outro.
Transitions : "out" par scène (cut whipUp whipDown whipLeft whipRight zoomIn zoomOut blur) ; le "in" de la
scène suivante reprend le même mouvement (continuité du geste). Défauts = grammaire mesurée sur ref09.

Usage : python3 tools/clarity_build.py projects/<slug>/plan.json [--out renders/] [--preview] [--no-render] [--concurrency 2]
"""
import argparse, json, os, re, shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TPL = ROOT / "templates" / "remotion-kinetic"
TOOLS = ROOT / "tools"
PY = sys.executable
CHROME = "/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell"

# Transition de sortie par défaut de chaque type (séquence de ref09)
DEFAULT_OUT = {"title": "cut", "dial": "whipDown", "focus": "whipLeft", "cards": "zoomIn", "ring": "cut", "hex": "zoomOut",
               "words": "cut", "serif": "cut", "pills": "blur", "punch": "cut", "outro": "cut"}
PRE = 0.12      # la scène apparaît 0,12 s avant son premier mot (l'œil précède l'oreille)


def run(cmd, **kw):
    subprocess.run([str(c) for c in cmd], check=True, **kw)


def norm(w):
    return re.sub(r"[^\wÀ-ÿœæ'’-]", "", w).upper()


def tokens_for_lines(words, lines):
    """words.json (blocs fusionnés, MAJUSCULES) → jetons d'affichage (casse et ponctuation d'origine) par ligne."""
    flat = {}
    for w in words:
        parts = w["text"].split()
        n = sum(len(p) for p in parts) or 1
        t, c = w["start"], 0
        for p in parts:
            s = w["start"] + (w["end"] - w["start"]) * c / n
            c += len(p)
            flat.setdefault(w["line"], []).append({"start": round(s, 3)})
    out = {}
    for li, ln in enumerate(lines):
        disp = [tk for tk in ln.split() if norm(tk)]
        ts = flat.get(li, [])
        if len(ts) != len(disp) and ts:  # sécurité : redistribuer
            a, b = ts[0]["start"], ts[-1]["start"] + 0.3
            ts = [{"start": a + (b - a) * i / max(1, len(disp))} for i in range(len(disp))]
        toks = [{"text": d, "start": x["start"]} for d, x in zip(disp, ts)]
        for i, tk in enumerate(toks):
            tk["end"] = toks[i + 1]["start"] if i + 1 < len(toks) else tk["start"] + 0.35
        out[li] = toks
    return out


def find_seq(toks, text, frm=0):
    """index du premier jeton de `text` dans toks (recherche à partir de frm)."""
    want = [norm(x) for x in text.split() if norm(x)]
    if not want: return None
    for i in range(frm, len(toks) - len(want) + 1):
        if [norm(toks[i + k]["text"]) for k in range(len(want))] == want:
            return i
    for i in range(frm, len(toks)):  # repli : premier mot seul
        if norm(toks[i]["text"]) == want[0]: return i
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("plan"); ap.add_argument("--out", default=str(ROOT / "renders"))
    ap.add_argument("--preview", action="store_true", help="30 fps (rendu ~2× plus rapide)")
    ap.add_argument("--no-render", action="store_true"); ap.add_argument("--concurrency", type=int, default=2)
    a = ap.parse_args()
    plan = json.load(open(a.plan, encoding="utf-8"))
    slug = plan.get("slug", Path(a.plan).parent.name)
    out = Path(a.out); out.mkdir(parents=True, exist_ok=True)
    work = out / f"{slug}_work"; work.mkdir(exist_ok=True)
    scenes = plan["scenes"]

    # 1) voix ─────────────────────────────────────────────────────────────
    voiced = [i for i, s in enumerate(scenes) if s.get("text", "").strip()]
    lines = [{"text": scenes[i]["text"], **{k: scenes[i][k] for k in ("pause", "audio_file", "voice") if k in scenes[i]}} for i in voiced]
    json.dump(lines, open(work / "script.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    v = plan.get("voice") or {"engine": "pico"}
    # prise fournie : "audio_file" PAR SCÈNE (une prise par phrase : export ElevenLabs, enregistrement…)
    run([PY, TOOLS / "tts_voice.py", work / "script.json", work, "--engine", v.get("engine", "pico"),
         "--speed", v.get("speed", 1.05), "--pitch", v.get("pitch", 0), "--gap", v.get("gap", 0.12)])
    words = json.load(open(work / "words.json", encoding="utf-8"))
    toks = tokens_for_lines(words, [l["text"] for l in lines])

    # 2) scènes calées sur la voix ────────────────────────────────────────
    out_sc = []
    for k, i in enumerate(voiced):
        s = scenes[i]; tk = toks.get(k, [])
        acc = {norm(x) for x in s.get("accent", [])}; ser = {norm(x) for x in s.get("serif", [])}
        ws = [{**w, "kind": "serif" if norm(w["text"]) in ser else "accent" if norm(w["text"]) in acc else "normal"} for w in tk]
        out_sc.append({"src": s, "words": ws, "start": max(0.0, ws[0]["start"] - PRE) if ws else 0.0, "last": ws[-1]["end"] if ws else 0.0})
    if out_sc:
        out_sc[0]["start"] = 0.0
        if out_sc[0]["words"]:  # 1re image jamais vide : le 1er mot (flou → net) part dès la frame 0, avant la voix
            out_sc[0]["words"][0]["start"] = min(out_sc[0]["words"][0]["start"], 0.02)
    final = []
    for k, o in enumerate(out_sc):
        s = o["src"]
        end = out_sc[k + 1]["start"] if k + 1 < len(out_sc) else o["last"] + s.get("hold", 0.9)
        d = {"type": s["type"], "start": round(o["start"], 3), "end": round(end, 3), "words": o["words"],
             "out": s.get("out", DEFAULT_OUT.get(s["type"], "cut"))}
        for key in ("body", "symbol", "lead", "icon", "from", "to", "max", "suffix", "deco", "handle", "cta"):
            if key in s: d[key] = s[key]
        if "body" in s: d["bodyAt"] = round(d["start"] + s.get("body_delay", 0.35), 3)
        ws = o["words"]
        if s.get("items"):
            items, pos = [], 0
            for j, it in enumerate(s["items"]):
                idx = find_seq(ws, it.get("say", it["text"]), pos)
                if idx is not None:
                    at = ws[idx]["start"]; pos = idx + 1
                else:
                    at = d["start"] + 0.3 + (d["end"] - d["start"] - 0.6) * j / max(1, len(s["items"]))
                items.append({"text": it["text"], "at": round(at, 3), **{x: it[x] for x in ("icon", "filled") if x in it}})
            if items:  # pas d'écran vide : le 1er élément part avec le plan (il anticipe la voix)
                items[0]["at"] = round(min(items[0]["at"], d["start"] + 0.02), 3)
            d["items"] = items
        if s.get("cards"):
            d["cards"] = [{**c, "at": round(d["start"] + s.get("cards_delay", 0.45) + 0.28 * j, 3)} for j, c in enumerate(s["cards"])]
        if s["type"] == "punch":
            p = find_seq(ws, s["punch"]) if s.get("punch") else None
            if p is None:  # défaut : dernière phrase
                stops = [j for j, w in enumerate(ws[:-1]) if w["text"][-1] in ".!?…"]
                p = stops[-1] + 1 if stops else max(1, len(ws) - 2)
            d["punchAt"] = p
        final.append(d)
    # outro (non parlée) éventuelle
    for s in scenes:
        if s["type"] == "outro":
            st = (final[-1]["end"] if final else 0.0)
            final.append({"type": "outro", "start": round(st, 3), "end": round(st + s.get("hold", 1.6), 3), "words": [],
                          **{x: s[x] for x in ("handle", "cta") if x in s}})
    for k in range(1, len(final)):  # continuité du geste : l'entrée reprend la sortie précédente
        final[k]["in"] = final[k - 1]["out"]
    duration = round(final[-1]["end"], 3)

    # 3) SFX fonctionnels ─────────────────────────────────────────────────
    sfxdir = work / "sfx"
    if not (sfxdir / "pop_01.wav").exists():
        run([PY, TOOLS / "sfx_synth.py", sfxdir, "--seed", plan.get("sfx_seed", 7), "--variants", 3], stdout=subprocess.DEVNULL)
    S = lambda name, n: str(sfxdir / f"{name}_{(n % 3) + 1:02d}.wav")
    ev, n = [], 0
    def add(name, at, vol, why):
        nonlocal n
        ev.append({"src": S(name, n), "at": round(max(0, at), 3), "volume": vol, "why": why}); n += 1
    for d in final:
        st, en = d["start"], d["end"]
        if d.get("in") in ("whipUp", "whipDown", "whipLeft", "whipRight", "zoomIn", "zoomOut"):
            add("whoosh_in", st - 0.2, 0.3, f"transition {d['in']}")
        elif d.get("in") == "blur":
            add("swish", st - 0.1, 0.22, "transition flou")
        T = d["type"]; ws = d["words"]
        if T == "title":
            add("sub_hit", 0.02, 0.28, "impact du 1er mot (flou → net)")
            for w in ws:
                if w["kind"] != "normal": add("shimmer", w["start"], 0.26, f"mot-clé « {w['text']} »")
        if T == "dial":
            k = 0.5
            while st + k < en - 0.1: add("tick", st + k, 0.16, "cran d'aiguille"); k += 0.5
        if T == "focus": add("pop", st + 0.15, 0.18, "picto central (focus)")
        if T == "cards":
            for c in d.get("cards", []): add("pop", c["at"], 0.2, "carte qui apparaît")
        if T == "ring":
            span = max(0.4, (en - st) - 0.35); nt = min(14, abs(d.get("to", 10) - d.get("from", 0)))
            for j in range(int(nt)): add("tick", st + 0.1 + span * j / max(1, nt), 0.13, "compteur")
            add("blip_up", st + 0.1 + span, 0.18, "compteur arrivé")
        if T == "hex":
            for it in d.get("items", []): add("pop", it["at"], 0.3, f"hexagone « {it['text']} »")
        if T == "words":
            for w in ws: add("click", w["start"], 0.15, f"mot « {w['text']} »")
        if T == "pills":
            for it in d.get("items", []): add("pop", it["at"], 0.22, f"pastille « {it['text']} »")
        if T == "punch" and ws:
            tb = ws[d["punchAt"]]["start"]
            add("swish", tb - 0.1, 0.24, "panoramique vers la punchline")
            add("shimmer", tb + 0.32, 0.3, "ellipse dessinée")
        if T == "outro":
            add("sub_hit", st + 0.02, 0.25, "logo"); add("shimmer", st + 0.35, 0.2, "pseudo")
    json.dump(ev, open(work / "sfx.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    # 4) musique + mix ────────────────────────────────────────────────────
    m = plan.get("music") or {}
    if m is not None and m.get("mood", "minimal") != "none":
        run([PY, TOOLS / "music_gen.py", work / "music.wav", "--mood", m.get("mood", "minimal"), "--bpm", m.get("bpm", 112),
             "--duration", duration + 0.5, "--seed", m.get("seed", 3), "--key", m.get("key", "C"),
             *(["--drop", m["drop"]] if "drop" in m else [])], stdout=subprocess.DEVNULL)
        music = ["--music", work / "music.wav", "--music-db", m.get("db", -21), "--duck-db", m.get("duck", 8)]
    else:
        music = []
    run([PY, TOOLS / "mix_audio.py", work / "master.wav", "--voice", work / "voice.wav", *music, "--sfx", work / "sfx.json", "--duration", duration])
    pub = TPL / "public" / "projects" / slug; pub.mkdir(parents=True, exist_ok=True)
    shutil.copy(work / "master.wav", pub / "master.wav")

    props = {"theme": plan.get("theme", "green"), "scenes": final, "audio": f"projects/{slug}/master.wav", "duration": duration}
    json.dump(props, open(work / "props.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    events = [{"start": w["start"]} for d in final for w in d["words"]]
    json.dump(events, open(work / "events.json", "w"), indent=0)
    print(f"{len(final)} scènes · {duration:.2f} s · {len(ev)} SFX → {work}")
    if a.no_render:
        return

    # 5) rendu + finition + QC ────────────────────────────────────────────
    fps = 30 if a.preview else plan.get("fps", 60)
    comp = "ClarityStory30" if fps == 30 else "ClarityStory"
    env = dict(os.environ); env.setdefault("CHROMIUM_PATH", CHROME)
    raw, fin = out / f"{slug}_raw.mp4", out / f"{slug}.mp4"
    run(["npx", "remotion", "render", "src/index.ts", comp, raw, f"--props={work / 'props.json'}", "--crf=16",
         f"--concurrency={a.concurrency}", "--log=error"], cwd=TPL, env=env)
    run([TOOLS / "finish.sh", raw, fin])
    q = subprocess.run([PY, str(TOOLS / "qc_check.py"), str(fin), "--fps", str(fps), "--events", str(work / "events.json")],
                       capture_output=True, text=True)
    print(q.stdout[-2500:])
    (work / "qc.txt").write_text(q.stdout)


if __name__ == "__main__":
    main()
