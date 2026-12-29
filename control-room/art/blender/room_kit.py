# Shared kit for the room renders (every room after the sleep bay).
#
# Run inside Blender with ART set to this folder (see README.md). Rooms are
# near-cubes 8 x 8 x 8.5 kit units centred on the camera. Everything here is
# placed directly in Blender coordinates through FACE FRAMES, so the game's
# left-handed axes are handled in one place:
#
#   frame(F) -> (n, r, u): the face's outward normal, and the directions that
#   are right and up in that face's image, all as Blender vectors.
#
# Props are placed with face-local (x, y) = (right, up) in kit units, and a
# depth d0 measured from the wall plane into the room. Their local X/Y/Z are
# right/up/toward the viewer, so a box of size (w, h, depth) sits flat on the
# face.

import json
import math
import os

import bmesh
import bpy
import mathutils
from bpy_extras.object_utils import world_to_camera_view

pi = math.pi
KIT = os.path.join(ART, "..", "..", "..", "lib", "kenney_modular-space-kit_1.0", "Models", "GLB format")
TEX = os.path.join(ART, "textures")
OUT = os.path.join(ART, "out")

FACES = ["+x", "-x", "+y", "-y", "+z", "-z"]
WALLS = ["+x", "-x", "+y", "-y"]
# game face -> (outward normal, image up), game coordinates
FACE_VIEW = {
    "+y": ((0, 1, 0), (0, 0, 1)),
    "-y": ((0, -1, 0), (0, 0, 1)),
    "+x": ((1, 0, 0), (0, 0, 1)),
    "-x": ((-1, 0, 0), (0, 0, 1)),
    "+z": ((0, 0, 1), (-1, 0, 0)),
    "-z": ((0, 0, -1), (1, 0, 0)),
}
H = 4.25  # floor/ceiling plane
WALL = 4.0  # wall plane


def V(*a):
    return mathutils.Vector(a)


def to_blender(v):
    return V(v[0], -v[1], v[2])


def frame(F):
    n, u = (to_blender(v) for v in FACE_VIEW[F])
    return n, n.cross(u), u  # camera right = forward x up in Blender


def plane(F):
    return H if F[1] == "z" else WALL


def face_matrix(F):
    n, r, u = frame(F)
    return mathutils.Matrix((r, u, -n)).transposed()


def at(F, x, y, d):
    """World point at face-local (x, y), d in front of the face plane."""
    n, r, u = frame(F)
    return n * (plane(F) - d) + r * x + u * y


# ---------- collections ----------
def room_collection():
    c = bpy.data.collections.get("room")
    if not c:
        c = bpy.data.collections.new("room")
        bpy.context.scene.collection.children.link(c)
    return c


def clear_room():
    c = room_collection()
    for o in list(c.all_objects):
        bpy.data.objects.remove(o)
    return c


