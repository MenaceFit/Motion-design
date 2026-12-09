#!/usr/bin/env python3
"""Assemble le tournage des promos (out/promo/images/*.jpg + images.txt horodaté) en out/promo/rush.mp4, 1080×1920, 30 i/s.

La capture du navigateur sort ~26–31 images/s irrégulières : les images manquantes sont recréées par interpolation à
compensation de mouvement (ffmpeg minterpolate, mci) — pas de doublons, donc pas de saccades. minterpolate n'utilise
qu'un cœur et prend ~40 min pour 110 s en 1080×1920 : la liste est coupée en N morceaux traités en parallèle, puis
recollés sans réencodage. Les instants restent ceux du tournage (à une image près aux raccords).

Usage : python3 scripts/assembler-rush.py [--morceaux 4] [--liste out/promo/images.txt] [--sortie out/promo/rush.mp4]
"""
import argparse, os, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor

ICI = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ICI, '..', 'out', 'promo')
FILTRE = 'scale=1080:1920:flags=lanczos,minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,format=yuv420p'


def lire(liste):
    images, durees = [], []
    for ligne in open(liste, encoding='utf8'):
        ligne = ligne.strip()
        if ligne.startswith('file '):
            images.append(ligne[5:].strip("'"))
        elif ligne.startswith('duration '):
            durees.append(float(ligne.split()[1]))
    return images[:len(durees)], durees


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--morceaux', type=int, default=os.cpu_count() or 4)
    p.add_argument('--liste', default=os.path.join(OUT, 'images.txt'))
    p.add_argument('--sortie', default=os.path.join(OUT, 'rush.mp4'))
    p.add_argument('--interp-natif', action='store_true', help='interpoler à la taille capturée, agrandir ensuite (plus rapide)')
    a = p.parse_args()
    filtre = FILTRE if not a.interp_natif else FILTRE.replace('scale=1080:1920:flags=lanczos,', '').replace(',format=yuv420p', ',scale=1080:1920:flags=lanczos,format=yuv420p')
    images, durees = lire(a.liste)
    total = sum(durees)
    n = max(1, a.morceaux)
    # coupe aux images les plus proches de total*k/n ; chaque morceau commence par l'image de raccord (continuité)
    bornes, cum, k = [0], 0.0, 1
    for i, d in enumerate(durees):
        cum += d
        if k < n and cum >= total * k / n:
            bornes.append(i + 1); k += 1
    bornes.append(len(images))
    with tempfile.TemporaryDirectory() as tmp:
        def faire(j):
            lo, hi = bornes[j], bornes[j + 1]
            lst = os.path.join(tmp, f'm{j}.txt')
            with open(lst, 'w', encoding='utf8') as f:
                for i in range(lo, hi):
                    f.write(f"file '{images[i]}'\nduration {durees[i]:.4f}\n")
                f.write(f"file '{images[hi - 1]}'\n")
            mp4 = os.path.join(tmp, f'm{j}.mp4')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-vf', filtre,
                            '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-threads', '1', mp4], check=True)
            return mp4
        t0 = time.time()
        with ThreadPoolExecutor(n) as ex:
            parts = list(ex.map(faire, range(len(bornes) - 1)))
        cat = os.path.join(tmp, 'cat.txt')
        with open(cat, 'w') as f:
            f.writelines(f"file '{m}'\n" for m in parts)
        sortie = a.sortie
        tmp_sortie = sortie + '.tmp.mp4'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', cat, '-c', 'copy', '-movflags', '+faststart', tmp_sortie], check=True)
        os.replace(tmp_sortie, sortie)
    print(f'✓ {os.path.relpath(sortie)}  {len(images)} images, {total:.1f} s, {n} morceaux en parallèle, {time.time() - t0:.0f} s de calcul')


if __name__ == '__main__':
    sys.exit(main())
