"""A few short cuts for Blender: an empty scene, a material, a shape."""
import bpy, addon_utils

B = lambda p: (p[0], -p[2], p[1])     # from the page's axes to Blender's


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable('cycles', default_set=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.device = 'CPU'
    s.view_settings.view_transform = 'Raw'
    return s


def material(name, build):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    out = t.nodes.new('ShaderNodeOutputMaterial')
    t.links.new(build(t), out.inputs['Surface'])
    return m


def node(t, kind, **values):
    n = t.nodes.new(kind)
    for k, v in values.items():
        if k in n.inputs:
            n.inputs[k].default_value = v
        else:
            setattr(n, k, v)
    return n


def mesh(name, part, mat):
    verts, faces = [], []
    for q in part.quads:
        i = len(verts)
        verts += [B(p) for p in q]
        faces += [(i, i + 1, i + 2), (i, i + 2, i + 3)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o
