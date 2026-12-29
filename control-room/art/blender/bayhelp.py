import bpy, bmesh, math, os, mathutils
from bpy_extras.object_utils import world_to_camera_view
pi = math.pi
# ART (this folder) is set by the caller; see README.md.
SCRATCH = os.path.join(ART, "out")
KIT = os.path.join(ART, "..", "..", "..", "lib", "kenney_modular-space-kit_1.0", "Models", "GLB format")


def coll(name, parent="sleep_bay"):
    c = bpy.data.collections.get(name)
    if not c:
        c = bpy.data.collections.new(name)
        bpy.data.collections[parent].children.link(c)
    return c


def clear(c):
    for o in list(c.objects):
        bpy.data.objects.remove(o)


def mat(name, rgb, em=None, es=0.0, rough=0.6, metal=0.0, alpha=1.0, trans=0.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Alpha"].default_value = alpha
    b.inputs["Transmission Weight"].default_value = trans
    if em:
        b.inputs["Emission Color"].default_value = (*em, 1)
        b.inputs["Emission Strength"].default_value = es
    else:
        b.inputs["Emission Strength"].default_value = 0
    return m


def _obj(name, me, c, loc, rot, m):
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old)
    o = bpy.data.objects.new(name, me)
    c.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    if m:
        me.materials.append(m)
    return o


def box(name, c, loc, size, rot=(0, 0, 0), m=None, bevel=0.05):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bm.to_mesh(me)
    bm.free()
    o = _obj(name, me, c, loc, rot, m)
    o.scale = size
    if bevel:
        b = o.modifiers.new("bev", "BEVEL")
        b.width = bevel
        b.segments = 2
    return o


def cyl(name, c, loc, r, depth, rot=(0, 0, 0), m=None, seg=24, r2=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return _obj(name, me, c, loc, rot, m)


def torus(name, c, loc, R, r, rot=(0, 0, 0), m=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=48, minor_segments=12)
    o = bpy.context.active_object
    for cc in o.users_collection:
        cc.objects.unlink(o)
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old)
    c.objects.link(o)
    o.name = name
    o.location = loc
    o.rotation_euler = rot
    if m:
        o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def kit(name, c, loc, rot=(0, 0, 0), tag=None):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(KIT, name + ".glb"))
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        for cc in o.users_collection:
            cc.objects.unlink(o)
        c.objects.link(o)
        if tag:
            o.name = tag if o.parent is None else tag + "_" + o.name.split(".")[0]
    root = [o for o in new if o.parent is None][0]
    root.location = loc
    root.rotation_euler = rot
    return root


# The game's frame (x fore, y starboard, z zenith, screen right = up x front)
# is left-handed. Everything is authored in game coordinates, then mirror_y()
# flips the built scene into Blender's right-handed space (y -> -y), and the
# cameras aim along the flipped axes.
FACE_VIEW = {
    "+y": ((0, 1, 0), (0, 0, 1)),
    "-y": ((0, -1, 0), (0, 0, 1)),
    "+x": ((1, 0, 0), (0, 0, 1)),
    "-x": ((-1, 0, 0), (0, 0, 1)),
    "+z": ((0, 0, 1), (-1, 0, 0)),
    "-z": ((0, 0, -1), (1, 0, 0)),
}


def to_blender(v):
    return mathutils.Vector((v[0], -v[1], v[2]))


def face_rot(face):
    """Rotation whose local X is screen right, Y screen up, Z toward the viewer."""
    f, u = (to_blender(v) for v in FACE_VIEW[face])
    r = f.cross(u)
    return mathutils.Matrix((r, u, -f)).transposed().to_euler()


def mirror_y(c):
    """Reflect every object in collection c across the XZ plane (game -> Blender).
    Text keeps its own rotation (set with face_rot after mirroring) so it is not
    drawn backwards."""
    for o in c.all_objects:
        o.location.y = -o.location.y
        if o.type == "FONT":
            continue
        a, b, cc = o.rotation_euler
        o.rotation_euler = (-a, b, -cc)


def aim(face):
    cam = bpy.data.objects["Camera"]
    cam.location = (0, 0, 0)
    cam.rotation_euler = face_rot(face)
    return cam


def render(face, path=None, samples=None):
    aim(face)
    sc = bpy.context.scene
    sc.render.filepath = path or os.path.join(SCRATCH, f"face_{face}.png")
    bpy.ops.render.render(write_still=True)
    return sc.render.filepath


def rect_of(names, face):
    """Screen rect [x, y, w, h] in % (y down) of the objects' bounding boxes."""
    cam = aim(face)
    bpy.context.view_layer.update()
    sc = bpy.context.scene
    xs, ys = [], []
    for n in names:
        o = bpy.data.objects[n]
        objs = [o] + list(o.children_recursive)
        for oo in objs:
            if oo.type != "MESH":
                continue
            for cpt in oo.bound_box:
                p = world_to_camera_view(sc, cam, oo.matrix_world @ mathutils.Vector(cpt))
                xs.append(p.x)
                ys.append(1 - p.y)
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    return [round(100 * x0), round(100 * y0), round(100 * (x1 - x0)), round(100 * (y1 - y0))]
