"""Works out how light falls on the building, once, and saves it for the web page.

Three maps of the same surfaces, so that the page can fade between day and night:
  sun   the low evening sun, with its shadows and what bounces
  sky   the soft light of the sky, darker in the folds
  room  light spilling out of the windows after dark
Also writes the shapes themselves, packed small. Usage: bake.py [shapes|sun|sky|room ...] [samples]
The light needs Blender as a Python module (pip install bpy). The shapes need only NumPy.
"""
import math, struct, sys, time
from pathlib import Path
import numpy as np
import model as M

OUT = Path(__file__).resolve().parent / 'out'

SIZE = 1024
FIN_PX, WALL_PX = 9.9, 5.6      # points per metre in the light map


def pack(parts):
    """Give every quad of the fins and the glass its own rectangle: x, y, w, h in points."""
    jobs = []
    for name in ('fins', 'glass'):
        px = FIN_PX if name == 'fins' else WALL_PX
        for q in parts[name].quads:
            a, b, c, d = q
            w = max(np.linalg.norm(b - a), np.linalg.norm(c - d))
            h = max(np.linalg.norm(d - a), np.linalg.norm(c - b))
            jobs.append([name, max(4, math.ceil(w * px) + 1), max(4, math.ceil(h * px) + 1)])
    order = sorted(range(len(jobs)), key=lambda i: (-jobs[i][2], -jobs[i][1]))
    x = y = row = 0
    place = [None] * len(jobs)
    for i in order:
        _, w, h = jobs[i]
        if x + w + 2 > SIZE:
            x, y, row = 0, y + row, 0
        place[i] = (x + 1, y + 1, w, h)
        x += w + 2
        row = max(row, h + 2)
    assert y + row <= SIZE, f'does not fit: {y + row}'
    print('light map filled to', y + row, 'of', SIZE)
    uv = {}
    for (name, _, _), (x, y, w, h) in zip(jobs, place):
        # corners at the centres of the outermost points, so that neighbours never bleed in
        uv.setdefault(name, []).append(np.array([(x + .5, y + .5), (x + w - .5, y + .5), (x + w - .5, y + h - .5), (x + .5, y + h - .5)]) / SIZE)
    return uv


def shapes(parts, uv):
    """Four corners for each quad, 16 bytes each: place (3 x 16 bit, 1/512 m), facing (3 x 8 bit), part + 8 x face,
    light map (2 x 16 bit), 0 at the wall and 255 at the outer edge, bay."""
    kinds = {'glass': 0, 'fins': 1, 'crown': 2, 'solid': 3}
    faces = {'A': 0, 'B': 1, 'W': 2}
    out = bytearray()
    for name in kinds:
        for n, (q, info) in enumerate(zip(parts[name].quads, parts[name].info)):
            t = uv[name][n] if name in uv else np.zeros((4, 2))
            nrm = np.cross(q[1] - q[0], q[2] - q[0]) + np.cross(q[2] - q[0], q[3] - q[0])
            nrm = nrm / (np.linalg.norm(nrm) or 1)
            for i in range(4):
                x, y, z = np.round(q[i] * 512).astype(int)
                out += struct.pack('<hhhbbbBHHBB', x, y, z, *[int(round(v * 127)) for v in nrm], kinds[name] + 8 * faces[info['face']],
                                   int(round(t[i][0] * 65535)), int(round(t[i][1] * 65535)), 255 * info.get('foot', (1, 1, 1, 1))[i], info.get('bay', 0))
    return bytes(out)


def bake(kind, parts, uv, samples):
    import bpy
    import blender as S
    s = S.fresh()
    matt = lambda colour: (lambda t: S.node(t, 'ShaderNodeBsdfDiffuse', Color=(*colour, 1)).outputs[0])
    image = bpy.data.images.new('light', SIZE, SIZE, alpha=False, float_buffer=True)

    def target(colour):
        def build(t):
            n = t.nodes.new('ShaderNodeTexImage')
            n.image = image
            t.nodes.active = n
            return matt(colour)(t)
        return build
    objects = []
    for name, colour in (('fins', (.42, .31, .16)), ('glass', (.05, .05, .055))):
        o = S.mesh(name, parts[name], S.material(name, target(colour)))
        layer = o.data.uv_layers.new(name='light')
        for f, poly in enumerate(o.data.polygons):
            t = uv[name][f // 2]
            for loop, corner in zip(poly.loop_indices, ((0, 1, 2), (0, 2, 3))[f % 2]):
                layer.data[loop].uv = t[corner]
        objects.append(o)
    for name, colour in (('crown', (.42, .31, .16)), ('solid', (.03, .03, .03))):
        S.mesh(name, parts[name], S.material(name, matt(colour)))
    # the street
    bpy.ops.mesh.primitive_plane_add(size=600, location=(0, 0, 0))
    bpy.context.object.data.materials.append(S.material('street', matt((.06, .06, .06))))

    w = bpy.data.worlds.new('sky')
    s.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = (1, 1, 1, 1)
    bg.inputs[1].default_value = 1.0 if kind == 'sky' else 0.0
    if kind == 'sun':
        d = bpy.data.lights.new('sun', 'SUN')
        d.energy, d.angle = math.pi, math.radians(1.6)
        o = bpy.data.objects.new('sun', d)
        from mathutils import Vector
        o.rotation_euler = Vector(S.B(SUN)).normalized().to_track_quat('Z', 'Y').to_euler()
        s.collection.objects.link(o)
    if kind == 'room':
        glow = M.Part('glow')
        for face, long, floors in (('A', M.LA, M.FLOORS), ('B', M.LB, M.FLOORS), ('W', M.WL, M.WFLOORS)):
            at = M.wall(face)
            for f in range(-1, floors):
                y = M.BASE + f * M.FLOOR
                glow.quad(at(0, y + 1.0, .012), at(long, y + 1.0, .012), at(long, y + 3.86, .012), at(0, y + 3.86, .012), face == 'B', face=face)
        S.mesh('glow', glow, S.material('glow', lambda t: S.node(t, 'ShaderNodeEmission', Strength=1.0).outputs[0]))
    s.cycles.samples = samples
    s.cycles.use_adaptive_sampling = False
    s.cycles.max_bounces = 4
    b = s.render.bake
    b.margin, b.use_clear = 2, True
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    t = time.time()
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=2, use_clear=True)
    px = np.empty(SIZE * SIZE * 4, np.float32)
    image.pixels.foreach_get(px)
    px = px.reshape(SIZE, SIZE, 4)[..., :3].mean(-1)
    np.save(OUT / f'{kind}.npy', px)
    print(kind, 'baked in', round(time.time() - t, 1), 's; brightest', round(float(px.max()), 3), 'usual', round(float(np.percentile(px, 99)), 3), flush=True)


SUN = (0.80, 0.28, 0.50)        # where the sun is: right, a little up, a little in front

if __name__ == '__main__':
    jobs = [a for a in sys.argv[1:] if not a.isdigit()]
    samples = next((int(a) for a in sys.argv[1:] if a.isdigit()), 64)
    parts = M.build()
    uv = pack(parts)
    OUT.mkdir(exist_ok=True)
    if 'shapes' in jobs:
        data = shapes(parts, uv)
        (OUT / 'tower.bin').write_bytes(data)
        print('shapes', len(data), 'bytes')
    for kind in jobs:
        if kind != 'shapes':
            bake(kind, parts, uv, samples)
