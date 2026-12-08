#!/usr/bin/env python3
"""Scene pack → meilleurs clips → un edit par compte (puis format « faith » via tools/faith_edit.py).

Un « scene pack » (« 4K free clips for edits ») = une longue suite de plans d'un joueur. Cet outil :
  1. détecte les plans (mêmes coupes que faith_edit : scdet + pics adaptatifs) ;
  2. échantillonne chaque plan à 4 i/s et le note :
       netteté (variance du laplacien, rang dans le pack)   → écarte les plans flous / mal upscalés
       gros plan (peu de pelouse verte à l'image)            → l'émotion (prière, célébration, visage)
       peau visible (YCbCr, 2–35 % de l'image)               → un joueur cadré serré
       mouvement modéré (ni figé, ni chaos)                  → vivant mais lisible
       exposition (ni trop sombre, ni flash blanc)
  3. garde dans chaque plan la meilleure fenêtre de --clip secondes ;
  4. retire les doublons (histogramme couleur trop proche d'un clip déjà pris) ;
  5. répartit le classement entre les comptes (1er → compte A, 2e → compte B, 3e → A…) pour que
     chaque vidéo ait des clips forts et qu'aucune ne soit la copie de l'autre ;
  6. monte chaque edit : meilleur clip en premier (accroche), le reste dans l'ordre du pack ;
  7. --render : enchaîne tools/faith_edit.py --whole (miroir, N&B, texte, musique, QC).

Les notes sont des mesures, pas un jugement de goût : vérifier la planche contact.

Dépendances : ffmpeg, numpy, Pillow.
Exemples :
  python3 tools/pick_clips.py pack1.mp4 pack2.mp4 --accounts chretien,musulman --render
  python3 tools/pick_clips.py pack.mp4 --accounts chretien --duration 12 --clip 2
  python3 tools/pick_clips.py pack.mp4 --accounts chretien,musulman --dry-run   # classement seul
"""
import argparse, json, os, shlex, subprocess, sys, tempfile
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from faith_edit import ROOT, VIDEO_EXT, detect_black_edges, detect_cuts, probe, rel, sh, slug  # noqa: E402

SW, SH_ = 384, 216      # taille d'analyse
FPS_A = 4               # échantillons par seconde


