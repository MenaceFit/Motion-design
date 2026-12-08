#!/usr/bin/env python3
"""Faith football edits — un edit de foot en entrée, N vidéos prêtes à poster en sortie.

Format (analysé sur 3 références, voir references/visual-styles/faith-football-edit.md) :
  - image en miroir horizontal, noir & blanc (ou désaturé « moody »), grain léger, vignette
  - plan recadré en ~4:3, pleine largeur, centré sur fond noir 9:16 (1080x1920)
  - phrase fixe centrée « Fais tout si tu aimes / Jésus. » (ou Allah.), police TikTok Sans,
    blanc + fin contour sombre ; sticker optionnel (« Amen. » pavé blanc, texte noir)
  - musique triste (dossier de l'utilisateur, ou musique originale générée), -14 LUFS
  - découpe en plusieurs vidéos sur les coupes de plan (durée cible réglable)
  - légende + hashtags par vidéo, aperçu, manifest, QC (tools/qc_check.py)

Dépendances : Python 3.9+, ffmpeg/ffprobe dans le PATH, Pillow.
  (musique générée en secours : numpy, soundfile, pedalboard)

Exemples :
  python3 tools/faith_edit.py edit.mp4 --account chretien
  python3 tools/faith_edit.py edit.mp4 --account both --duration 12
  python3 tools/faith_edit.py inbox/ --account musulman --music ~/sons/ --grade moody
  python3 tools/faith_edit.py edit.mp4 --account chretien --dry-run      # plan de découpe seul
"""
import argparse, hashlib, json, os, random, re, shutil, subprocess, sys, tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".mkv", ".webm", ".avi"}
AUDIO_EXT = {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg", ".opus"}


# ───────────────────────────── utilitaires ─────────────────────────────
def sh(cmd, check=True):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if check and r.returncode != 0:
        raise RuntimeError(f"Commande échouée ({r.returncode}) : {' '.join(map(str, cmd))[:300]}\n{r.stderr[-2000:]}")
    return r


def probe(path):
    j = json.loads(sh(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)]).stdout)
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    a = next((s for s in j["streams"] if s["codec_type"] == "audio"), None)
    num, den = map(int, (v.get("avg_frame_rate") or v["r_frame_rate"]).split("/"))
    if not num or not den:
        num, den = map(int, v["r_frame_rate"].split("/"))
    w, h = int(v["width"]), int(v["height"])
    pre = ""
    sar = v.get("sample_aspect_ratio", "1:1")
    if sar and sar not in ("0:1", "1:1") and ":" in sar:  # pixels non carrés → on remet à l'échelle
        sn, sd = map(int, sar.split(":"))
        w = int(round(w * sn / sd / 2) * 2)
    rot = 0
    for sd in v.get("side_data_list", []) or []:
        if "rotation" in sd:
            rot = int(sd["rotation"])
    if abs(rot) in (90, 270):
        w, h = h, w
    if sar and sar not in ("0:1", "1:1") and ":" in sar:
        pre = f"scale={w}:{h},setsar=1,"
    dur = float(j["format"].get("duration") or v.get("duration") or 0)
    return {"w": w, "h": h, "fps": num / den, "dur": dur, "audio": a is not None, "pre": pre}


def slug(s):
    s = re.sub(r"[^A-Za-z0-9._-]+", "_", s).strip("_")
    return s[:60] or "edit"


def stable_int(*parts):
    return int(hashlib.sha1("|".join(map(str, parts)).encode()).hexdigest()[:8], 16)


def rel(p):
    p = Path(os.path.expanduser(str(p)))
    return p if p.is_absolute() else ROOT / p


# ───────────────────────────── analyse de l'edit ─────────────────────────────
def detect_active_area(path, info):
    """Zone utile (retire les bandes noires déjà présentes dans l'edit). Union sur toute la vidéo."""
    r = sh(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-an", "-vf",
            info["pre"] + "fps=2,cropdetect=limit=0.09:round=2:reset=0", "-f", "null", "-"], check=False)
    found = re.findall(r"crop=(\d+):(\d+):(\d+):(\d+)", r.stderr)
    W, H = info["w"], info["h"]
    if not found:
        return (W, H, 0, 0)
    cw, ch, cx, cy = map(int, found[-1])
    # ignorer les détections absurdes (vidéo très sombre) : on garde la frame entière
    if cw < 0.3 * W or ch < 0.3 * H:
        return (W, H, 0, 0)
    return (cw, ch, cx, cy)