# ---------- materials ----------
def mat(name, rgb, em=None, es=0.0, rough=0.6, metal=0.0, alpha=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Alpha"].default_value = alpha
    if alpha < 1:
        m.surface_render_method = "BLENDED"
    if em:
        b.inputs["Emission Color"].default_value = (*em, 1)
        b.inputs["Emission Strength"].default_value = es
    else:
        b.inputs["Emission Strength"].default_value = 0
    return m


def image_mat(name, png, strength=1.6, emissive=True):
    """A screen (emissive) or a printed surface (lit) showing textures/<png>.png."""
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(os.path.join(TEX, png + ".png"), check_existing=True)
    if emissive:
        sh = nt.nodes.new("ShaderNodeEmission")
        sh.inputs["Strength"].default_value = strength
        nt.links.new(tex.outputs["Color"], sh.inputs["Color"])
        nt.links.new(sh.outputs["Emission"], out.inputs["Surface"])
    else:
        sh = nt.nodes.new("ShaderNodeBsdfPrincipled")
        sh.inputs["Roughness"].default_value = 0.8
        nt.links.new(tex.outputs["Color"], sh.inputs["Base Color"])
        nt.links.new(sh.outputs["BSDF"], out.inputs["Surface"])
    return m


TRIM = mat("k_trim", (0.16, 0.2, 0.33))
RAIL = mat("k_rail", (0.9, 0.5, 0.1))
BACK = mat("k_back", (0.08, 0.09, 0.14))
DECK = mat("k_deck", (0.1, 0.11, 0.16), rough=0.7)
WHITE = mat("k_white", (0.75, 0.76, 0.8), rough=0.4)
DARK = mat("k_dark", (0.02, 0.02, 0.03), rough=0.5)
METAL = mat("k_metal", (0.5, 0.52, 0.56), rough=0.3, metal=0.8)
GREY = mat("k_grey", (0.3, 0.32, 0.36), rough=0.5, metal=0.3)
RED_EM = mat("k_red_em", (0.3, 0, 0), em=(1, 0.05, 0.02), es=12)
AMBER_EM = mat("k_amber_em", (0.3, 0.15, 0), em=(1, 0.45, 0.05), es=8)
GREEN_EM = mat("k_green_em", (0, 0.2, 0), em=(0.1, 1, 0.2), es=6)
BLUE_EM = mat("k_blue_em", (0, 0.05, 0.2), em=(0.2, 0.5, 1), es=6)
LED_RED = mat("k_led_red", (0.3, 0, 0), em=(1, 0.05, 0.02), es=3)
LED_AMBER = mat("k_led_amber", (0.3, 0.15, 0), em=(1, 0.45, 0.05), es=3)
LED_GREEN = mat("k_led_green", (0, 0.2, 0), em=(0.1, 1, 0.2), es=3)
GLASS = mat("k_glass", (0.7, 0.85, 1.0), rough=0.15, alpha=0.18)


# ---------- primitives ----------
def _obj(name, me, c, m):
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old)
    o = bpy.data.objects.new(name, me)
    c.objects.link(o)
    if m:
        me.materials.append(m)
    return o


def _cube_mesh(name):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bm.to_mesh(me)
    bm.free()
    return me


def _bevel(o, w, seg=2):
    if w:
        b = o.modifiers.new("bev", "BEVEL")
        b.width = w
        b.segments = seg


def wbox(name, loc, size, rot=(0, 0, 0), m=None, bevel=0.05):
    """Box in world (Blender) coordinates."""
    o = _obj(name, _cube_mesh(name), room_collection(), m)
    o.location = loc
    o.rotation_euler = rot
    o.scale = size
    _bevel(o, bevel)
    return o


def fbox(name, F, x, y, w, h, depth, m=None, d0=0.0, bevel=0.05, tilt=0.0):
    """Box on face F: w across, h up, `depth` deep, its back d0 in front of the plane.
    tilt (radians) leans the top toward the viewer."""
    o = _obj(name, _cube_mesh(name), room_collection(), m)
    M = face_matrix(F) @ mathutils.Matrix.Rotation(-tilt, 3, "X")
    o.matrix_world = mathutils.Matrix.Translation(at(F, x, y, d0 + depth / 2)) @ M.to_4x4()
    o.scale = (w, h, depth)
    _bevel(o, bevel)
    return o


