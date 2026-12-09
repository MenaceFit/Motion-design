#!/usr/bin/env python3
"""Planche contact de stills (pour relecture rapide). Usage : sheet.py out.jpg img1 img2 ... [--cols 4 --w 360]"""
import sys
from PIL import Image, ImageDraw
args = sys.argv[1:]
cols = 4; w = 360
if '--cols' in args: i = args.index('--cols'); cols = int(args[i + 1]); del args[i:i + 2]
if '--w' in args: i = args.index('--w'); w = int(args[i + 1]); del args[i:i + 2]
out, files = args[0], args[1:]
h = int(w * 16 / 9)
rows = (len(files) + cols - 1) // cols
sheet = Image.new('RGB', (cols * w, rows * h), (20, 20, 20))
d = ImageDraw.Draw(sheet)
for k, f in enumerate(files):
    im = Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS)
    x, y = (k % cols) * w, (k // cols) * h
    sheet.paste(im, (x, y))
    d.rectangle([x, y, x + 150, y + 26], fill=(0, 0, 0))
    d.text((x + 6, y + 6), f.split('/')[-1].replace('.jpg', ''), fill=(255, 255, 0))
sheet.save(out, quality=88)
print(out)