def detect_cuts(path, min_score=7.0, ratio=2.5):
    """Coupes de plan : pics du score scdet (ffmpeg), adaptatifs au mouvement local.
    Retourne [(t, score)]. Un pic doit dépasser min_score ET ratio x la médiane locale (±0,5 s)
    et être le maximum sur ±3 images (évite les rafales sur flous / flashs)."""
    r = sh(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-an", "-vf",
            "scale=320:-2,scdet=threshold=100,metadata=print:file=-", "-f", "null", "-"], check=False)
    rows, t = [], None
    for line in r.stdout.splitlines():
        m = re.search(r"pts_time:([\d.]+)", line)
        if m:
            t = float(m.group(1)); continue
        m = re.search(r"lavfi\.scd\.score=([\d.]+)", line)
        if m and t is not None:
            rows.append((t, float(m.group(1))))
    cuts = []
    for i, (t, s) in enumerate(rows):
        if s < min_score:
            continue
        lo, hi = max(0, i - 15), min(len(rows), i + 16)
        neigh = sorted(x[1] for j, x in enumerate(rows[lo:hi], lo) if j != i)
        med = neigh[len(neigh) // 2] if neigh else 0
        local_max = all(s >= rows[j][1] for j in range(max(0, i - 3), min(len(rows), i + 4)))
        if local_max and s >= ratio * max(med, 1.0):
            cuts.append((round(t, 3), round(s, 1)))
    return cuts


def detect_black_edges(path, dur):
    """Noir en tout début / toute fin (fondus d'intro/outro) → à retirer."""
    r = sh(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-an", "-vf",
            "blackdetect=d=0.2:pix_th=0.08", "-f", "null", "-"], check=False)
    head, tail = 0.0, dur
    for s, e in re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", r.stderr):
        s, e = float(s), float(e)
        if s <= 0.05:
            head = max(head, e)
        if e >= dur - 0.1:
            tail = min(tail, s)
    return head, tail


def plan_parts(t0, t1, cuts, target, mn, mx):
    """Découpe [t0, t1] en parties de ~target s, en coupant sur un changement de plan si possible."""
    if mx < 2 * mn:
        mx = 2 * mn
    parts, s = [], t0
    while t1 - s > mx:
        lo, hi = s + mn, min(s + mx, t1 - mn)
        goal = min(max(s + target, lo), hi)
        cands = [(t, sc) for t, sc in cuts if lo <= t <= hi]
        if cands:  # proche de la cible, avec un bonus pour les coupes franches
            e, why = min(cands, key=lambda c: abs(c[0] - goal) - 0.04 * min(c[1], 50))[0], "coupe"
        else:
            e, why = goal, "durée"
        parts.append((s, e, why)); s = e
    parts.append((s, t1, "fin"))
    return parts


# ───────────────────────────── textes ─────────────────────────────
EMOJI = re.compile("[\U0001F000-\U0001FAFF\U00002600-\U000027BF\U00002300-\U000023FF"
                   "\U00002B00-\U00002BFF\uFE0F\u200D]+")


def strip_emoji(text):
    """La police incrustée n'a pas d'emoji (carrés vides) : on les retire du texte à l'écran."""
    clean = EMOJI.sub("", text)
    clean = "\n".join(re.sub(r" {2,}", " ", ln).strip() for ln in clean.split("\n"))
    if clean != text.strip():
        print(f"  ⚠ emoji retirés du texte incrusté (police sans emoji) : « {clean.replace(chr(10), ' ')} »"
              " — garde-les dans la légende", file=sys.stderr)
    return clean


def wrap_lines(text, font, max_w, draw):
    out = []
    for para in text.split("\n"):
        words, cur = para.split(), ""
        for w in words:
            test = (cur + " " + w).strip()
            if cur and draw.textlength(test, font=font) > max_w:
                out.append(cur); cur = w
            else:
                cur = test
        out.append(cur)
    return out


