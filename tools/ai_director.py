#!/usr/bin/env python3
"""Directeur artistique IA (Claude) pour les vidéos « foi » : regarde les clips, choisit, écrit.

Appelé par tools/pick_clips.py --ai. Entrée : les clips candidats déjà mesurés (netteté, gros plan,
mouvement…). L'IA reçoit des planches d'images (3 images par clip : début, milieu, fin) et décide :
  - quels clips sont inutilisables (texte incrusté, logo/watermark, flou, carton, écran noir…) ;
  - la répartition des clips entre les vidéos (aucun clip réutilisé, vidéos qui ne se ressemblent pas) ;
  - l'ordre de chaque vidéo (accroche émotionnelle en premier, montée, fin forte) ;
  - le texte affiché (mode « ia ») ou la phrase fixe des références (mode « ref ») ;
  - la légende TikTok et les hashtags de chaque vidéo.
Le code vérifie ensuite tout (identifiants valides, zéro doublon, durée cible) et complète si besoin
avec le classement mesuré.

Identifiants : variable ANTHROPIC_API_KEY, ou `ant auth login`, ou la clé enregistrée dans le Studio.
"""
import base64, io, json, os, subprocess, tempfile
from pathlib import Path

MODEL = "claude-opus-5-5"
MAX_CLIPS = 48          # au-delà, on envoie les mieux notés
PER_SHEET = 8           # clips par planche (2 colonnes × 4 lignes)
TW, TH = 256, 144       # vignette


class AIUnavailable(RuntimeError):
    pass


def make_client(api_key=None):
    try:
        import anthropic
    except ImportError as e:
        raise AIUnavailable("paquet « anthropic » non installé (pip install anthropic)") from e
    key = api_key or os.environ.get("ANTHROPIC_API_KEY")
    profile = Path.home() / ".config" / "anthropic"          # `ant auth login`
    if not (key or os.environ.get("ANTHROPIC_AUTH_TOKEN") or (profile.exists() and any(profile.rglob("*")))):
        raise AIUnavailable("aucune clé Claude (ajoute-la dans Réglages du Studio, ou variable ANTHROPIC_API_KEY)")
    try:
        return anthropic.Anthropic(api_key=key) if key else anthropic.Anthropic()
    except Exception as e:  # noqa: BLE001 — pas de clé ni de profil `ant auth login`
        raise AIUnavailable(f"aucun identifiant Claude ({e})") from e


# ───────────────────────── planches d'images ─────────────────────────
def _frame(src, t):
    from PIL import Image
    r = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{max(0.0, t):.3f}", "-i", str(src), "-frames:v", "1",
                        "-vf", f"scale={TW}:{TH}:force_original_aspect_ratio=decrease,pad={TW}:{TH}:(ow-iw)/2:(oh-ih)/2",
                        "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True)
    try:
        return Image.open(io.BytesIO(r.stdout)).convert("RGB")
    except Exception:  # noqa: BLE001
        return Image.new("RGB", (TW, TH))