def fcyl(name, F, x, y, r, depth, m=None, d0=0.0, seg=24, r2=None, axis="z"):
    """Cylinder on face F. axis 'z' points at the viewer (a knob, a disc);
    'x' runs across the image, 'y' up it (a pipe, a rail)."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=depth)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = _obj(name, me, room_collection(), m)
    turn = {"z": mathutils.Matrix.Identity(3), "x": mathutils.Matrix.Rotation(pi / 2, 3, "Y"), "y": mathutils.Matrix.Rotation(pi / 2, 3, "X")}[axis]
    o.matrix_world = mathutils.Matrix.Translation(at(F, x, y, d0 + (depth / 2 if axis == "z" else r))) @ (face_matrix(F) @ turn).to_4x4()
    return o


def ftorus(name, F, x, y, R, r, m=None, d0=0.0):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=48, minor_segments=12)
    o = bpy.context.active_object
    for cc in o.users_collection:
        cc.objects.unlink(o)
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old)
    room_collection().objects.link(o)
    o.name = name
    for p in o.data.polygons:
        p.use_smooth = True
    if m:
        o.data.materials.append(m)
    o.matrix_world = mathutils.Matrix.Translation(at(F, x, y, d0 + r)) @ face_matrix(F).to_4x4()
    return o


def ftext(name, F, x, y, body, size, m, d0=0.0, align="CENTER"):
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old)
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.align_x = align
    cu.align_y = "CENTER"
    o = bpy.data.objects.new(name, cu)
    room_collection().objects.link(o)
    o.matrix_world = mathutils.Matrix.Translation(at(F, x, y, d0)) @ face_matrix(F).to_4x4()
    cu.materials.append(m)
    return o


def fscreen(name, F, x, y, w, h, png, d0=0.0, depth=0.18, strength=1.6, bezel=0.12, tilt=0.0, emissive=True):
    """A display: a dark bezel box with the picture on its front."""
    fbox(name + "_bezel", F, x, y, w + 2 * bezel, h + 2 * bezel, depth, m=DARK, d0=d0, bevel=0.04, tilt=tilt)
    return fplane(name, F, x, y, w, h, image_mat("img_" + png, png, strength, emissive), d0=d0 + depth + 0.005, tilt=tilt)


def fplane(name, F, x, y, w, h, m, d0=0.0, tilt=0.0, spin=0.0):
    """A flat picture facing the viewer, its image the right way up (spin: turned in its plane)."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([(-0.5, -0.5, 0), (0.5, -0.5, 0), (0.5, 0.5, 0), (-0.5, 0.5, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new()
    for li, (u_, v_) in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[li].uv = (u_, v_)
    o = _obj(name, me, room_collection(), m)
    M = face_matrix(F) @ mathutils.Matrix.Rotation(-tilt, 3, "X") @ mathutils.Matrix.Rotation(spin, 3, "Z")
    o.matrix_world = mathutils.Matrix.Translation(at(F, x, y, d0)) @ M.to_4x4()
    o.scale = (w, h, 1)
    return o