def render_overlay(path, W, H, text, sticker, box, st):
    """PNG transparent plein cadre : phrase centrée + sticker optionnel."""
    from PIL import Image, ImageDraw, ImageFilter, ImageFont
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d, ds = ImageDraw.Draw(img), ImageDraw.Draw(shadow)
    if text:
        size = round(st["font_size"] * W)
        font = ImageFont.truetype(str(rel(st["font"])), size)
        lines = wrap_lines(text, font, 0.86 * W, d)
        lh = size * st["line_spacing"]
        cap = font.getbbox("H")[3] - font.getbbox("H")[1]
        block = cap + lh * (len(lines) - 1)
        b0 = st["text_y"] * H - block / 2 + cap  # baseline de la 1re ligne
        sw = max(1, round(st.get("stroke", 0.0025) * W))
        sa = int(st.get("stroke_alpha", 120))
        for i, ln in enumerate(lines):
            y = b0 + i * lh
            ds.text((W / 2, y + 0.002 * H), ln, font=font, anchor="ms", fill=(0, 0, 0, 150),
                    stroke_width=sw, stroke_fill=(0, 0, 0, 150))
            d.text((W / 2, y), ln, font=font, anchor="ms", fill=(255, 255, 255, 255),
                   stroke_width=sw, stroke_fill=(0, 0, 0, sa))
    if sticker:
        size = round(st["sticker_size"] * W)
        font = ImageFont.truetype(str(rel(st["font_bold"])), size)
        tw = d.textlength(sticker, font=font)
        cap = font.getbbox("H")[3] - font.getbbox("H")[1]
        px, py = 0.016 * W, 0.021 * W
        cy = min(box[1] - 0.036 * H, 0.72 * H)
        x0, x1 = W / 2 - tw / 2 - px, W / 2 + tw / 2 + px
        y0, y1 = cy - cap / 2 - py, cy + cap / 2 + py
        ds.rounded_rectangle((x0, y0 + 0.002 * H, x1, y1 + 0.002 * H), radius=0.011 * W, fill=(0, 0, 0, 110))
        d.rounded_rectangle((x0, y0, x1, y1), radius=0.011 * W, fill=(255, 255, 255, 255))
        d.text((W / 2, cy + cap / 2), sticker, font=font, anchor="ms", fill=(0, 0, 0, 255))
    shadow = shadow.filter(ImageFilter.GaussianBlur(radius=0.004 * W))
    Image.alpha_composite(shadow, img).save(path)


# ───────────────────────────── audio ─────────────────────────────
def list_tracks(src):
    if not src:
        return []
    p = rel(src)
    if p.is_file():
        return [p]
    if p.is_dir():
        return sorted(x for x in p.iterdir() if x.suffix.lower() in AUDIO_EXT)
    return []


def audio_duration(path):
    r = sh(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)], check=False)
    try:
        return float(r.stdout.strip())
    except ValueError:
        return 0.0


def loudest_start(path, dur, step=0.5):
    """Début de la section la plus intense du morceau (souvent refrain / drop), calé sur un creux
    juste avant (début de phrase). Mesure RMS par blocs de 0,5 s."""
    n = int(48000 * step)
    r = sh(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-vn", "-af",
            f"aresample=48000,asetnsamples=n={n}:p=0,astats=metadata=1:reset=1,"
            "ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-", "-f", "null", "-"], check=False)
    rms = []
    for v in re.findall(r"RMS_level=(-?[\d.]+|-inf|inf)", r.stdout):
        rms.append(-120.0 if "inf" in v else float(v))
    w = max(1, int(round(dur / step)))
    if len(rms) <= w:
        return 0.0
    pw = [10 ** (x / 10) for x in rms]
    acc = sum(pw[:w]); best, bi = acc, 0
    for i in range(1, len(pw) - w + 1):
        acc += pw[i + w - 1] - pw[i - 1]
        if acc > best:
            best, bi = acc, i
    j = min(range(max(0, bi - 3), bi + 1), key=lambda k: rms[k])
    return round(j * step, 2)


def gen_music(dur, seed, cache_dir):
    out = Path(cache_dir) / f"sad_{int(dur)}_{seed}.wav"
    if out.exists():
        return out
    r = sh([sys.executable, str(ROOT / "tools" / "music_gen.py"), str(out), "--mood", "sad", "--bpm", "68",
            "--duration", f"{dur + 1.5:.1f}", "--seed", str(seed), "--key", random.Random(seed).choice("ACDEFG")],
           check=False)
    if r.returncode != 0 or not out.exists():
        print("  ⚠ musique générée indisponible (numpy/soundfile/pedalboard ?) → piste muette", file=sys.stderr)
        return None
    return out