def build_sheets(clips, font_path=None):
    """Planches JPEG : chaque clip = 3 images (début / milieu / fin) + son numéro en gros."""
    from PIL import Image, ImageDraw, ImageFont
    try:
        font = ImageFont.truetype(str(font_path), 26) if font_path else ImageFont.load_default()
    except OSError:
        font = ImageFont.load_default()
    sheets = []
    for s0 in range(0, len(clips), PER_SHEET):
        group = clips[s0:s0 + PER_SHEET]
        cw, ch = 3 * TW + 8, TH + 40
        rows = (len(group) + 1) // 2
        im = Image.new("RGB", (2 * cw + 12, rows * ch + 4), (18, 18, 18))
        d = ImageDraw.Draw(im)
        for i, c in enumerate(group):
            x, y = (i % 2) * (cw + 12), (i // 2) * ch + 4
            span = c["t1"] - c["t0"]
            for j, t in enumerate((c["t0"] + 0.12, c["t0"] + span / 2, c["t1"] - 0.12)):
                im.paste(_frame(c["src"], t), (x + j * (TW + 4), y + 34))
            d.text((x + 4, y + 2), f"C{c['_id']}  ({span:.1f} s)", fill=(255, 220, 0), font=font)
        buf = io.BytesIO(); im.save(buf, "JPEG", quality=82)
        sheets.append(buf.getvalue())
    return sheets


# ───────────────────────── prompt + schéma ─────────────────────────
SYSTEM = """Tu es le directeur artistique de deux comptes TikTok francophones qui publient des edits de \
football émotionnels sur le thème de la foi : un compte chrétien et un compte musulman.

Format de chaque vidéo (appliqué ensuite automatiquement, ne le décris pas) : 9:16, image en miroir, noir et \
blanc, plan 4:3 centré sur fond noir, musique triste, une phrase courte en blanc au milieu de l'écran.
Ce qui marche : gros plans de joueurs (visage, larmes, prière, regard vers le ciel, mains jointes, genou à \
terre, célébration intime, solitude dans le stade), gestes lents, émotion lisible en noir et blanc.
Ce qui ne marche pas : plans larges de jeu où l'on ne voit personne, foule seule, images floues ou figées, \
écrans noirs, cartons/titres, et SURTOUT tout clip qui montre du texte incrusté, un logo, un watermark, \
un pseudo, un sous-titre, un bandeau de score TV ou un habillage de chaîne : ceux-là sont inutilisables (on ne \
réutilise jamais le marquage d'un autre créateur). Un tableau d'affichage du stade filmé naturellement reste \
acceptable. Écarte aussi un clip dont les 3 images ne montrent pas la même scène (coupe au milieu du clip).

Règles de montage :
- un clip n'apparaît que dans UNE seule vidéo ; deux vidéos ne doivent pas se ressembler (évite de mettre \
dans deux vidéos le même moment filmé sous deux angles) ;
- le premier clip de chaque vidéo est l'accroche : le plan le plus fort émotionnellement ;
- ensuite une progression (tension → émotion → apaisement ou geste de foi en dernier) ;
- respecte la durée visée : la somme des durées des clips doit l'atteindre sans la dépasser de plus d'un clip.

Textes : français, sans emoji dans la phrase affichée. Respectueux de la foi de chaque compte (Jésus/Dieu \
pour le compte chrétien, Allah pour le compte musulman ; jamais de moquerie, jamais de comparaison entre \
religions). Légendes TikTok courtes et naturelles, 1 emoji maximum, 6 à 8 hashtags pertinents (foi + foot, \
nom du joueur si le titre de la source l'indique). Chaque vidéo a une légende et une combinaison de \
hashtags différentes."""

TEXT_RULES = {
    "ia": """Phrase affichée (champ « text ») : écris une phrase originale pour chaque vidéo, dans l'esprit \
de la référence « Fait tout si tu aimes\\nJésus. » : deux lignes séparées par \\n, ligne 1 de 2 à 5 mots \
(≤ 24 caractères), ligne 2 de 1 à 3 mots (≤ 16 caractères) qui se termine par un point. Ton : intime, \
simple, en lien avec l'émotion des clips choisis (défaite, larmes, persévérance, gratitude, prière). \
Toutes les phrases doivent être différentes entre elles.""",
    "ref": """Phrase affichée (champ « text ») : recopie exactement la phrase de référence du compte donnée \
ci-dessous, sans la modifier.""",
}


def schema(slots, n_clips):
    return {
        "type": "object",
        "properties": {
            "rejected": {"type": "array", "items": {
                "type": "object",
                "properties": {"id": {"type": "integer"}, "reason": {"type": "string"}},
                "required": ["id", "reason"], "additionalProperties": False}},
            "videos": {"type": "array", "items": {
                "type": "object",
                "properties": {
                    "slot": {"type": "string", "enum": slots},
                    "clip_ids": {"type": "array", "items": {"type": "integer"}},
                    "why": {"type": "string"},
                    "text": {"type": "string"},
                    "caption": {"type": "string"},
                    "hashtags": {"type": "array", "items": {"type": "string"}},
                },
                "required": ["slot", "clip_ids", "why", "text", "caption", "hashtags"],
                "additionalProperties": False}},
        },
        "required": ["rejected", "videos"],
        "additionalProperties": False,
    }


def plan(clips, slots, acc_of, accounts_cfg, duration, text_mode="ia", title="", api_key=None,
         font_path=None, log=print):
    """Retourne {slot: {"clips": [clip...], "text", "caption", "hashtags", "why"}}.

    clips : candidats triés par score (dict avec src, t0, t1, score…). Lève AIUnavailable si l'IA
    ne peut pas être appelée ; le code appelant retombe alors sur la sélection mesurée.
    """
    client = make_client(api_key)
    cand = clips[:MAX_CLIPS]
    for i, c in enumerate(cand, 1):
        c["_id"] = i
    log(f"  IA : préparation de {len(cand)} clips ({(len(cand) + PER_SHEET - 1) // PER_SHEET} planches)…")
    sheets = build_sheets(cand, font_path)

    acc_lines = []
    for s in slots:
        acc = acc_of[s]; cfg = accounts_cfg[acc]
        ref = cfg["texts"][0].replace("\n", "\\n")
        acc_lines.append(f"- {s} : {cfg.get('label', acc)} · phrase de référence « {ref} »"
                         + (f" · sticker « {cfg['sticker']} »" if cfg.get("sticker") else ""))
    table = "\n".join(f"C{c['_id']} : {c['t1'] - c['t0']:.1f} s · score mesuré {c['score']:.2f} "
                      f"(netteté {c['sharp_rank']:.0%}, pelouse {c['green']:.0%})" for c in cand)
    brief = (f"Titre de la source : « {title or 'inconnu'} »\n"
             f"Durée visée par vidéo : {duration:.0f} s.\n"
             f"Vidéos à produire ({len(slots)}) :\n" + "\n".join(acc_lines) + "\n\n"
             + TEXT_RULES[text_mode] + "\n\n"
             "Clips candidats (numéro, durée, mesures automatiques indicatives — ton regard prime) :\n" + table +
             "\n\nRegarde les planches : chaque clip y est montré par 3 images (début, milieu, fin). "
             "Liste d'abord les clips inutilisables dans « rejected », puis compose les vidéos.")
    content = []
    for k, jpg in enumerate(sheets, 1):
        content.append({"type": "text", "text": f"Planche {k}/{len(sheets)}"})
        content.append({"type": "image", "source": {"type": "base64", "media_type": "image/jpeg",
                                                     "data": base64.standard_b64encode(jpg).decode()}})
    content.append({"type": "text", "text": brief})

    import anthropic
    log(f"  IA : analyse des images par Claude ({MODEL})…")
    try:
        with client.beta.messages.stream(
            model=MODEL,
            max_tokens=32000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            thinking={"type": "adaptive"},
            output_config={"effort": "medium",
                           "format": {"type": "json_schema", "schema": schema(slots, len(cand))}},
            system=SYSTEM,
            messages=[{"role": "user", "content": content}],
        ) as stream:
            resp = stream.get_final_message()
    except anthropic.AuthenticationError as e:
        raise AIUnavailable("clé Claude refusée (vérifie-la dans les réglages)") from e
    except anthropic.PermissionDeniedError as e:
        raise AIUnavailable(f"accès refusé par l'API Claude : {e.message}") from e
    except anthropic.RateLimitError as e:
        raise AIUnavailable("limite d'utilisation de l'API Claude atteinte, réessaie plus tard") from e
    except anthropic.APIStatusError as e:
        raise AIUnavailable(f"erreur API Claude {e.status_code} : {e.message}") from e
    except anthropic.APIConnectionError as e:
        raise AIUnavailable("impossible de joindre l'API Claude (connexion internet ?)") from e
    if resp.stop_reason == "refusal":
        raise AIUnavailable("Claude a refusé la demande")
    if resp.stop_reason == "max_tokens":
        raise AIUnavailable("réponse IA tronquée")
    text = next((b.text for b in resp.content if b.type == "text"), "")
    try:
        data = json.loads(text)
    except ValueError as e:
        raise AIUnavailable("réponse IA illisible") from e
    u = resp.usage
    log(f"  IA : réponse reçue ({u.input_tokens} jetons en entrée, {u.output_tokens} en sortie)")
    return validate(data, cand, clips, slots, acc_of, accounts_cfg, duration, text_mode, log)


def _clean_tags(tags):
    out = []
    for t in tags:
        t = "#" + "".join(ch for ch in t.lstrip("#").lower() if ch.isalnum() or ch == "_")
        if len(t) > 1 and t not in out:
            out.append(t)
    return out[:8]


def _clean_text(t, fallback):
    from faith_edit import strip_emoji
    t = strip_emoji((t or "").replace("\\n", "\n")).strip()
    lines = [x.strip() for x in t.split("\n") if x.strip()]
    if not lines or len(lines) > 3 or len(t) > 60:
        return fallback
    return "\n".join(lines)


def validate(data, cand, clips, slots, acc_of, accounts_cfg, duration, text_mode, log=print):
    """Garde-fous : ids valides, aucun clip réutilisé, durée cible atteinte, textes propres."""
    by_id = {c["_id"]: c for c in cand}
    rejected = {}
    for r in data.get("rejected", []):
        if r.get("id") in by_id:
            rejected[r["id"]] = r.get("reason", "")
    for i, why in sorted(rejected.items()):
        log(f"    ✗ C{i} écarté par l'IA : {why}")
    used, out = set(), {}
    dur = lambda cl: sum(c["t1"] - c["t0"] for c in cl)
    for v in data.get("videos", []):
        s = v.get("slot")
        if s not in slots or s in out:
            continue
        mine = []
        for i in v.get("clip_ids", []):
            if i in by_id and i not in used and i not in rejected and dur(mine) < duration - 0.3:
                mine.append(by_id[i]); used.add(i)
        acc = acc_of[s]
        ref = accounts_cfg[acc]["texts"][0]
        txt = ref if text_mode == "ref" else _clean_text(v.get("text"), ref)
        out[s] = {"clips": mine, "text": txt, "caption": (v.get("caption") or "").strip(),
                  "hashtags": _clean_tags(v.get("hashtags", [])), "why": v.get("why", "")}
    # vidéos manquantes ou trop courtes : on complète avec le classement mesuré (non rejetés, non utilisés)
    spare = [c for c in clips if c.get("_id") not in rejected and c.get("_id") not in used]
    for s in slots:
        o = out.setdefault(s, {"clips": [], "text": accounts_cfg[acc_of[s]]["texts"][0], "caption": "",
                               "hashtags": [], "why": "complété automatiquement"})
        while dur(o["clips"]) < duration - 0.3 and spare:
            c = spare.pop(0); o["clips"].append(c)
            if "_id" in c:
                used.add(c["_id"])
            log(f"    + {s} : clip complété par le classement mesuré ({c['t0']:.1f} s)")
    return out


if __name__ == "__main__":
    import sys
    sys.exit("Module appelé par tools/pick_clips.py --ai (voir aussi studio/app.py).")
