"""The building, as numbers only: no Blender in here, so the web page and Blender use exactly the same shapes.

Metres. x runs right along face A, y is up, z comes out of face A towards the viewer.
Face A is the plane z = 0 (x from 0 to LA). Face B is the plane x = 0 (z from -LB to 0) and looks left.
Face W is a lower wing that runs away to the left.
"""
import numpy as np

FLOOR = 3.9
BASE = 4.6                       # top of the ground floor, where the fins begin
FLOORS = 11                      # floors above it
TOP = BASE + FLOORS * FLOOR      # 47.5: the roof line
CROWN = 5.6
BAY = 3.6                        # fin to fin
PANE = BAY / 3
LA, LB = BAY * 13, BAY * 8
W0, W1 = np.array([-56.0, -23.0]), np.array([-3.0, -5.0])      # the wing's two ends, seen from above (x, z)
WL = float(np.linalg.norm(W1 - W0))
WD = (W1 - W0) / WL                                              # along the wing
WN = np.array([-WD[1], WD[0]])                                   # out of it, towards the viewer
WFLOORS = 9
WTOP = BASE + WFLOORS * FLOOR + 1.2


class Part:
    """Quads, each with its own place in the light map."""
    def __init__(self, name):
        self.name, self.quads, self.info = name, [], []

    def quad(self, a, b, c, d, flip=False, **info):
        # a, b along the bottom, c, d back along the top, anticlockwise seen from outside
        q = [np.asarray(p, float) for p in (a, b, c, d)]
        if flip:
            q = [q[1], q[0], q[3], q[2]]
            info = {**info, 'foot': (info['foot'][1], info['foot'][0], info['foot'][3], info['foot'][2])} if 'foot' in info else info
        self.quads.append(q)
        self.info.append(info)


def wall(face):
    """Where a point u along a face, and d out from it, is."""
    if face == 'A':
        return lambda u, y, d: (u, y, d)
    if face == 'B':
        return lambda u, y, d: (-d, y, -u)
    return lambda u, y, d: (W0[0] + WD[0] * u + WN[0] * d, y, W0[1] + WD[1] * u + WN[1] * d)


def fin_nodes(i, y0, y1, seg, small=0.45):
    """The folds of one fin: height, sideways lean of its edge, how far it stands out, half widths of its foot."""
    phase = (i % 2) * 0.5 + 0.12 * np.sin(i * 2.1)
    ys, k = [], 0
    while True:
        y = y0 + (k + phase) * seg
        if y > y1 - seg * 0.2:
            break
        if y > y0 + seg * 0.2:
            ys.append((y, k))
        k += 1
    nodes = [(y0, 0.0, small, 0.5, 0.5)]
    for y, k in ys:
        way = 1 if (k + i // 2) % 2 else -1
        wide = k % 2 == (i // 2) % 2
        deep = 0.98 if wide else 0.62
        half = 1.42 if wide else 0.70
        # the ridge stands to the right, so that the low sun catches a narrow leaf and the broad one stays in shade
        nodes.append((y, 0.44 + 0.40 * way, deep, half + 0.10, half + 0.02))
    nodes.append((y1, 0.0, small, 0.5, 0.5))
    return nodes


FOOT_L, FOOT_R = (0, 1, 1, 0), (1, 0, 0, 1)       # 0 where a leaf meets the wall, 1 at its outer edge


def build():
    fins, crown, glass, solid = (Part(n) for n in ('fins', 'crown', 'glass', 'solid'))
    seg = FLOOR * 2.5

    def fin(at, u, nodes, flip, **info):
        for (y, s, d, l, r), (Y, S, D, L, R) in zip(nodes, nodes[1:]):
            fins.quad(at(u - l, y, 0), at(u + s, y, d), at(u + S, Y, D), at(u - L, Y, 0), flip, foot=FOOT_L, **info)
            fins.quad(at(u + s, y, d), at(u + r, y, 0), at(u + R, Y, 0), at(u + S, Y, D), flip, foot=FOOT_R, **info)

    for face, long in (('A', LA), ('B', LB)):
        for i in range(1, int(round(long / BAY)) + 1):
            fin(wall(face), i * BAY, fin_nodes(i + (0 if face == 'A' else 1), BASE, TOP + 0.2, seg), face == 'B', face=face, bay=i)
    for i in range(int(WL / BAY)):
        u = WL - 2.2 - i * BAY
        fin(wall('W'), u, fin_nodes(i, 0.0, WTOP - 0.1, seg * 0.8), False, face='W', bay=i)

    # ---- the corner fin wraps round both faces
    corner = []
    for y, s, d, l, r in fin_nodes(3, BASE, TOP + 0.2, seg, small=0.6):
        lean = s * 2.0
        corner.append(((0.0, y, -(0.95 - 0.3 * s)), (-(0.5 + 0.4 * d - lean * 0.4), y, 0.5 + 0.4 * d + lean * 0.4), (0.95 + 0.3 * s, y, 0.0)))
    for (l, p, r), (L, P, R) in zip(corner, corner[1:]):
        fins.quad(l, p, P, L, foot=FOOT_L, bay=0, face='B')
        fins.quad(p, r, R, P, foot=FOOT_R, bay=0, face='A')

    # ---- the crown: a woven metal screen, drawn by the page itself, leaning out a little
    lean0, lean1 = 0.7, 1.15
    c0, c1 = TOP + 0.5, TOP + CROWN
    crown.quad((-lean0, c0, lean0), (LA, c0, lean0), (LA, c1, lean1), (-lean1, c1, lean1), face='A', bay=0)
    crown.quad((-lean0, c0, -LB), (-lean0, c0, lean0), (-lean1, c1, lean1), (-lean1, c1, -LB), face='B', bay=0)

    def box(face, u0, u1, y0, y1, d0, d1):
        at = wall(face)
        flip = face == 'B'
        for q in ((at(u0, y0, d1), at(u1, y0, d1), at(u1, y1, d1), at(u0, y1, d1)),
                  (at(u0, y0, d0), at(u0, y0, d1), at(u0, y1, d1), at(u0, y1, d0)),
                  (at(u1, y0, d1), at(u1, y0, d0), at(u1, y1, d0), at(u1, y1, d1)),
                  (at(u0, y1, d1), at(u1, y1, d1), at(u1, y1, d0), at(u0, y1, d0)),
                  (at(u0, y0, d0), at(u1, y0, d0), at(u1, y0, d1), at(u0, y0, d1))):
            solid.quad(*q, flip, face=face, bay=0)

    box('A', -0.95, LA, TOP, TOP + 0.5, -0.5, 1.1)
    box('B', -0.95, LB, TOP, TOP + 0.5, -0.5, 1.1)
    box('A', -1.3, LA, c1, c1 + 0.25, -0.5, 1.3)
    box('B', -1.3, LB, c1, c1 + 0.25, -0.5, 1.3)
    box('W', -1.0, WL + 0.3, WTOP, WTOP + 0.8, -0.5, 0.9)
    box('A', -0.4, LA, BASE - 0.5, BASE, -0.2, 1.3)
    box('B', -0.4, LB, BASE - 0.5, BASE, -0.2, 1.3)

    for face, long, top in (('A', LA, TOP), ('B', LB, TOP), ('W', WL, WTOP)):
        at = wall(face)
        glass.quad(at(0, 0, 0), at(long, 0, 0), at(long, top, 0), at(0, top, 0), face == 'B', face=face, bay=0)
    return {p.name: p for p in (fins, crown, glass, solid)}


if __name__ == '__main__':
    for name, part in build().items():
        print(name, len(part.quads), 'quads')
    print('wing', WL, 'top', WTOP)