def build_audio(out_wav, dur, mode, src_video, seg_start, track, offset, lufs, tmp):
    """Fabrique la piste audio finale (wav 48 kHz stéréo, -14 LUFS / -1,5 dBTP)."""
    raw = Path(tmp) / (Path(out_wav).stem + "_raw.wav")
    fo = max(0.0, dur - 1.0)
    if mode == "none" or (mode in ("music", "gen") and track is None):
        sh(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", f"{dur:.3f}", str(out_wav)])
        return
    if mode == "original":
        cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{seg_start:.3f}", "-i", str(src_video), "-t", f"{dur:.3f}", "-vn"]
        fi = "afade=t=in:d=0.05,"
    else:
        tlen = audio_duration(track)
        loop = ["-stream_loop", "-1"] if tlen and tlen < offset + dur else []
        cmd = ["ffmpeg", "-v", "error", "-y", *loop, "-ss", f"{offset:.3f}", "-i", str(track), "-t", f"{dur:.3f}", "-vn"]
        fi = "afade=t=in:d=0.15," if offset > 0 else ""
    sh(cmd + ["-af", f"{fi}afade=t=out:st={fo:.3f}:d=1.0,aresample=48000", "-ac", "2", str(raw)])
    m = sh(["ffmpeg", "-hide_banner", "-i", str(raw), "-af", f"loudnorm=I={lufs}:TP=-1.5:LRA=11:print_format=json",
            "-f", "null", "-"], check=False).stderr
    js = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", m, re.S)
    if not js:
        shutil.copy(raw, out_wav); return
    j = json.loads(js.group(0))
    if j["input_i"] in ("-inf", "inf"):
        shutil.copy(raw, out_wav); return
    sh(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-af",
        f"loudnorm=I={lufs}:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:"
        f"measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,"
        "aresample=48000", "-ar", "48000", "-ac", "2", str(out_wav)])


# ───────────────────────────── vidéo ─────────────────────────────
GRADES = {
    "bw": "hue=s=0,eq=contrast=1.15:brightness=-0.02:gamma=0.95",
    "moody": "eq=saturation=0.4:contrast=1.1:brightness=-0.04:gamma=0.92",  # refs : SATAVG 6–12
    "none": "null",
}


