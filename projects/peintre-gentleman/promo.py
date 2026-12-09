"""Monte une vidéo promo à partir d'un clip enregistré pendant le live, avec voix ElevenLabs.
Usage : python promo.py promos/brut/clip_XXX.webm  ->  promos/AAAA-MM-JJ/promo_HHhMM.mp4
        python promo.py --voix                     ->  (re)génère seulement les voix des scripts manquants
Voix : celle validée pour GTA (vCsptCe91UKbZe2sIB2T, eleven_v4, stability 0.5, similarity 0.8).
Chaque script n'est généré qu'UNE fois (cache dans voix/), pour économiser les crédits ElevenLabs.
Les sous-titres suivent la voix (alignement mot à mot)."""
import os, sys, re, json, base64, random, zipfile, subprocess, datetime, tempfile, urllib.request
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
VOICE, MODEL = 'vCsptCe91UKbZe2sIB2T', 'eleven_v4'
FONT = os.path.join(os.environ['LOCALAPPDATA'], 'Microsoft', 'Windows', 'Fonts', 'Poppins-Bold.ttf')
W, YEL, SPEED = 1080, (255, 214, 0), 1.08

# chaque segment : (texte dit, texte affiché, mot en jaune)
SCRIPTS = [
    [('Eh toi !', 'EH TOI !', 'TOI'), ('Commente pendant mon live,', 'Commente pendant mon live', 'Commente'),
     ('et je peins ton portrait,', 'et je peins TON portrait', 'TON'), ('en moins de huit secondes.', 'en moins de 8 secondes', '8'),
     ('Il finit accroché dans ma galerie.', 'accroché dans ma galerie', 'galerie'), ('Les places partent vite !', 'Les places partent vite !', 'vite')],
    [('Tu veux ton portrait ?', 'Tu veux ton portrait ?', 'portrait'), ('Écris un commentaire pendant le live.', 'Écris un commentaire', 'commentaire'),
     ('Le gentleman peint ta photo de profil,', 'il peint ta photo de profil', 'photo'), ('et il signe ton pseudo.', 'et il signe ton pseudo', 'pseudo'),
     ('Viens vite sur le live !', 'Viens vite sur le live !', 'live')],
    [('Attends !', 'ATTENDS !', 'ATTENDS'), ("Ça, c'est ta photo de profil,", "Ça, c'est ta photo de profil", 'ta'),
     ('peinte en direct à Paris.', 'peinte en direct à Paris', 'Paris'), ('Il suffit de commenter.', 'Il suffit de commenter', 'commenter'),
     ('Ton portrait, signé avec ton pseudo.', 'signé avec ton pseudo', 'pseudo'), ('Rejoins le live maintenant !', 'Rejoins le live !', 'live')],
    [('Il peint ses spectateurs en direct.', 'Il peint ses spectateurs en direct', 'direct'), ('Commente pendant le live,', 'Commente pendant le live', 'Commente'),
     ('tu entres dans la file,', 'tu entres dans la file', 'file'), ('et ton portrait apparaît, signé avec ton pseudo.', 'ton portrait signé avec ton pseudo', 'pseudo'),
     ('Les places partent vite !', 'Les places partent vite !', 'vite')],
]


def key():
    # clé API ElevenLabs : variable d'environnement ELEVENLABS_API_KEY
    return os.environ['ELEVENLABS_API_KEY']


def voice(i):
    """Renvoie (mp3, [(début, fin) par segment]) en secondes, après accélération ×SPEED."""
    d = os.path.join(HERE, 'voix'); os.makedirs(d, exist_ok=True)
    mp3, js = os.path.join(d, f'script{i}.mp3'), os.path.join(d, f'script{i}.json')
    if not os.path.exists(js):
        segs = SCRIPTS[i]; text = ' '.join(s[0] for s in segs)
        body = json.dumps({'text': text, 'model_id': MODEL, 'voice_settings': {'stability': 0.5, 'similarity_boost': 0.8}}).encode()
        req = urllib.request.Request(f'https://api.elevenlabs.io/v1/text-to-speech/{VOICE}/with-timestamps?output_format=mp3_44100_192',
                                     data=body, headers={'xi-api-key': key(), 'Content-Type': 'application/json'})
        res = json.load(urllib.request.urlopen(req, timeout=170))
        raw = os.path.join(d, f'script{i}_raw.mp3'); open(raw, 'wb').write(base64.b64decode(res['audio_base64']))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', f'atempo={SPEED}', '-c:a', 'libmp3lame', '-b:a', '192k', mp3], check=True)
        al = res['alignment']; st, en = al['character_start_times_seconds'], al['character_end_times_seconds']
        times, pos = [], 0
        for s in segs:
            a = text.index(s[0], pos); b = a + len(s[0]) - 1; pos = b + 1
            times.append((round(st[a] / SPEED, 3), round(en[b] / SPEED, 3)))
        json.dump(times, open(js, 'w')); os.remove(raw)
        print(f'voix script {i} générée ({times[-1][1]:.1f} s)')
    return mp3, json.load(open(js))


