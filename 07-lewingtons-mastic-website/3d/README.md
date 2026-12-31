# The 3D behind the website

This folder is not part of the website. It holds what the 3D was made with, so that it can be made again or
changed. The website itself needs only the finished files in `site/assets/3d/` and `site/assets/js/`.

## The building

| File | What it does |
|---|---|
| `model.py` | The building, as numbers: its fins, windows, roof screen and side wing |
| `bake.py`, `blender.py` | Work out with Blender how the evening sun, the sky and the lit rooms fall on it, once |
| `join.py` | Puts those three kinds of light into one small picture |
| `build.sh` | Does all of the above |

`site/assets/js/tower.js` then draws it live in the browser and adds the glass, the rooms behind it, the
reflections and the gold joints. The result is 28 KB of shapes (`tower.bin`) and 93 KB of light (`light.webp`).

You need Python with NumPy and Pillow, and Blender as a Python module (`pip install bpy`).

## The joint

The bricks are real ones: they are cut out of the owner's own photo of the joint at St Peter's Street, St Albans.
`wall.py` lays them in the same bond as on site, and `relief.py` works out how far each point stands out.
The photo is not in this folder. Everything else in the joint is drawn by `site/assets/js/joint.js`, and
`site/assets/js/film.js` says what happens when as the page is scrolled.

## The still pictures

The pictures at the top of the pages are taken from the 3D model, so nothing jumps when the 3D starts. They are
also what people see if their device cannot show 3D. After any change to the building or its light, take them again:

```
node 3d/stills.mjs
python3 3d/stills.py
```

The first one needs [Playwright](https://playwright.dev) (`npm install playwright`).