def video_chain(info, area, st, layout, box_aspect, grade, mirror):
    """Filtres appliqués à l'image source → retourne (chaîne, box=(haut, bas) en px dans 1080x1920)."""
    W, H = st["width"], st["height"]
    aw, ah, ax, ay = area
    f = [info["pre"] + f"fps={st['fps']}", "setsar=1"]
    if mirror:
        f.append("hflip")
        ax = info["w"] - ax - aw  # la zone utile est elle aussi retournée
    if layout == "full":
        f += [f"crop={aw}:{ah}:{ax}:{ay}", f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos", f"crop={W}:{H}"]
        bh = H
    else:
        if layout == "fit":
            cw, ch, cx, cy = aw, ah, ax, ay
        else:  # box : recadrage au ratio cible (≈4:3), centré dans la zone utile
            if aw / ah > box_aspect:
                ch = ah; cw = int(round(ah * box_aspect / 2) * 2); cx = ax + (aw - cw) // 2; cy = ay
            else:
                cw = aw; ch = int(round(aw / box_aspect / 2) * 2); cx = ax; cy = ay + (ah - ch) // 2
        bh = min(H, int(round(W * ch / cw / 2) * 2))
        bw = W if bh < H else int(round(H * cw / ch / 2) * 2)
        f += [f"crop={cw}:{ch}:{cx}:{cy}", f"scale={bw}:{bh}:flags=lanczos"]
    f.append(GRADES[grade])
    if st.get("vignette"):
        f.append("vignette=angle=PI/5")
    if st.get("grain"):
        f.append(f"noise=c0s={int(st['grain'])}:c0f=t")
    top = (H - bh) // 2
    if layout != "full":
        f.append(f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2:black")
    f.append("format=yuv420p")
    return ",".join(f), (top, top + bh)


def encode_part(src, info, s, nframes, chain, overlay, wav, out, st, reverse, crf, preset):
    fps = st["fps"]
    dur = nframes / fps
    eps = 0.25 / max(info["fps"], 1)
    inputs, fc = [], []
    if not reverse:
        inputs += ["-ss", f"{max(0, s - eps):.4f}", "-t", f"{dur + 0.5:.3f}", "-i", str(src)]
        fc.append(f"[0:v]{chain},trim=end_frame={nframes},setpts=PTS-STARTPTS[base]")
        nin = 1
    else:  # lecture à l'envers par blocs de 2 s (mémoire bornée)
        step = 2 * fps
        chunks = [(i, min(step, nframes - i)) for i in range(0, nframes, step)][::-1]
        for k, (i, n) in enumerate(chunks):
            inputs += ["-ss", f"{max(0, s + i / fps - eps):.4f}", "-t", f"{n / fps + 0.5:.3f}", "-i", str(src)]
            fc.append(f"[{k}:v]{chain},trim=end_frame={n},setpts=PTS-STARTPTS,reverse[c{k}]")
        fc.append("".join(f"[c{k}]" for k in range(len(chunks))) + f"concat=n={len(chunks)}:v=1:a=0[base]")
        nin = len(chunks)
    inputs += ["-loop", "1", "-framerate", str(fps), "-i", str(overlay), "-i", str(wav)]
    fc.append(f"[base][{nin}:v]overlay=0:0:shortest=1,format=yuv420p[v]")
    sh(["ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(fc),
        "-map", "[v]", "-map", f"{nin + 1}:a", "-frames:v", str(nframes), "-t", f"{dur:.3f}",
        "-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-profile:v", "high", "-pix_fmt", "yuv420p",
        "-g", str(2 * fps), "-r", str(fps), "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-movflags", "+faststart", str(out)])


def run_qc(path, st):
    r = sh([sys.executable, str(ROOT / "tools" / "qc_check.py"), str(path), "--target", f"{st['width']}x{st['height']}",
            "--fps", str(st["fps"])], check=False)
    status = "ÉCHEC" if r.returncode else ("OK (avert.)" if "⚠" in r.stdout else "OK")
    return status, r.stdout.strip()


def contact_sheet(videos, out_jpg):
    from PIL import Image
    thumbs = []
    with tempfile.TemporaryDirectory() as td:
        for i, (v, dur) in enumerate(videos):
            png = Path(td) / f"{i}.png"
            sh(["ffmpeg", "-v", "error", "-y", "-ss", f"{dur / 2:.2f}", "-i", str(v), "-frames:v", "1",
                "-vf", "scale=270:480", str(png)], check=False)
            if png.exists():
                thumbs.append(Image.open(png).convert("RGB"))
    if not thumbs:
        return
    cols = min(6, len(thumbs)); rows = (len(thumbs) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * 274, rows * 484), (40, 40, 40))
    for i, t in enumerate(thumbs):
        sheet.paste(t, ((i % cols) * 274 + 2, (i // cols) * 484 + 2))
    sheet.save(out_jpg, quality=85)


# ───────────────────────────── orchestration ─────────────────────────────
def load_state(path):
    try:
        return json.loads(Path(path).read_text())
    except (OSError, ValueError):
        return {"count": 0}


def process(src, account, acfg, st, a, cache):
    info = probe(src)
    stem = slug(Path(src).stem)
    out_dir = rel(a.out) / account
    out_dir.mkdir(parents=True, exist_ok=True)
    print(f"\n▶ {Path(src).name} → compte « {acfg.get('label', account)} »  "
          f"({info['w']}x{info['h']}, {info['fps']:.2f} fps, {info['dur']:.1f} s)")

    key = str(Path(src).resolve())
    if key not in cache:
        area = detect_active_area(src, info)
        head, tail = detect_black_edges(src, info["dur"])
        cuts = detect_cuts(src)
        cache[key] = (area, head, tail, cuts)
    area, head, tail, cuts = cache[key]
    t0 = max(head, a.trim_start)
    t1 = min(tail, info["dur"] - a.trim_end)
    if t1 - t0 < 2:
        print("  ✗ edit trop court après retrait des noirs/trim"); return []
    print(f"  zone utile {area[0]}x{area[1]}+{area[2]}+{area[3]} · contenu {t0:.2f}→{t1:.2f} s · {len(cuts)} coupes détectées")

    if a.whole:
        parts = [(t0, t1, "entier")]
    elif a.parts:
        T = (t1 - t0) / a.parts
        parts = plan_parts(t0, t1, cuts, T, 0.6 * T, 1.4 * T)
    else:
        parts = plan_parts(t0, t1, cuts, a.duration, a.min, a.max)
    for i, (s, e, why) in enumerate(parts, 1):
        print(f"    partie {i:02d} : {s:6.2f} → {e:6.2f} s  ({e - s:5.2f} s, fin sur {why})")
    if a.dry_run:
        return []

    grade = a.grade or acfg.get("grade", "bw")
    layout = a.layout or st.get("layout", "box")
    chain, box = video_chain(info, area, st, layout, a.box_aspect or st.get("box_aspect", 4 / 3), grade, not a.no_mirror)
    texts = [strip_emoji(t) for t in ([a.text.replace("\\n", "\n")] if a.text else acfg["texts"])]
    sticker = None if a.no_sticker else (a.sticker if a.sticker is not None else acfg.get("sticker"))
    sticker = strip_emoji(sticker) if sticker else None

    audio_mode = a.audio
    tracks = list_tracks(a.music or acfg.get("music_dir"))
    if audio_mode == "music" and not tracks:
        print("  ⚠ aucune musique trouvée dans", a.music or acfg.get("music_dir"), "→ musique originale générée (ambiance triste)")
        audio_mode = "gen"
    if audio_mode == "original" and not info["audio"]:
        audio_mode = "none"
    random.Random(stable_int(account, a.seed)).shuffle(tracks)

    state_path = out_dir / "state.json"
    state = load_state(state_path)
    results, made = [], []
    with tempfile.TemporaryDirectory() as tmp:
        for i, (s, e, why) in enumerate(parts, 1):
            n = state["count"]
            name = f"{stem}_p{i:02d}"
            mp4 = out_dir / f"{name}.mp4"
            if mp4.exists() and not a.force:
                print(f"  · {mp4.name} existe déjà (--force pour refaire)"); continue
            nframes = max(1, int(round((e - s) * st["fps"])))
            dur = nframes / st["fps"]
            text = texts[n % len(texts)]
            png = Path(tmp) / f"{name}.png"
            render_overlay(png, st["width"], st["height"], text, sticker, box, st)

            track, offset, seed = None, 0.0, stable_int(account, stem, i, a.seed) % 100000
            if audio_mode == "music":
                track = tracks[n % len(tracks)]
                m = re.search(r"@(\d+(?:[.,]\d+)?)$", track.stem)
                if m:
                    offset = float(m.group(1).replace(",", "."))
                elif a.music_offset == "auto":
                    offset = loudest_start(track, dur)
                elif a.music_offset == "random":
                    tl = audio_duration(track)
                    offset = round(random.Random(seed).uniform(0, max(0.0, tl - dur)), 2)
                else:
                    offset = float(a.music_offset)
            elif audio_mode == "gen":
                track = gen_music(dur, seed, tmp)
            wav = Path(tmp) / f"{name}.wav"
            build_audio(wav, dur, audio_mode, src, s, track, offset, a.lufs, tmp)

            print(f"  ● {mp4.name}  {dur:.2f} s · texte « {text.replace(chr(10), ' ')} » · "
                  f"audio {audio_mode}{' ' + track.name + f' @{offset:.1f}s' if track and audio_mode == 'music' else ''}")
            encode_part(src, info, s, nframes, chain, png, wav, mp4, st, a.reverse, a.crf, a.preset)

            caption = a.caption or acfg["captions"][n % len(acfg["captions"])]
            tags = a.hashtags or " ".join(acfg["hashtags"][n % len(acfg["hashtags"])])
            (out_dir / f"{name}.txt").write_text(f"{caption}\n\n{tags}\n", encoding="utf-8")
            qc_status, qc_txt = ("non lancé", "") if a.no_qc else run_qc(mp4, st)
            print(f"    QC : {qc_status}")
            if qc_status == "ÉCHEC":
                print("    " + qc_txt.replace("\n", "\n    "))
            entry = {"file": mp4.name, "source": Path(src).name, "account": account, "part": i,
                     "src_start": round(s, 3), "src_end": round(e, 3), "duration": round(dur, 3),
                     "text": text, "sticker": sticker, "grade": grade, "layout": layout,
                     "mirror": not a.no_mirror, "reverse": a.reverse, "audio": audio_mode,
                     "music": track.name if track and audio_mode == "music" else None, "music_offset": offset,
                     "caption": caption, "hashtags": tags, "qc": qc_status}
            results.append(entry); made.append((mp4, dur))
            state["count"] = n + 1
            state_path.write_text(json.dumps(state))

    if made:
        sheet = out_dir / f"{stem}_apercu.jpg"
        contact_sheet(made, sheet)
        man = out_dir / "manifest.json"
        old = json.loads(man.read_text()) if man.exists() else []
        old = [x for x in old if x["file"] not in {r["file"] for r in results}]
        man.write_text(json.dumps(old + results, ensure_ascii=False, indent=1), encoding="utf-8")
        print(f"  aperçu : {sheet}")
    return results


def main():
    p = argparse.ArgumentParser(description="Edit de foot → vidéos « Fais tout si tu aimes… » prêtes à poster.")
    p.add_argument("inputs", nargs="+", help="fichier(s) vidéo ou dossier(s)")
    p.add_argument("--account", required=True, help="chretien | musulman | both (ou un compte ajouté dans la config)")
    p.add_argument("--config", default="templates/faith-edit/accounts.json")
    p.add_argument("--out", default="renders/faith")
    g = p.add_argument_group("découpe")
    g.add_argument("--duration", type=float, default=15, help="durée cible d'une vidéo (s)")
    g.add_argument("--min", type=float, default=9); g.add_argument("--max", type=float, default=22)
    g.add_argument("--parts", type=int, help="nombre de vidéos voulu (remplace --duration)")
    g.add_argument("--whole", action="store_true", help="ne pas découper")
    g.add_argument("--trim-start", type=float, default=0.0); g.add_argument("--trim-end", type=float, default=0.0)
    g = p.add_argument_group("image")
    g.add_argument("--grade", choices=list(GRADES)); g.add_argument("--layout", choices=["box", "full", "fit"])
    g.add_argument("--box-aspect", type=float, help="ratio du plan recadré (défaut 1.333 = 4:3)")
    g.add_argument("--no-mirror", action="store_true"); g.add_argument("--reverse", action="store_true", help="lecture à l'envers")
    g.add_argument("--text", help="remplace les phrases de la config (\\n = retour ligne)")
    g.add_argument("--sticker"); g.add_argument("--no-sticker", action="store_true")
    g.add_argument("--caption", help="légende TikTok (remplace la rotation de la config)")
    g.add_argument("--hashtags", help="hashtags séparés par des espaces (remplace la rotation)")
    g = p.add_argument_group("audio")
    g.add_argument("--audio", default="music", choices=["music", "gen", "original", "none"])
    g.add_argument("--music", help="fichier ou dossier de musiques (remplace music_dir)")
    g.add_argument("--music-offset", default="auto", help="auto | random | secondes")
    g.add_argument("--lufs", type=float, default=-14)
    g = p.add_argument_group("export")
    g.add_argument("--crf", type=int, default=18); g.add_argument("--preset", default="medium")
    g.add_argument("--seed", type=int, default=1)
    g.add_argument("--dry-run", action="store_true"); g.add_argument("--no-qc", action="store_true")
    g.add_argument("--force", action="store_true")
    a = p.parse_args()

    cfg = json.loads(rel(a.config).read_text(encoding="utf-8"))
    st = cfg["style"]
    accounts = list(cfg["accounts"]) if a.account == "both" else [a.account]
    for acc in accounts:
        if acc not in cfg["accounts"]:
            sys.exit(f"Compte inconnu « {acc} ». Disponibles : {', '.join(cfg['accounts'])}")
    files = []
    for x in a.inputs:
        q = Path(os.path.expanduser(x))
        if q.is_dir():
            files += sorted(f for f in q.iterdir() if f.suffix.lower() in VIDEO_EXT)
        elif q.is_file():
            files.append(q)
        else:
            print(f"⚠ introuvable : {x}")
    if not files:
        sys.exit("Aucune vidéo à traiter.")
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            sys.exit(f"{tool} introuvable dans le PATH.")

    cache, allres = {}, []
    for f in files:
        for acc in accounts:
            allres += process(f, acc, cfg["accounts"][acc], st, a, cache)
    if allres:
        bad = [r for r in allres if r["qc"] == "ÉCHEC"]
        print(f"\n✔ {len(allres)} vidéo(s) dans {rel(a.out)}  ·  QC en échec : {len(bad)}")
        sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
