#!/usr/bin/env python3
"""Fabrique le zip livrable « La Ville des 10 000 » (live + vidéos), prêt à dézipper sur Windows, Mac ou Linux.

    npm run zip                  ->  out/La-Ville-des-10000.zip

Contenu : fichiers suivis par git (sans node_modules : chaque ordinateur installe les siens, sharp est un programme
compilé propre à chaque système), scène 3D déjà construite, outils de finition/QC, skills Claude Code de la série.
Les fichiers de l'utilisateur sont GÉNÉRÉS (réglages par défaut, modèle de fichier de clés vide) : jamais copiés depuis
ce disque. Le script refuse de produire le zip s'il y trouve quelque chose qui ressemble à une clé API.
"""
import os, re, stat, subprocess, sys, zipfile, json, time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
REPO = os.path.abspath(os.path.join(ROOT, '..', '..'))
NAME = 'La-Ville-des-10000'
OUT = os.path.join(ROOT, 'out', f'{NAME}.zip')
SKILLS = ['city-engine', 'character-rig', 'motion-design', 'hook-builder', 'render-pipeline', 'comments-ingest', 'tiktok-live']
TOOLS = ['finish.sh', 'qc_check.py']
EXEC = {'LANCER-LE-LIVE.command', 'REPARER-L-INSTALLATION.command', 'LANCER-LA-TOUR.command', 'lancer-le-live.sh', 'tools/finish.sh'}
NEVER = re.compile(r'(^|/)(cles\.txt(\.txt)?|clés\.txt(\.txt)?|\.env|reglages\.json)$')
SECRET = re.compile(rb'sk-ant-[A-Za-z0-9_\-]{60,}')  # vraie clé : ~100 caractères ; les fausses clés des tests sont courtes
TEXT_EXT = {'.md', '.txt', '.json', '.mjs', '.js', '.ts', '.tsx', '.html', '.py', '.sh', '.bat', '.command', '.css', '.yml', '.yaml'}


def git_files():
    out = subprocess.run(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=ROOT, capture_output=True, check=True).stdout
    return sorted(f for f in out.decode().split('\0') if f and os.path.isfile(os.path.join(ROOT, f)))


def main():
    dist = os.path.join(ROOT, 'live/scene/dist')
    if not os.path.isfile(os.path.join(dist, 'index.html')):
        sys.exit('✗ scène non construite : npm run live:build')
    entries = []  # (chemin dans le zip, source sur disque | bytes)
    for f in git_files():
        if NEVER.search(f):
            continue
        entries.append((f, os.path.join(ROOT, f)))
    for base, _, files in os.walk(dist):
        for f in files:
            p = os.path.join(base, f)
            entries.append((os.path.relpath(p, ROOT).replace(os.sep, '/'), p))
    for t in TOOLS:
        entries.append((f'tools/{t}', os.path.join(REPO, 'tools', t)))
    for sk in SKILLS:
        d = os.path.join(REPO, '.claude/skills', sk)
        for base, _, files in os.walk(d):
            for f in files:
                p = os.path.join(base, f)
                entries.append((f'.claude/skills/{sk}/{os.path.relpath(p, d)}'.replace(os.sep, '/'), p))
    # fichiers de l'utilisateur : générés à partir des valeurs par défaut du code (une seule source de vérité)
    gen = subprocess.run(['node', '--input-type=module', '-e',
        "import {DEFAULTS, KEY_TEMPLATE} from './live/core/config.mjs';"
        "const d = {...DEFAULTS}; delete d.palier;"
        "process.stdout.write(JSON.stringify({reglages: JSON.stringify(d, null, 2) + '\\n', cles: KEY_TEMPLATE}));"], cwd=ROOT, capture_output=True, check=True)
    g = json.loads(gen.stdout)
    entries.append(('live/reglages.json', g['reglages'].encode()))
    entries.append(('live/cles.txt', g['cles'].encode()))

    seen, total = set(), 0
    for arc, src in entries:
        if arc in seen:
            sys.exit(f'✗ doublon dans le zip : {arc}')
        seen.add(arc)
        data = src if isinstance(src, bytes) else open(src, 'rb').read()
        if os.path.splitext(arc)[1].lower() in TEXT_EXT and SECRET.search(data):
            sys.exit(f'✗ ce qui ressemble à une clé API a été trouvé dans {arc} : zip refusé')
        total += len(data)

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    tmp = OUT + '.tmp'
    now = time.localtime()[:6]
    with zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for arc, src in sorted(entries):
            data = src if isinstance(src, bytes) else open(src, 'rb').read()
            info = zipfile.ZipInfo(f'{NAME}/{arc}', date_time=now)
            info.create_system = 3  # Unix : droits conservés (Mac : double-clic sur .command)
            mode = 0o755 if arc in EXEC else 0o644
            info.external_attr = (stat.S_IFREG | mode) << 16
            already = arc.endswith(('.mp4', '.mp3', '.jpg', '.png', '.webp', '.woff2', '.woff'))
            info.compress_type = zipfile.ZIP_STORED if already else zipfile.ZIP_DEFLATED
            z.writestr(info, data)
    os.replace(tmp, OUT)
    print(f'✓ {os.path.relpath(OUT, ROOT)} : {len(entries)} fichiers, {total / 1e6:.1f} Mo décompressé, {os.path.getsize(OUT) / 1e6:.1f} Mo zippé')


if __name__ == '__main__':
    main()
