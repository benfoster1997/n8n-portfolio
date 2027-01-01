"""Builds the two brick walls of the 3D joint out of the bricks in the owner's own photo of St Peter's Street.

photo.png is that photo straightened, 4 points to a millimetre. It is the owner's, and too large to keep here.
Each brick is cut out with its own mortar, laid in the same bond as on site, and the picture is then squeezed so that
the points sit close together next to the joint and further apart away from it.
"""
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE / 'out'
OUT.mkdir(exist_ok=True)

PX, HALF = 4, 2                                   # points per mm here; boxes below were read off the half-size picture
src = Image.open(HERE / 'photo.png').convert('RGB')
W, H, ROW = 512, 600, 75

box = dict(                                       # x0, y0, x1, y1 in the half-size picture
    R1=(286, 14, 602, 137), R2=(281, 165, 593, 290), R3=(212, 308, 600, 437), R4=(290, 462, 597, 592), R5=(177, 615, 597, 736), R6=(285, 775, 595, 902),
    R7=(180, 922, 596, 1040), R8=(285, 1068, 596, 1192), R9=(172, 1214, 594, 1348), R10=(295, 1374, 598, 1492), R11=(180, 1505, 596, 1636),
    B1=(625, 20, 830, 134), D1=(860, 14, 1057, 137), D2=(625, 160, 1063, 291), D3=(625, 318, 832, 440), B3=(860, 322, 1057, 440), B4=(627, 470, 1058, 597),
    B5=(632, 617, 832, 736), D5=(860, 615, 1061, 736), D6=(632, 765, 1059, 906), D7=(625, 925, 830, 1056), B7=(857, 943, 1058, 1062), B8=(620, 1085, 1053, 1204),
    B9=(622, 1232, 825, 1350), D9=(853, 1232, 1055, 1358), B10=(742, 1380, 946, 1495), B11=(622, 1520, 1037, 1633))


def cell(name, w, edge, flip=False):
    """One brick w mm long and 65 high, with 5 mm of its own mortar round it (none on the side that meets the joint)."""
    x0, y0, x1, y1 = box[name]
    kx, ky = (x1 - x0) / w, (y1 - y0) / 65
    # the margins that exist in the photo: a brick that touches the joint has none on that side
    left_touch, right_touch = name[0] in 'BD' and x0 < 640, name[0] == 'R' and x1 > 585
    l = 0 if left_touch else 5.5
    r = 0 if right_touch else 5.5
    if name in ('R1', 'R3'): l = 0
    c = src.crop((round((x0 - l * kx) * PX / HALF), round((y0 - 5.5 * ky) * PX / HALF), round((x1 + r * kx) * PX / HALF), round((y1 + 5.5 * ky) * PX / HALF)))
    c = c.resize((round((w + l + r) * PX), 76 * PX), Image.LANCZOS)
    a = np.asarray(c, np.float32)
    hh, ww = a.shape[:2]
    # how far inside the brick's straight outline each point is, mm
    X, Y = (np.arange(ww) + .5) / PX - l, (np.arange(hh) + .5) / PX - 5.5
    dx = np.minimum(X if l else 99, w - X if r else 99) * np.ones(ww); dy = np.minimum(Y, 65 - Y)
    d = np.minimum(dx[None, :], dy[:, None])
    brick, mortar = a[d > 6].mean(0), a[d < -3].mean(0)
    line = brick - mortar
    t = ((a - mortar) @ line) / (line @ line)
    m = np.clip((t - .30) / .35, 0, 1)
    m = np.where(d > 4, 1, np.where(d < -4, 0, np.clip(m + np.clip(d / 4, -1, 1) * .45, 0, 1)))
    a = np.concatenate([a, m[..., None] * 255], -1)
    if flip:
        a, l, r = a[:, ::-1], r, l
    return a, l, r