def fcable(name, F, pts, r, m):
    """A cable through face-local points (x, y, d), smoothed, as a beveled curve."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 3
    sp = cu.splines.new("NURBS")
    sp.points.add(len(pts) - 1)
    for p_, (x, y, d) in zip(sp.points, pts):
        w = at(F, x, y, d)
        p_.co = (w.x, w.y, w.z, 1)
    sp.use_endpoint_u = True
    sp.order_u = min(4, len(pts))
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old)
    o = bpy.data.objects.new(name, cu)
    room_collection().objects.link(o)
    cu.materials.append(m)
    return o


def kit(name, tag):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(KIT, name + ".glb"))
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        for cc in o.users_collection:
            cc.objects.unlink(o)
        room_collection().objects.link(o)
        o.animation_data_clear()
        o.name = tag if o.parent is None else tag + "_" + o.name.split(".")[0]
    return [o for o in new if o.parent is None][0]


def basis(x_axis, y_axis, z_axis, loc):
    M = mathutils.Matrix((x_axis, y_axis, z_axis)).transposed().to_4x4()
    M.translation = loc
    return M


# ---------- shell ----------
GATE_HALF = 2.15


def shell(hatches, no_band=()):
    """hatches: {face: 'open' | 'sealed'}. Builds walls, floor, ceiling, trims,
    rails, and a kit gate in every hatch face (open ones with a lit passage)."""
    zN = V(0, 0, 1)
    for F in WALLS:
        n, r, u = frame(F)
        t = r  # along the wall, image right
        has = F in hatches
        for k, off in enumerate((-2, 2)):
            for row, (zsign, up) in enumerate(((-1, zN), (1, -zN))):
                y_axis = -n
                z_axis = up
                x_axis = y_axis.cross(z_axis)
                loc = n * 5 + t * off + V(0, 0, zsign * H)
                o = kit("template-wall", f"wall{F}_{row}{k}")
                if has:
                    loc = n * 5 + t * (math.copysign(4 - 0.94, off)) + V(0, 0, zsign * H)
                o.matrix_world = basis(x_axis, y_axis, z_axis, loc)
                if has:
                    o.scale = (0.47, 1, 1)
        # backing
        if has:
            for s in (-1, 1):
                b = wbox(f"back{F}{s}", (0, 0, 0), (1, 1, 1), m=BACK, bevel=0)
                b.matrix_world = basis(t, -n, zN, n * 4.7 + t * (s * 3.0))
                b.scale = (3, 0.2, 9)
            for zs in (-1, 1):
                tb = wbox(f"hatch_trim{F}{zs}", (0, 0, 0), (1, 1, 1), m=TRIM)
                tb.matrix_world = basis(t, -n, zN, n * 4.35 + V(0, 0, zs * 3.29))
                tb.scale = (4.3, 0.7, 1.95)
        else:
            b = wbox(f"back{F}", (0, 0, 0), (1, 1, 1), m=BACK, bevel=0)
            b.matrix_world = basis(t, -n, zN, n * 4.7)
            b.scale = (9, 0.2, 9)
        # rail band
        if F not in no_band:
            spans = [(-3.7, -GATE_HALF), (GATE_HALF, 3.7)] if has else [(-3.7, 3.7)]
            for i, (a, b2) in enumerate(spans):
                mid, L = (a + b2) / 2, b2 - a
                band = wbox(f"band{F}{i}", (0, 0, 0), (1, 1, 1), m=TRIM)
                band.matrix_world = basis(t, -n, zN, n * 3.8 + t * mid)
                band.scale = (L, 0.4, 1.15)
                fcyl(f"rail{F}{i}", F, mid, 0, 0.07, L - 0.6, m=RAIL, d0=0.45, axis="x")
    # corners
    for sx in (-1, 1):
        for sy in (-1, 1):
            wbox(f"corner_{sx}{sy}", (sx * 3.88, sy * 3.88, 0), (0.75, 0.4, 8.6), (0, 0, math.atan2(sy, sx) + pi / 2), m=TRIM)
    # floor and ceiling
    for F in ("-z", "+z"):
        n, r, u = frame(F)
        if F in hatches:
            # deck plates framing the opening
            for nm, cx, cy, w, h in (("l", -3.05, 0, 1.9, 8), ("r", 3.05, 0, 1.9, 8), ("t", 0, 3.16, 4.2, 1.68), ("b", 0, -3.16, 4.2, 1.68)):
                fbox(f"deck{F}{nm}", F, cx, cy, w, h, 0.3, m=DECK, d0=-0.3, bevel=0.03)
        else:
            for i, x in enumerate((-2, 2)):
                for j, y in enumerate((-2, 2)):
                    name = "template-floor-detail" if (F == "-z" and (i + j) % 2) else "template-floor"
                    o = kit(name, f"tile{F}{i}{j}")
                    o.location = (x, y, -H if F == "-z" else H)
                    o.rotation_euler = (0 if F == "-z" else pi, 0, 0)
    # gates
    for F, state in hatches.items():
        gate(F, state)


def gate(F, state):
    n, r, u = frame(F)
    up = V(0, 0, 1) if F[1] != "z" else u
    y_axis = -n
    x_axis = y_axis.cross(up)
    g = kit("gate-door", f"gate{F}")
    g.matrix_world = basis(x_axis, y_axis, up, n * 4.3 - up * 2.3)
    door = bpy.data.objects[f"gate{F}_door"]
    door.location.z = 0.25
    if state == "open":
        door.hide_render = True
        door.hide_viewport = True
        glow = mat("k_passage_glow", (0.2, 0.2, 0.25), em=(0.75, 0.85, 1.0), es=0.6)
        for nm, loc, size in (("l", (-1.5, -7, 2.0), (0.2, 4, 4.4)), ("r", (1.5, -7, 2.0), (0.2, 4, 4.4)),
                              ("t", (0, -7, 4.2), (3.2, 4, 0.2)), ("b", (0, -7, -0.2), (3.2, 4, 0.2)),
                              ("end", (0, -9, 2.0), (3.2, 0.2, 4.4))):
            p = wbox(f"passage{F}_{nm}", (0, 0, 0), (1, 1, 1), m=glow if nm == "end" else TRIM, bevel=0)
            p.parent = g
            p.matrix_parent_inverse.identity()
            p.location = loc
            p.scale = size
        d = bpy.data.lights.new(f"passage{F}_light", "POINT")
        d.energy = 60
        d.color = (0.75, 0.85, 1.0)
        lo = bpy.data.objects.new(f"passage{F}_light", d)
        room_collection().objects.link(lo)
        lo.parent = g
        lo.location = (0, -6.5, 2.0)
    return g


# ---------- lights ----------
def light(name, kind, loc, energy, color, rot=None, size=None, aim=None):
    d = bpy.data.lights.new(name, kind)
    d.energy = energy
    d.color = color
    if size and kind == "AREA":
        d.shape = "RECTANGLE"
        d.size, d.size_y = size
    o = bpy.data.objects.new(name, d)
    room_collection().objects.link(o)
    o.location = loc
    if aim is not None:
        o.rotation_euler = (-V(*aim)).to_track_quat("Z", "Y").to_euler()
    elif rot:
        o.rotation_euler = rot
    return o


def ceiling_lights(color, strength, energy, hatch=False, off=(), fill=(0.6, 0.7, 1.0), fill_energy=150, across=False):
    """Two light strips on the ceiling (+z), beside a hatch if there is one.
    across=True runs them across the ceiling image (top and bottom) instead of up it."""
    pos = (-3.1, 3.1) if hatch else ((-3.0, 3.0) if across else (-2.4, 2.4))
    w = 0.6 if hatch or across else 0.85
    lm = mat(f"k_light_{color}", (0.3, 0.3, 0.3), em=color, es=strength)
    for i, p in enumerate(pos):
        x, y, fw, fh = (0, p, 5.8, w + 0.25) if across else (p, 0, w + 0.25, 5.8)
        lw, lh = (5.5, w) if across else (w, 5.5)
        fbox(f"ceil_frame{i}", "+z", x, y, fw, fh, 0.15, m=TRIM, bevel=0.04)
        if i in off:
            fbox(f"ceil_light{i}", "+z", x, y, lw, lh, 0.05, m=DARK, d0=0.15, bevel=0)
            continue
        fbox(f"ceil_light{i}", "+z", x, y, lw, lh, 0.05, m=lm, d0=0.15, bevel=0)
        area = light(f"ceil_area{i}", "AREA", at("+z", x, y, 0.35), energy, color, size=(lw, lh), aim=(0, 0, -1))
        n, r, u = frame("+z")
        # area lights shine along their -Z and are sized along X/Y: X = image right, Z = up (out of the room)
        area.rotation_euler = mathutils.Matrix((r, -u, n)).transposed().to_euler()
    light("fill", "POINT", (0, 0, 0), fill_energy, fill)


def world(rgb=(0.01, 0.01, 0.015)):
    w = bpy.context.scene.world or bpy.data.worlds.new("W")
    bpy.context.scene.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (*rgb, 1)


def fdisc(name, F, x, y, R, m, d0=0.0, seg=48, crop=1.0):
    """A round picture facing the viewer; crop < 1 shows only the middle of the image."""
    me = bpy.data.meshes.new(name)
    verts = [(0, 0, 0)] + [(math.cos(2 * pi * k / seg), math.sin(2 * pi * k / seg), 0) for k in range(seg)]
    faces = [(0, 1 + k, 1 + (k + 1) % seg) for k in range(seg)]
    me.from_pydata(verts, [], faces)
    uv = me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices:
            vx, vy, _ = verts[me.loops[li].vertex_index]
            uv.data[li].uv = (0.5 + 0.5 * crop * vx, 0.5 + 0.5 * crop * vy)
    o = _obj(name, me, room_collection(), m)
    o.matrix_world = mathutils.Matrix.Translation(at(F, x, y, d0)) @ face_matrix(F).to_4x4()
    o.scale = (R, R, 1)
    return o


def sign(F, text, warn=False):
    """Destination sign over a hatch: on the trim above it (walls) or the deck plate (floor, ceiling)."""
    y, d0 = (3.2, 0.7) if F[1] != "z" else (3.15, 0.0)
    plate = mat("k_sign_warn", (0.3, 0.12, 0.0), em=(1.0, 0.45, 0.05), es=3) if warn else mat("k_sign", (0.8, 0.8, 0.82), rough=0.4)
    fbox(f"sign{F}", F, 0, y, 0.17 * len(text) + 0.5, 0.5, 0.05, m=plate, d0=d0, bevel=0.02)
    ftext(f"sign{F}_text", F, 0, y, text, 0.3, DARK, d0=d0 + 0.06)


# ---------- portholes ----------
def porthole(name, F, x, y, R, view="stars", d0=0.0):
    ftorus(name + "_ring", F, x, y, R + 0.05, 0.2, m=WHITE, d0=d0)
    fcyl(name + "_well", F, x, y, R + 0.08, 0.3, m=TRIM, d0=d0 - 0.1)
    fdisc(name, F, x, y, R, image_mat("img_" + view, view, 2.0), d0=d0 + 0.24)  # clear of the well's cap
    for k in range(8):
        a = k * pi / 4
        fcyl(f"{name}_bolt{k}", F, x + (R + 0.05) * math.cos(a), y + (R + 0.05) * math.sin(a), 0.06, 0.12, m=METAL, d0=d0 + 0.3)


# ---------- camera, render, measure ----------
def setup_camera():
    cam = bpy.data.objects["Camera"]
    cam.data.lens_unit = "FOV"
    cam.data.angle = math.radians(108)
    cam.data.clip_start = 0.05
    sc = bpy.context.scene
    sc.camera = cam
    sc.render.resolution_x = sc.render.resolution_y = 1400
    sc.render.engine = "BLENDER_EEVEE"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Punchy"
    return cam


def aim(F):
    cam = bpy.data.objects["Camera"]
    cam.location = (0, 0, 0)
    n, r, u = frame(F)
    cam.rotation_euler = mathutils.Matrix((r, u, -n)).transposed().to_euler()
    return cam


def render(F, path, pct=100, samples=96):
    sc = bpy.context.scene
    sc.render.resolution_percentage = pct
    sc.eevee.taa_render_samples = samples
    aim(F)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def rect_of(names, F):
    cam = aim(F)
    bpy.context.view_layer.update()
    sc = bpy.context.scene
    xs, ys = [], []
    for nm in names:
        o = bpy.data.objects[nm]
        for oo in [o] + list(o.children_recursive):
            if oo.type not in ("MESH", "FONT") or oo.hide_render:
                continue
            for c in oo.bound_box:
                p = world_to_camera_view(sc, cam, oo.matrix_world @ V(*c))
                xs.append(min(max(p.x, 0), 1))
                ys.append(min(max(1 - p.y, 0), 1))
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    return [round(100 * x0), round(100 * y0), round(100 * (x1 - x0)), round(100 * (y1 - y0))]


def build_and_render(room, build, hotspots, faces=FACES, pct=100, samples=96):
    """build(): makes the room. hotspots: {id: (face, [object names])}.
    Renders out/<room>/<room>_<face>.png and writes out/<room>/rects.json."""
    clear_room()
    setup_camera()
    build()
    d = os.path.join(OUT, room)
    os.makedirs(d, exist_ok=True)
    for F in faces:
        render(F, os.path.join(d, f"{room}_{F}.png"), pct, samples)
    rects = {hid: rect_of(names, F) for hid, (F, names) in hotspots.items()}
    with open(os.path.join(d, "rects.json"), "w") as f:
        json.dump(rects, f, indent=1)
    return rects
