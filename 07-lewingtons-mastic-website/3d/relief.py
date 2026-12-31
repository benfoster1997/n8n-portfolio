"""Works out the height of every point of the two walls, then squeezes both pictures: dense at the joint, looser away from it."""
from pathlib import Path
import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent / 'out'
W, H, PX = 512, 600, 4
A, B, CX, CY = 150., 150., 900, 1100          # how the density falls off, and the size of one wall's picture


def gauss(a, r):
    n = int(r * 3 + 1)
    k = np.exp(-.5 * (np.arange(-n, n + 1) / r) ** 2)
    k /= k.sum()
    for ax in (0, 1):
        b = np.pad(a, [(n, n) if i == ax else (0, 0) for i in range(2)], mode='edge')
        o = np.zeros_like(a)
        for i, w in enumerate(k):
            o += w * (b[i:i + a.shape[0]] if ax == 0 else b[:, i:i + a.shape[1]])
        a = o
    return a


def height(rgb, side):
    r, g, b = (rgb[..., i] / 255. for i in range(3))
    lum = (.3 * r + .59 * g + .11 * b).astype(np.float32)
    m = gauss(np.asarray(Image.open(OUT / f'mask-{side}.png'), np.float32) / 255, 1.2)
    m = np.clip((m - .3) / .5, 0, 1)
    m = .55 * gauss(m, 2.2) + .45 * gauss(m, 5.)            # worn, rounded edges
    near, far = gauss(lum, 5.), gauss(lum, 22.)
    return np.clip(.10 + .72 * m + np.clip((lum - near) * .75, -.11, .07) + np.clip((near - far) * .5, -.07, .06) * m, 0, 1)


def squeeze(a):
    """a: the picture in millimetres, from the joint outwards."""
    t = (np.arange(CX * 3) + .5) / (CX * 3)
    x = A * (np.exp(t * np.log(1 + W / A)) - 1)
    s = (np.arange(CY * 3) + .5) / (CY * 3) * 2 - 1
    y = np.sign(s) * B * (np.exp(np.abs(s) * np.log(1 + H / 2 / B)) - 1) + H / 2
    xi, yi = np.clip(x * PX - .5, 0, W * PX - 1.001), np.clip(y * PX - .5, 0, H * PX - 1.001)
    x0, y0 = xi.astype(int), yi.astype(int)
    fx = (xi - x0).reshape((1, -1) + (1,) * (a.ndim - 2))
    fy = (yi - y0).reshape((-1,) + (1,) * (a.ndim - 1))
    r = a[y0] * (1 - fy) + a[y0 + 1] * fy
    c = r[:, x0] * (1 - fx) + r[:, x0 + 1] * fx
    return c.reshape((CY, 3, CX, 3) + c.shape[2:]).mean((1, 3))


colour, relief = [], []
for side in ('left', 'right'):
    a = np.asarray(Image.open(OUT / f'wall-{side}.png').convert('RGB'), np.float32)
    h = height(a, side)
    if side == 'left':                                       # both run from the joint outwards
        a, h = a[:, ::-1], h[:, ::-1]
    colour.append(squeeze(a))
    relief.append(squeeze(h))
colour = Image.fromarray(np.clip(np.concatenate(colour, 1), 0, 255).astype(np.uint8))
relief = Image.fromarray((np.clip(np.concatenate(relief, 1), 0, 1) * 255).astype(np.uint8))
colour.save(OUT / 'bricks.webp', quality=72, method=6)
relief.resize((CX * 2 * 3 // 4, CY * 3 // 4), Image.LANCZOS).save(OUT / 'relief.webp', quality=70, method=6)
print('bricks', (OUT / 'bricks.webp').stat().st_size // 1024, 'KB, relief', (OUT / 'relief.webp').stat().st_size // 1024, 'KB')