def lay(rows, wall):
    """rows: for each course, bricks from the joint outwards as (name, length, flip)."""
    out = np.zeros((H * PX, W * PX, 4), np.float32)
    weight = np.zeros((H * PX, W * PX, 1), np.float32)
    # a bed of mortar first, from the photo, so that no gap can show
    bed = src.crop((610, 1050, 1150, 1066)) if wall == 'left' else src.crop((1300, 1445, 2100, 1462))
    m = np.asarray(bed, np.float32).reshape(-1, 3).mean(0)
    rng = np.random.default_rng(3)
    out[..., :3] = m + rng.normal(0, 9, out.shape[:2] + (1,))
    weight[:] = 1e-3
    out *= weight
    # upright joints between bricks, also from the photo
    strip = src.crop((548, 930, 574, 1180)) if wall == 'left' else src.crop((1666, 45, 1712, 262))
    strip = strip.resize((13 * PX, 72 * PX), Image.LANCZOS)
    for r, bricks in enumerate(rows):
        x = 0.0
        for name, w, flip in bricks:
            x += w
            X, Y = round((x - 1.5) * PX), round((r * ROW + 1.5) * PX)
            if X < W * PX - 1:
                s = strip.transpose(Image.FLIP_TOP_BOTTOM) if (r + int(x)) % 2 else strip
                a = np.asarray(s, np.float32)[:, :W * PX - X]
                out[Y:Y + a.shape[0], X:X + a.shape[1], :3] = a * .35; out[Y:Y + a.shape[0], X:X + a.shape[1], 3] = 0
                weight[Y:Y + a.shape[0], X:X + a.shape[1]] = .35
            x += 10
    for r, bricks in enumerate(rows):
        x = 0.0                                    # distance from the joint, mm
        for n, (name, w, flip) in enumerate(bricks):
            # pictures are laid out for the right wall; the left one is mirrored at the end
            c, l, rr = cell(name, w, n == 0, flip != (wall == 'left'))
            a = c
            h, ww = a.shape[:2]
            fx = np.minimum(np.arange(ww) + .5, ww - np.arange(ww) - .5) / PX
            fy = np.minimum(np.arange(h) + .5, h - np.arange(h) - .5) / PX
            k = (np.clip(fx / 3.5, .02, 1)[None, :] * np.clip(fy / 3.5, .02, 1)[:, None])[..., None]
            if n == 0 and l == 0:                  # right up to the joint
                k = (np.clip(np.minimum(fx, 99) * 0 + np.minimum(1, (ww - np.arange(ww)) / PX / 3.5), .02, 1)[None, :] * np.clip(fy / 3.5, .02, 1)[:, None])[..., None]
            X, Y = round((x - l) * PX), round((r * ROW + 4.5 - 5) * PX)
            sx, sy = max(0, -X), max(0, -Y)
            ex, ey = min(ww, W * PX - X), min(h, H * PX - Y)
            if ex > sx and ey > sy:
                out[Y + sy:Y + ey, X + sx:X + ex] += a[sy:ey, sx:ex] * k[sy:ey, sx:ex]
                weight[Y + sy:Y + ey, X + sx:X + ex] += k[sy:ey, sx:ex]
            x += w + 10
    return out / weight


f = lambda *a: list(a)
left = [
    f(('R6', 157, 0), ('R7', 213, 1), ('R9', 213, 0)),
    f(('R11', 213, 0), ('R5', 213, 1), ('R7', 213, 0)),
    f(('R4', 157, 0), ('R9', 213, 1), ('R5', 213, 0)),
    f(('R5', 213, 0), ('R11', 213, 1), ('R9', 213, 0)),
    f(('R2', 157, 0), ('R7', 213, 0), ('R11', 213, 1)),
    f(('R9', 213, 0), ('R5', 213, 0), ('R7', 213, 1)),
    f(('R8', 157, 0), ('R11', 213, 0), ('R5', 213, 1)),
    f(('R7', 213, 0), ('R9', 213, 1), ('R11', 213, 0)),
]
right = [
    f(('B1', 102, 0), ('D5', 102, 1), ('B7', 102, 1), ('D9', 102, 0), ('B5', 102, 1)),
    f(('D2', 213, 0), ('B8', 213, 1), ('D6', 213, 0)),
    f(('D3', 102, 0), ('B3', 102, 0), ('D5', 102, 1), ('B9', 102, 1), ('D7', 102, 0)),
    f(('B4', 213, 0), ('D6', 213, 1), ('B11', 213, 0)),
    f(('B5', 102, 0), ('D5', 102, 0), ('B10', 102, 0), ('D3', 102, 1), ('B1', 102, 1)),
    f(('D6', 213, 0), ('B4', 213, 1), ('D2', 213, 1)),
    f(('D7', 102, 0), ('B7', 102, 0), ('D9', 102, 1), ('B3', 102, 1), ('D5', 102, 0)),
    f(('B8', 213, 0), ('D2', 213, 1), ('B4', 213, 0)),
]
walls = {'left': lay(left, 'left'), 'right': lay(right, 'right')}
for n, a in walls.items():
    a = np.clip(a if n == 'right' else a[:, ::-1], 0, 255).astype(np.uint8)
    Image.fromarray(a[..., :3].copy()).save(OUT / f'wall-{n}.png')
    Image.fromarray(a[..., 3].copy()).save(OUT / f'mask-{n}.png')
