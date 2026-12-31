"""Saves the pictures that stills.mjs has just taken in the sizes the pages use."""
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent / 'out'
SITE = OUT.parent.parent / 'site/assets/img'
SIZES = {'hero-wide': (2400, 1800, 1200), 'hero-tall': (1260, 800, 480), 'night-wide': (2000, 1200), 'night-tall': (1000, 600), 'joint': (1500, 1000, 600)}
for name, widths in SIZES.items():
    if not (OUT / f'{name}.png').exists():
        continue
    picture = Image.open(OUT / f'{name}.png').convert('RGB')
    for w in widths:
        file = SITE / f'{name}-{w}.webp'
        picture.resize((w, round(w * picture.height / picture.width)), Image.LANCZOS).save(file, quality=80, method=6)
        print(file.name, file.stat().st_size // 1024, 'KB')
