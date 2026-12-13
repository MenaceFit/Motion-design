# Voix du Père Noël : synthèse vocale locale (Piper, voix française « pierre » du corpus UPMC, licence CC-BY-SA 4.0).
# Programme lancé une seule fois par server.js : il charge la voix puis lit des lignes JSON sur l'entrée standard
#   {"id": "v12", "texte": "Ho ho ho ! Charbon."}
# et écrit le fichier voix_live/v12.wav, puis répond sur la sortie standard {"id": "v12", "ok": true, "duree": 2.31}.
# Test seul :  python voix_pere_noel.py --test "Ho ho ho, bonsoir !"
import json, os, sys, time, wave, re

ICI = os.path.dirname(os.path.abspath(__file__))
MODELE = os.path.join(ICI, 'voix', 'fr_FR-upmc-medium.onnx')
SORTIE = os.path.join(ICI, 'voix_live')
LOCUTEUR = 1          # 0 = jessica, 1 = pierre (voix d'homme)
VITESSE = 1.08        # > 1 : un peu plus lent et posé (length_scale de Piper)


def charger():
    try:
        from piper_tts import PiperVoice, SynthesisConfig
    except ImportError:
        from piper import PiperVoice, SynthesisConfig
    voix = PiperVoice.load(MODELE)
    conf = SynthesisConfig(speaker_id=LOCUTEUR, length_scale=VITESSE, noise_scale=0.55, noise_w_scale=0.7)
    return voix, conf


def prononcable(t):
    t = re.sub(r'[\U0001F000-\U0001FFFF☀-➿️‍]', ' ', t)      # emojis : pas lus à voix haute
    t = t.replace('@', '').replace('#', '').replace('…', '...').replace('«', '').replace('»', '')
    t = re.sub(r'(.)\1{3,}', r'\1\1', t)                                           # « siiiiii » -> « sii »
    return re.sub(r'\s+', ' ', t).strip()


def dire(voix, conf, texte, fichier):
    with wave.open(fichier, 'wb') as w:
        voix.synthesize_wav(prononcable(texte) or 'Ho ho ho.', w, syn_config=conf)
    with wave.open(fichier, 'rb') as w:
        return w.getnframes() / w.getframerate()


def main():
    if not os.path.exists(MODELE):
        print(json.dumps({'pret': False, 'erreur': 'modele absent : ' + MODELE}), flush=True)
        return 2
    os.makedirs(SORTIE, exist_ok=True)
    t0 = time.time()
    voix, conf = charger()
    if '--test' in sys.argv:
        texte = sys.argv[sys.argv.index('--test') + 1] if len(sys.argv) > sys.argv.index('--test') + 1 else 'Ho ho ho ! Bonsoir.'
        f = os.path.join(SORTIE, 'test.wav')
        d = dire(voix, conf, texte, f)
        print(f'voix OK : {f} ({d:.2f} s, chargement {time.time() - t0:.1f} s)')
        return 0
    print(json.dumps({'pret': True, 'chargement': round(time.time() - t0, 2)}), flush=True)
    for ligne in sys.stdin:
        try:
            m = json.loads(ligne)
            ident = re.sub(r'[^a-zA-Z0-9_-]', '', str(m.get('id', '')))[:40]
            if not ident:
                continue
            t = time.time()
            d = dire(voix, conf, str(m.get('texte', ''))[:400], os.path.join(SORTIE, ident + '.wav'))
            print(json.dumps({'id': ident, 'ok': True, 'duree': round(d, 2), 'calcul': round(time.time() - t, 2)}), flush=True)
        except Exception as e:  # une phrase ratée ne doit jamais arrêter la voix
            print(json.dumps({'id': m.get('id') if isinstance(m, dict) else None, 'ok': False, 'erreur': str(e)[:200]}), flush=True)
    return 0


if __name__ == '__main__':
    sys.exit(main())
