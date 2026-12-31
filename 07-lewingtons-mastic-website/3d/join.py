"""Puts the three light maps into one picture: red sun, green sky, blue rooms, as square roots so that the darks keep their steps."""
import numpy as np
from PIL import Image
import bake, model


def calm(a, r):
    """Takes out the last of the grain: a small blur inside each surface's own rectangle, never across its edges."""
    out = a.copy()
    k = np.exp(-.5 * (np.arange(-3, 4) / r) ** 2)
    k /= k.sum()
    for places in bake.pack(model.build()).values():
        for t in places:
            x0, y0 = np.floor(t[0] * bake.SIZE).astype(int)
            x1, y1 = np.floor(t[2] * bake.SIZE).astype(int) + 1
            b = np.pad(a[y0:y1, x0:x1], 3, mode='edge')
            for axis in (0, 1):
                b = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), axis, b)
            out[y0:y1, x0:x1] = b
    return out


maps = [calm(np.load(bake.OUT / f'{name}.npy'), blur) for name, blur in (('sun', .7), ('sky', 1.3), ('room', 1.3))]
rgb = np.stack([np.sqrt(np.clip(m, 0, 1)) for m in maps], -1)
Image.fromarray((rgb * 255 + .5).astype(np.uint8)).save(bake.OUT / 'light.webp', quality=86, method=6)
print('light', (bake.OUT / 'light.webp').stat().st_size // 1024, 'KB; brightest', [round(float(m.max()), 3) for m in maps])