def iter_frames(path, info):
    """Images à 4 i/s, réduites (rgb24 384x216, letterbox si besoin), lues en flux (mémoire bornée)."""
    vf = (info["pre"] + f"fps={FPS_A},scale={SW}:{SH_}:force_original_aspect_ratio=decrease,"
          f"pad={SW}:{SH_}:(ow-iw)/2:(oh-ih)/2")
    proc = subprocess.Popen(["ffmpeg", "-v", "error", "-i", str(path), "-an", "-vf", vf, "-f", "rawvideo",
                             "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    size = SW * SH_ * 3
    while True:
        buf = proc.stdout.read(size)
        if len(buf) < size:
            break
        yield np.frombuffer(buf, np.uint8).reshape(SH_, SW, 3)
    proc.wait()


def frame_metrics(f, prev):
    """Mesures d'une image (rgb uint8). Retourne dict."""
    x = f.astype(np.float32)
    r, g, b = x[..., 0], x[..., 1], x[..., 2]
    y = 0.299 * r + 0.587 * g + 0.114 * b
    lap = y[1:-1, 1:-1] * 4 - y[:-2, 1:-1] - y[2:, 1:-1] - y[1:-1, :-2] - y[1:-1, 2:]
    mx, mn = x.max(-1), x.min(-1)
    sat = (mx - mn) / (mx + 1e-6)
    d = mx - mn + 1e-6
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) * 60
    lit = (y > 30) & (hue <= 160)
    green_hi = (lit & (hue >= 65) & (sat > 0.22)).mean()   # pelouse d'images brutes (diffusion)
    green_lo = (lit & (hue >= 45) & (sat > 0.07)).mean()   # pelouse olive d'images déjà étalonnées
    cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
    cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
    skin = ((cr > 135) & (cr < 175) & (cb > 80) & (cb < 128) & (y > 45)).mean()
    motion = float(np.abs(y - prev).mean()) if prev is not None else None
    t = (y[::12, ::12] - y[::12, ::12].mean()); t = t / (np.linalg.norm(t) + 1e-6)
    return {"sharp": float(lap.var()), "green_hi": float(green_hi), "green_lo": float(green_lo),
            "chroma": float(((mx - mn) / 255)[y > 30].mean()) if (y > 30).any() else 0.0, "struct": t.astype(np.float32), "skin": float(skin),
            "luma": float(y.mean()), "contrast": float(y.std()), "motion": motion, "_y": y}


def hist_sig(f):
    q = (f // 64).astype(np.int32)
    h = np.bincount((q[..., 0] * 16 + q[..., 1] * 4 + q[..., 2]).ravel(), minlength=64).astype(np.float64)
    return h / h.sum()


def analyse_pack(path, min_shot):
    info = probe(path)
    head, tail = detect_black_edges(path, info["dur"])
    cuts = [t for t, _ in detect_cuts(path)]
    bounds = [head] + [t for t in cuts if head < t < tail] + [tail]
    rows, prev = [], None
    for i, f in enumerate(iter_frames(path, info)):
        m = frame_metrics(f, prev)
        prev = m.pop("_y")
        m["t"] = i / FPS_A
        m["sig"] = hist_sig(f)
        rows.append(m)
    shots = []
    for s, e in zip(bounds[:-1], bounds[1:]):
        if e - s < min_shot:
            continue
        idx = [k for k, m in enumerate(rows) if s + 0.12 <= m["t"] <= e - 0.12]
        if len(idx) < 3:
            continue
        shots.append({"src": str(path), "start": round(s, 3), "end": round(e, 3), "idx": idx})
    return info, rows, shots


def score_shots(packs, clip_len):
    """Note chaque plan et choisit sa meilleure fenêtre. La netteté est classée sur tous les packs."""
    allsharp = np.array([rows[k]["sharp"] for _, rows, shots in packs for sh_ in shots for k in sh_["idx"]] or [1.0])
    allmot = np.array([rows[k]["motion"] for _, rows, shots in packs for sh_ in shots for k in sh_["idx"][1:]
                       if rows[k]["motion"] is not None] or [1.0])
    med_mot = float(np.median(allmot)) or 1.0
    out = []
    for info, rows, shots in packs:
        # pack déjà désaturé (ex. edit étalonné) → seuil de saturation bas pour reconnaître la pelouse
        # chroma absolue (la saturation HSV gonfle sur les images sombres) : brut ≈ 0,2+, étalonné ≈ 0,1
        chroma = float(np.median([m["chroma"] for m in rows])) if rows else 0.3
        gkey = "green_hi" if chroma > 0.15 else "green_lo"
        print(f"  {Path(shots[0]['src']).name if shots else ''} : chroma médiane {chroma:.3f} → "
              f"{'images brutes' if gkey == 'green_hi' else 'images déjà étalonnées'}")
        for m in rows:
            m["green"] = m[gkey]
        for sh_ in shots:
            per = []
            for j, k in enumerate(sh_["idx"]):
                m = rows[k]
                sharp = float((allsharp < m["sharp"]).mean())                     # rang 0..1
                close = 1.0 - min(1.0, m["green"] / 0.45)                           # 0 = plan large pelouse
                skin = 1.0 if 0.02 <= m["skin"] <= 0.35 else (m["skin"] / 0.02 if m["skin"] < 0.02 else 0.5)
                mot = m["motion"] if (m["motion"] is not None and j > 0) else med_mot
                motion = max(0.0, 1.0 - abs(np.log((mot + 0.3) / (med_mot + 0.3))) / 1.6)
                expo = 1.0
                if m["luma"] < 35 or m["luma"] > 215: expo = 0.35
                elif m["contrast"] < 22: expo = 0.7
                if mot < 0.25: expo *= 0.5                                          # image figée / carton
                wide = 0.6 if m["green"] > 0.40 else 1.0                              # plan large de jeu
                per.append((0.25 * sharp + 0.40 * close + 0.15 * skin + 0.20 * motion) * expo * wide)
            w = max(1, int(round(clip_len * FPS_A)))
            if len(per) <= w:
                best_j, win = 0, per
            else:
                sums = [sum(per[j:j + w]) for j in range(len(per) - w + 1)]
                best_j = int(np.argmax(sums)); win = per[best_j:best_j + w]
            k0 = sh_["idx"][best_j]
            t0 = max(sh_["start"] + 0.04, rows[k0]["t"] - 0.5 / FPS_A)
            t1 = min(sh_["end"] - 0.04, t0 + clip_len)
            if t1 - t0 < 0.8 * min(clip_len, sh_["end"] - sh_["start"] - 0.1):
                t0 = max(sh_["start"] + 0.04, t1 - clip_len)
            mid = sh_["idx"][min(len(sh_["idx"]) - 1, best_j + w // 2)]
            k_mid = rows[mid]
            out.append({"src": sh_["src"], "shot": [sh_["start"], sh_["end"]], "t0": round(t0, 3), "t1": round(t1, 3),
                        "score": round(float(np.mean(win)), 4), "sig": k_mid["sig"], "struct": k_mid["struct"],
                        "green": round(k_mid["green"], 3), "skin": round(k_mid["skin"], 3),
                        "sharp_rank": round(float((allsharp < k_mid["sharp"]).mean()), 3)})
    return out


def is_dup(c, k, thr):
    """Doublon = mêmes couleurs ET même structure d'image (même scène, même angle)."""
    hist = np.minimum(c["sig"], k["sig"]).sum()
    if hist >= thr and float((c["struct"] * k["struct"]).sum()) >= 0.75:
        return True
    # même moment filmé en deux plans consécutifs (autre cadrage) : se ressemble trop à l'écran
    gap = max(c["shot"][0], k["shot"][0]) - min(c["shot"][1], k["shot"][1])
    return c["src"] == k["src"] and gap < 1.0 and hist >= 0.70


def dedupe(clips, thr):
    keep = []
    for c in sorted(clips, key=lambda c: -c["score"]):
        if not any(is_dup(c, k, thr) for k in keep):
            keep.append(c)
    return keep


def build_edit(clips, out_mp4, fps=30):
    """Concatène les clips (1920x1080, 30 i/s, sans son : la musique est ajoutée par faith_edit)."""
    inputs, fc = [], []
    for i, c in enumerate(clips):
        info = probe(c["src"])
        inputs += ["-ss", f"{c['t0']:.3f}", "-t", f"{c['t1'] - c['t0']:.3f}", "-i", c["src"]]
        n = int(round((c["t1"] - c["t0"]) * fps))
        fc.append(f"[{i}:v]{info['pre']}fps={fps},scale=1920:1080:force_original_aspect_ratio=decrease:flags=lanczos,"
                  f"pad=1920:1080:(ow-iw)/2:(oh-ih)/2,"
                  + (f"crop=iw/{z}:ih/{z},scale=1920:1080:flags=lanczos," if (z := float(c.get("zoom", 1) or 1)) > 1 else "")
                  # top : fraction retirée en haut (score TV / logo de chaîne), côtés rognés d'autant (même ratio)
                  + (f"crop=iw*{1 - tp:.4f}:ih*{1 - tp:.4f}:iw*{tp / 2:.4f}:ih*{tp:.4f},scale=1920:1080:flags=lanczos,"
                     if (tp := float(c.get("top", 0) or 0)) > 0 else "")
                  + f"setsar=1,trim=end_frame={n},setpts=PTS-STARTPTS[v{i}]")
    fc.append("".join(f"[v{i}]" for i in range(len(clips))) + f"concat=n={len(clips)}:v=1:a=0,format=yuv420p[v]")
    sh(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(fc), "-map", "[v]",
        "-c:v", "libx264", "-preset", "fast", "-crf", "16", "-r", str(fps), "-an", str(out_mp4)])


def sheet(clips, out_jpg, title):
    from PIL import Image, ImageDraw
    tw, th = 384, 216
    with tempfile.TemporaryDirectory() as td:
        for i, c in enumerate(clips):
            png = Path(td) / f"{i}.png"
            sh(["ffmpeg", "-v", "error", "-y", "-ss", f"{(c['t0'] + c['t1']) / 2:.3f}", "-i", c["src"], "-frames:v", "1",
                "-vf", f"scale={tw}:{th}:force_original_aspect_ratio=decrease,pad={tw}:{th}:(ow-iw)/2:(oh-ih)/2",
                str(png)], check=False)
            c["thumb"] = np.array(Image.open(png).convert("RGB")) if png.exists() else np.zeros((th, tw, 3), np.uint8)
    cols = min(4, len(clips)); rows = (len(clips) + cols - 1) // cols
    im = Image.new("RGB", (cols * (tw + 4), rows * (th + 30) + 30), (25, 25, 25))
    d = ImageDraw.Draw(im)
    from PIL import ImageFont
    try:
        font = ImageFont.truetype(str(ROOT / "templates/faith-edit/fonts/TikTokSans_600SemiBold.ttf"), 14)
    except OSError:
        font = None
    d.text((6, 8), title, fill=(255, 255, 255), font=font)
    for i, c in enumerate(clips):
        x, y = (i % cols) * (tw + 4), 30 + (i // cols) * (th + 30)
        im.paste(Image.fromarray(c["thumb"]), (x, y))
        d.text((x + 4, y + th + 4), f"#{i + 1} score {c['score']:.2f} · {Path(c['src']).stem[:14]} "
               f"{c['t0']:.1f}-{c['t1']:.1f}s · vert {c['green']:.0%} peau {c['skin']:.0%}", fill=(230, 230, 230), font=font)
    im.save(out_jpg, quality=88)


def run_plan(a):
    """Plan imposé : {"videos": [{"account", "name", "clips": [{"src", "t0", "t1", "zoom"?}], "text"?,
    "caption"?, "hashtags"?: [..]}]}. zoom > 1 recadre le centre (ex. 1.2 pour sortir un score TV du cadre)."""
    plan = json.loads(Path(a.plan).read_text(encoding="utf-8"))
    out = rel(a.out); out.mkdir(parents=True, exist_ok=True)
    seen = {}
    for v in plan["videos"]:                        # garde-fou : un clip ne sert qu'une fois
        for c in v["clips"]:
            k = (c["src"], round(c["t0"], 1))
            if k in seen:
                sys.exit(f"Clip {Path(c['src']).name} {c['t0']} s utilisé deux fois ({seen[k]} et {v['name']})")
            seen[k] = v["name"]
    code, extra = 0, shlex.split(a.faith)
    for v in plan["videos"]:
        cl = [dict(c, score=c.get("score", 0), green=c.get("green", 0), skin=c.get("skin", 0)) for c in v["clips"]]
        stem = f"pick_{v['name']}"
        sheet(cl, out / f"{stem}_clips.jpg", f"{v['name']} — {len(cl)} clips ({sum(c['t1'] - c['t0'] for c in cl):.1f} s)")
        mp4 = out / f"{stem}.mp4"
        build_edit(cl, mp4)
        print(f"● {v['name']} : {len(cl)} clips, {sum(c['t1'] - c['t0'] for c in cl):.1f} s → {mp4}")
        if not a.render:
            continue
        args = []
        if v.get("text"):
            args += ["--text", v["text"]]
        if v.get("caption"):
            args += ["--caption", v["caption"]]
        if v.get("hashtags"):
            args += ["--hashtags", " ".join(v["hashtags"])]
        r = subprocess.run([sys.executable, str(ROOT / "tools" / "faith_edit.py"), str(mp4), "--account", v["account"],
                            "--whole", *args, *extra])
        code = code or r.returncode
    sys.exit(code)


def main():
    p = argparse.ArgumentParser(description="Scene pack(s) → meilleurs clips → un edit par compte.")
    p.add_argument("inputs", nargs="*", help="vidéos ou dossiers (scene packs)")
    p.add_argument("--accounts", default="chretien,musulman", help="comptes séparés par des virgules")
    p.add_argument("--duration", type=float, default=15, help="durée de chaque vidéo (s)")
    p.add_argument("--clip", type=float, default=2.5, help="durée d'un clip (s)")
    p.add_argument("--min-shot", type=float, default=1.2, help="plans plus courts ignorés (s)")
    p.add_argument("--dedupe", type=float, default=0.85, help="seuil de similarité couleur (0–1) pour doublon")
    p.add_argument("--videos", type=int, default=1, help="nombre de vidéos distinctes par compte (0 = le maximum sans réutiliser de clip)")
    p.add_argument("--same", action="store_true", help="mêmes clips pour tous les comptes")
    p.add_argument("--out", default="renders/faith/picks")
    p.add_argument("--dry-run", action="store_true", help="classement + planche, sans montage")
    p.add_argument("--render", action="store_true", help="enchaîner tools/faith_edit.py --whole")
    p.add_argument("--faith", default="", help='options passées à faith_edit.py, ex. --faith="--grade moody"')
    p.add_argument("--ai", action="store_true", help="Claude regarde les clips, choisit, ordonne et écrit textes + légendes")
    p.add_argument("--text-mode", default="ia", choices=["ia", "ref"],
                   help="avec --ai : ia = phrase originale par vidéo · ref = phrase fixe des références")
    p.add_argument("--title", default="", help="titre de la source (aide l'IA : nom du joueur, contexte)")
    p.add_argument("--config", default="templates/faith-edit/accounts.json")
    p.add_argument("--plan", help="plan imposé (JSON) : clips choisis à la main/par Claude, saute l'analyse")
    a = p.parse_args()
    if a.plan:
        return run_plan(a)

    files = []
    for x in a.inputs:
        q = Path(os.path.expanduser(x))
        files += sorted(f for f in q.iterdir() if f.suffix.lower() in VIDEO_EXT) if q.is_dir() else [q]
    files = [f for f in files if f.is_file()]
    if not files:
        sys.exit("Aucune vidéo.")
    base = [x.strip() for x in a.accounts.split(",") if x.strip()]
    out = rel(a.out); out.mkdir(parents=True, exist_ok=True)

    packs = []
    for f in files:
        print(f"▶ analyse {f.name}")
        info, rows, shots = analyse_pack(f, a.min_shot)
        print(f"  {info['w']}x{info['h']} · {info['dur']:.1f} s · {len(shots)} plans exploitables (≥ {a.min_shot} s)")
        packs.append((info, rows, shots))
    clips = dedupe(score_shots(packs, a.clip), a.dedupe)
    dur = lambda cl: sum(c["t1"] - c["t0"] for c in cl)
    print(f"\n{len(clips)} clips candidats après dédoublonnage ({dur(clips):.0f} s)")
    if a.videos <= 0:  # « max » : autant de vidéos que le matériel permet sans réutiliser un clip
        usable = dur(clips) * (0.8 if a.ai else 0.95)   # marge : l'IA écarte une partie des clips
        a.videos = int(max(1, min(10, usable // (len(base) * a.duration))))
        print(f"  mode max → {a.videos} vidéo(s) par compte")
    # un « slot » par vidéo : chretien_v1, musulman_v1, chretien_v2… (classement réparti à tour de rôle)
    accounts = [f"{acc}_v{k}" if a.videos > 1 else acc for k in range(1, a.videos + 1) for acc in base]
    acc_of = {s_: (s_.rsplit("_v", 1)[0] if a.videos > 1 else s_) for s_ in accounts}
    pools = {acc: [] for acc in (accounts[:1] if a.same else accounts)}
    for c in clips:  # tour à tour : le compte le moins rempli prend le meilleur clip restant
        open_ = [acc for acc in pools if dur(pools[acc]) < a.duration - 0.3]
        if not open_:
            break
        target = min(open_, key=lambda acc: (dur(pools[acc]), accounts.index(acc)))
        pools[target].append(c)
    if a.same:
        pools = {acc: list(pools[accounts[0]]) for acc in accounts}
    sel, extra_meta = {}, {}
    if a.ai:
        try:
            import ai_director
            cfg = json.loads(rel(a.config).read_text(encoding="utf-8"))
            print("\n▶ sélection par l'IA")
            ai = ai_director.plan(clips, accounts, acc_of, cfg["accounts"], a.duration, a.text_mode,
                                  title=a.title or files[0].stem,
                                  font_path=ROOT / "templates/faith-edit/fonts/TikTokSans_700Bold.ttf")
            for acc in accounts:
                if ai[acc]["clips"]:
                    sel[acc] = ai[acc]["clips"]
                    extra_meta[acc] = {k: ai[acc][k] for k in ("text", "caption", "hashtags", "why")}
                    print(f"  {acc} : « {ai[acc]['text'].replace(chr(10), ' / ')} » — {ai[acc]['why']}")
            pools = {}
        except Exception as e:  # noqa: BLE001 — IA indisponible ou réponse invalide : on garde les mesures
            print(f"  ⚠ IA indisponible : {e} → sélection par les mesures")
            sel, extra_meta = {}, {}
    for acc, mine in pools.items():
        for c in clips:  # pas assez de clips uniques : on complète avec ceux des autres comptes
            if dur(mine) >= a.duration - 0.3:
                break
            if c not in mine:
                mine.append(c); c["shared"] = True
                print(f"  · {acc} : clip {Path(c['src']).name} {c['t0']:.1f} s partagé avec un autre compte (pack trop court)")
        if dur(mine) < a.duration - 0.3:
            print(f"  ⚠ {acc} : seulement {dur(mine):.1f} s de clips exploitables (demandé {a.duration:.0f} s)")
        if not mine:
            continue
        order = {str(f): i for i, f in enumerate(files)}
        hook, rest = mine[0], sorted(mine[1:], key=lambda c: (order.get(c["src"], 0), c["t0"]))
        sel[acc] = [hook] + rest

    results = []
    for acc, cl in sel.items():
        stem = f"pick_{acc}_{slug(files[0].stem)[:24]}"
        jpg = out / f"{stem}_clips.jpg"
        sheet(cl, jpg, f"{acc} — {len(cl)} clips ({sum(c['t1'] - c['t0'] for c in cl):.1f} s) — accroche = #1")
        meta = [{k: v for k, v in c.items() if k not in ("thumb", "sig", "struct")} for c in cl]
        if acc in extra_meta:
            meta = {"ai": extra_meta[acc], "clips": meta}
        (out / f"{stem}.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"\n● {acc} : {len(cl)} clips → planche {jpg}")
        for i, c in enumerate(cl, 1):
            print(f"   #{i} {Path(c['src']).name} {c['t0']:6.2f}→{c['t1']:6.2f} s  score {c['score']:.2f}  "
                  f"(netteté {c['sharp_rank']:.0%}, vert {c['green']:.0%}, peau {c['skin']:.0%})")
        if a.dry_run:
            continue
        mp4 = out / f"{stem}.mp4"
        build_edit(cl, mp4)
        print(f"   edit monté : {mp4}")
        results.append((acc, mp4))

    if a.render and results:
        extra = shlex.split(a.faith)
        code = 0
        for acc, mp4 in results:
            ai_args = []
            if acc in extra_meta:
                m = extra_meta[acc]
                ai_args = ["--text", m["text"]]
                if m["caption"]:
                    ai_args += ["--caption", m["caption"]]
                if m["hashtags"]:
                    ai_args += ["--hashtags", " ".join(m["hashtags"])]
            r = subprocess.run([sys.executable, str(ROOT / "tools" / "faith_edit.py"), str(mp4), "--account", acc_of[acc],
                                "--whole", *ai_args, *extra])
            code = code or r.returncode
        sys.exit(code)


if __name__ == "__main__":
    main()
