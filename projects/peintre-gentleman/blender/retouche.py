# Retouche des rendus Blender de l'Arc pour la page du live :
#  - halo lumineux (« bloom ») autour des lumières fortes : projecteurs, guirlandes, fenêtres ;
#  - étalonnage doux (nuit : ombres bleutées, lumières dorées ; jour = heure dorée : lumières orangées) + vignetage discret ;
#  - JPEG qualité 90 (le décor pèse ~0,6 Mo au lieu de ~4 Mo en PNG) ;
#  - masques noir/blanc -> PNG transparents (blanc = l'Arc) utilisés par la page pour découper l'Arc.
#   python3 retouche.py <dossier_rendus> <dossier_sortie>
import sys, os, json, shutil
import numpy as np
from PIL import Image, ImageFilter

SRC, DST = sys.argv[1], sys.argv[2]
os.makedirs(DST, exist_ok=True)

def halo(a, seuil, force):
    lum = a @ np.array([0.2126, 0.7152, 0.0722])
    m = np.clip((lum - seuil) / (1 - seuil), 0, 1)[..., None]
    brillant = Image.fromarray((np.clip(a * m, 0, 1) * 255).astype(np.uint8))
    h = sum(np.asarray(brillant.filter(ImageFilter.GaussianBlur(r)), dtype=np.float32) / 255 * w for r, w in ((6, 0.5), (22, 0.35), (60, 0.25)))
    return a + h * force

def etalonner(a, nuit):
    if nuit:
        lum = (a @ np.array([0.2126, 0.7152, 0.0722]))[..., None]
        ombres = np.clip(1 - lum * 2.2, 0, 1)
        a = a + ombres * np.array([-0.004, 0.004, 0.022])           # ombres un peu bleutées
        a = a * np.array([1.03, 1.0, 0.97]) ** (lum * 2)             # lumières plus dorées
    else:      # heure dorée : lumières orangées, ombres bleutées, saturation +15 %
        lum = (a @ np.array([0.2126, 0.7152, 0.0722]))[..., None]
        moy = a.mean(axis=2, keepdims=True); a = moy + (a - moy) * 1.15
        a = a * np.array([1.06, 0.99, 0.88]) ** (lum * 1.6)
        a = a + np.clip(1 - lum * 2.0, 0, 1) * np.array([-0.006, 0.0, 0.02])
    return a

def vignette(a, k):
    h, w = a.shape[:2]; y, x = np.ogrid[:h, :w]
    d = np.sqrt(((x - w / 2) / (w / 2)) ** 2 + ((y - h / 2) / (h / 2)) ** 2)
    return a * (1 - k * np.clip(d - 0.55, 0, 1) ** 2)[..., None]

for nom, nuit in (('arc_nuit', True), ('arc_jour', False)):
    p = os.path.join(SRC, nom + '.png')
    if not os.path.exists(p): print('absent :', p); continue
    a = np.asarray(Image.open(p).convert('RGB'), dtype=np.float32) / 255
    a = halo(a, 0.62 if nuit else 0.85, 0.55 if nuit else 0.18)
    a = etalonner(a, nuit); a = vignette(a, 0.35 if nuit else 0.18)
    Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(DST, nom + '.jpg'), quality=90, optimize=True, progressive=True)
    print('✓', nom + '.jpg', os.path.getsize(os.path.join(DST, nom + '.jpg')) // 1024, 'Ko')

for nom in ('arc_masque', 'arc_avant'):
    p = os.path.join(SRC, nom + '.png')
    if not os.path.exists(p): print('absent :', p); continue
    l = Image.open(p).convert('L')
    # seuil : le sol noir renvoie un léger reflet de l'Arc lumineux (gris 10-40) -> supprimé, bords gardés doux
    l = Image.fromarray((np.clip((np.asarray(l, dtype=np.float32) - 60) / 150, 0, 1) * 255).astype(np.uint8))
    rgba = Image.merge('RGBA', (Image.new('L', l.size, 255),) * 3 + (l,))
    rgba.save(os.path.join(DST, nom + '.png'), optimize=True)
    print('✓', nom + '.png', os.path.getsize(os.path.join(DST, nom + '.png')) // 1024, 'Ko')

g = os.path.join(SRC, 'arc_geo.json')
if os.path.exists(g): shutil.copy(g, os.path.join(DST, 'arc_geo.json')); print('✓ arc_geo.json')