def wrap(draw, text, font, maxw):
    lines, cur = [], ''
    for w in text.split():
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=font) <= maxw: cur = t
        else: lines.append(cur); cur = w
    return lines + [cur]


def caption(text, hl, path, big):
    im = Image.new('RGBA', (W, 560), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    f = ImageFont.truetype(FONT, 132 if big else 84)
    lines = wrap(d, text, f, 960); lh = f.size * 1.12
    y = (560 - lh * len(lines)) / 2
    for line in lines:
        total = d.textlength(line, font=f); x = (W - total) / 2
        for w in line.split():
            col = YEL if hl and hl.lower() in w.lower().strip('!?,.') else (255, 255, 255)
            d.text((x, y), w, font=f, fill=col, stroke_width=10 if big else 8, stroke_fill=(0, 0, 0))
            x += d.textlength(w + ' ', font=f)
        y += lh
    im.save(path)


def main(src):
    if os.path.getsize(src) < 200_000:
        print('clip vide ou trop court, promo ignorée :', src); os.remove(src); return
    i = random.randrange(len(SCRIPTS)); segs = SCRIPTS[i]
    mp3, times = voice(i)
    vend = times[-1][1]; dur = round(min(21.0, max(16.0, vend + 3.0)), 2)
    day = datetime.date.today().isoformat()
    out_dir = os.path.join(HERE, 'promos', day); os.makedirs(out_dir, exist_ok=True)
    out = os.path.join(out_dir, datetime.datetime.now().strftime('promo_%Hh%M.mp4'))
    tmp = tempfile.mkdtemp(); D = 0.3                       # la voix démarre à 0,3 s
    inputs, chain, last = ['-i', src, '-i', mp3], [], '[0:v]'
    for k, ((_, shown, hl), (a, b)) in enumerate(zip(segs, times)):
        p = os.path.join(tmp, f'c{k}.png'); caption(shown, hl, p, k == 0); inputs += ['-i', p]
        a = 0 if k == 0 else a + D; b = dur if k == len(segs) - 1 else times[k + 1][0] + D
        y = 640 if k == 0 else 1260
        nxt = f'[v{k}]'; chain.append(f"{last}[{k + 2}:v]overlay=0:{y}:enable='between(t,{a:.2f},{b:.2f})'{nxt}"); last = nxt
    chain.append(f'{last}format=yuv420p[v]')
    has_audio = 'audio' in subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout
    has_audio = False   # on n'utilise plus le son du live (il se mélangeait à la voix de la promo)
    if has_audio:
        chain.append(f'[0:a]volume=0.35[m];[1:a]adelay={int(D * 1000)}|{int(D * 1000)},volume=1.6[vo];[m][vo]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.9[a]')
    else:   # clip sans son : voix seule, complétée par du silence
        chain.append(f'[1:a]adelay={int(D * 1000)}|{int(D * 1000)},volume=1.6,apad,alimiter=limit=0.9[a]')
    subprocess.run(['ffmpeg', '-v', 'error', '-y'] + inputs + ['-filter_complex', ';'.join(chain), '-map', '[v]', '-map', '[a]',
                    '-t', str(dur), '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-c:a', 'aac', '-b:a', '192k',
                    '-movflags', '+faststart', out], check=True)
    print('Promo prête :', out)


if __name__ == '__main__':
    if sys.argv[1] == '--voix':
        for i in range(len(SCRIPTS)): voice(i)
    else:
        main(sys.argv[1])
