"""Génère UNE fois les phrases fixes du gentleman (voix GTA validée) -> public/voix/*.mp3 + public/voix/phrases.json
Usage : python voixlive.py        (ne régénère que les phrases manquantes)"""
import os, re, json, zipfile, subprocess, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
VOICE, MODEL, SPEED = 'vCsptCe91UKbZe2sIB2T', 'eleven_v4', 1.05
OUT = os.path.join(HERE, 'public', 'voix')

PHRASES = {
    'paint':  ["À toi maintenant !", "Ne bouge plus... je te peins !", "Oh, quel beau visage !", "Ton portrait arrive !"],
    'done':   ["Magnifique !", "Et voilà, un vrai chef-d'œuvre !", "Superbe, celui-là !"],
    'sketch': ["Bienvenue dans mon atelier !", "Petit croquis de bienvenue !"],
    'idle':   ["Écris un commentaire, et je peins ton portrait !", "Bienvenue à Paris, dans mon atelier !", "Abonne-toi, et tu gagnes vingt places dans la file !"],
    'follow': ["Merci pour l'abonnement !"],
    'thanks': ["Merci beaucoup, c'est très gentil !"],
    'fireworks': ["Regardez le ciel de Paris !"],
}


def key():
    # clé API ElevenLabs : variable d'environnement ELEVENLABS_API_KEY
    return os.environ['ELEVENLABS_API_KEY']


def main():
    os.makedirs(OUT, exist_ok=True); manifest = {}; k = None
    for cat, lines in PHRASES.items():
        manifest[cat] = []
        for i, text in enumerate(lines):
            f = f'{cat}_{i}.mp3'; dst = os.path.join(OUT, f); manifest[cat].append(f)
            if os.path.exists(dst): continue
            k = k or key()
            body = json.dumps({'text': text, 'model_id': MODEL, 'voice_settings': {'stability': 0.5, 'similarity_boost': 0.8}}).encode()
            req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}?output_format=mp3_44100_128',
                                         data=body, headers={'xi-api-key': k, 'Content-Type': 'application/json'})
            raw = dst + '.raw.mp3'; open(raw, 'wb').write(urllib.request.urlopen(req, timeout=120).read())
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', f'atempo={SPEED},silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse',
                            '-c:a', 'libmp3lame', '-b:a', '128k', dst], check=True)
            os.remove(raw); print('ok', f, '-', text)
    json.dump(manifest, open(os.path.join(OUT, 'phrases.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    print('phrases.json écrit')


if __name__ == '__main__':
    main()
