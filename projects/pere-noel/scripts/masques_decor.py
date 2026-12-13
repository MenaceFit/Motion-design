# Prépare les calques du décor pour la page : masque de la vitre (neige et aurore animées derrière le Père Noël)
# et points lumineux des guirlandes (scintillement). Usage : python scripts/masques_decor.py
import json, os
import numpy as np
from PIL import Image, ImageFilter

ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ICI, 'public', 'assets')
im = np.asarray(Image.open(os.path.join(A, 'fond_bureau.jpg')).convert('RGB')).astype(np.float32)
H, W, _ = im.shape
r, g, b = im[..., 0], im[..., 1], im[..., 2]
yy, xx = np.mgrid[0:H, 0:W]
# vitre : arche (centre x 540, rayon 300, haut à y 232) + partie droite jusqu'à l'appui (y 960)
arche = ((xx - 540) ** 2 + (yy - 532) ** 2 <= 300 ** 2) | ((yy >= 532) & (yy <= 958) & (xx >= 240) & (xx <= 840))
ciel = (b > r + 6) | ((r > 170) & (g > 170) & (b > 170))         # bleu, vert d'aurore, neige ; pas le bois des montants
m = (arche & ciel).astype(np.uint8) * 255
mi = Image.fromarray(m, 'L').filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.5))
x0, y0, x1, y1 = 236, 228, 846, 962
masque = Image.new('RGBA', (x1 - x0, y1 - y0), (255, 255, 255, 0))
masque.putalpha(mi.crop((x0, y0, x1, y1)))
masque.save(os.path.join(A, 'vitre_masque.png'), optimize=True)
# points lumineux (ampoules) hors de la vitre et hors du Père Noël : clair et chaud
v = im.max(axis=2)
chaud = (v > 200) & (r > b + 30) & ~arche
zone = (yy < 470) | (xx < 150) | (xx > 960)
pts = []
cand = np.argwhere(chaud & zone & (yy > 225) & (yy < 1235))
used = np.zeros((H, W), bool)
for y, x in cand[np.argsort(-v[chaud & zone & (yy > 225) & (yy < 1235)])]:
    if used[max(0, y - 14):y + 14, max(0, x - 14):x + 14].any():
        continue
    used[y, x] = True
    pts.append([int(x), int(y)])
    if len(pts) >= 70:
        break
json.dump({'vitre': [x0, y0, x1, y1], 'lumieres': pts}, open(os.path.join(A, 'decor.json'), 'w'))
print('vitre', masque.size, 'couverture', round(float((m > 0).mean()) * 100, 1), '% ; lumières', len(pts))
