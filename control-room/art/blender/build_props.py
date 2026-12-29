import os
# Sleep bay props and lighting. Run after build_shell.py.
# Axes: +x fore, +y starboard, +z zenith. Interior walls at +-4, floor/ceiling at +-4.25.
exec(open(os.path.join(ART, "bayhelp.py")).read())

P = coll("props")
clear(P)
L = coll("lights")
clear(L)

TRIM = mat("bay_trim", (0.16, 0.2, 0.33))
RAIL = mat("bay_rail", (0.9, 0.5, 0.1))
WHITE = mat("pod_white", (0.75, 0.76, 0.8), rough=0.4)
NAVY = mat("pad_navy", (0.05, 0.08, 0.18), rough=0.9)
PILLOW = mat("pillow", (0.6, 0.62, 0.68), rough=0.95)
STRAP = mat("strap", (0.85, 0.35, 0.05), rough=0.8)
DARK = mat("dark", (0.02, 0.02, 0.03), rough=0.5)
METAL = mat("metal", (0.5, 0.52, 0.56), rough=0.3, metal=0.8)
RED_EM = mat("red_em", (0.3, 0.0, 0.0), em=(1.0, 0.05, 0.02), es=12)
RED_SCREEN = mat("red_screen", (0.05, 0.0, 0.0), em=(1.0, 0.12, 0.04), es=3)
AMBER_EM = mat("amber_em", (0.3, 0.15, 0.0), em=(1.0, 0.45, 0.05), es=6)
GREEN_EM = mat("green_em", (0.0, 0.2, 0.0), em=(0.1, 1.0, 0.2), es=6)
LIGHT_RED = mat("light_red", (0.3, 0.02, 0.02), em=(1.0, 0.06, 0.03), es=5)

GLASS = mat("frost_glass", (0.7, 0.85, 1.0), rough=0.3, alpha=0.22)
GLASS.surface_render_method = "BLENDED"


def text(name, c, body, loc, face, size, m, align="CENTER"):
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old)
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.align_x = align
    cu.align_y = "CENTER"
    o = bpy.data.objects.new(name, cu)
    c.objects.link(o)
    o.location = loc
    o["face"] = face
    cu.materials.append(m)
    return o


def empty(name, c, loc, rot=(0, 0, 0)):
    old = bpy.data.objects.get(name)
    if old:
        bpy.data.objects.remove(old)
    e = bpy.data.objects.new(name, None)
    c.objects.link(e)
    e.location = loc
    e.rotation_euler = rot
    return e


def child(o, parent):
    o.parent = parent
    o.matrix_parent_inverse.identity()
    return o


def boolean(o, cutter):
    cutter.hide_render = True
    cutter.hide_viewport = True
    b = o.modifiers.new("cut", "BOOLEAN")
    b.operation = "DIFFERENCE"
    b.object = cutter
    b.solver = "EXACT"


# ---------- +y: the sleep pod ----------
pod = box("pod_shell", P, (0, 3.4, 0), (3.0, 1.2, 5.6), m=WHITE, bevel=0.35)
pod.modifiers["bev"].segments = 6
boolean(pod, box("pod_cut", P, (0, 2.9, -0.25), (2.3, 1.2, 4.6), bevel=0))
box("pod_bed", P, (0, 3.5, -0.25), (2.35, 0.1, 4.65), m=NAVY, bevel=0.04)
for i, z in enumerate((-2.0, -1.0, 0.0, 1.0)):
    box(f"pod_quilt{i}", P, (0, 3.43, z), (2.2, 0.05, 0.07), m=DARK, bevel=0.02)
box("pod_pillow", P, (0, 3.32, 1.5), (1.6, 0.28, 0.7), m=PILLOW, bevel=0.15)
for i, z in enumerate((-1.5, 0.3)):
    box(f"pod_strap{i}", P, (0, 3.38, z), (2.3, 0.08, 0.2), m=STRAP, bevel=0.02)
box("pod_display_bezel", P, (0, 2.8, 2.42), (1.3, 0.06, 0.46), m=DARK, bevel=0.03)
box("pod_display", P, (0, 2.77, 2.42), (1.15, 0.02, 0.34), m=RED_SCREEN, bevel=0)
text("pod_display_text", P, "ABORT", (0, 2.75, 2.42), "+y", 0.22, RED_EM)
# lid: frosted glass slid open sideways along its rails
hinge = empty("pod_hinge", P, (-3.65, 2.62, -0.25))
child(box("pod_lid", P, (1.15, 0, 0), (2.3, 0.06, 4.6), m=GLASS, bevel=0.03), hinge)
for nm, loc, size in (("t", (1.15, 0, 2.3), (2.4, 0.12, 0.12)), ("b", (1.15, 0, -2.3), (2.4, 0.12, 0.12)),
                      ("l", (0.0, 0, 0), (0.12, 0.12, 4.7)), ("r", (2.3, 0, 0), (0.12, 0.12, 4.7))):
    child(box(f"pod_lid_frame_{nm}", P, loc, size, m=WHITE, bevel=0.03), hinge)
for z in (-2.45, 2.4):
    box(f"pod_lid_rail{z}", P, (-2.55, 2.7, z), (2.3, 0.1, 0.1), m=METAL, bevel=0.02)

# ---------- -x: alarm console (screen left = +y) and porthole ----------
con = box("console_body", P, (-3.55, 1.1, 0.4), (0.9, 3.2, 3.0), m=TRIM, bevel=0.12)
box("console_bezel", P, (-3.08, 1.1, 0.75), (0.06, 2.8, 1.75), m=DARK, bevel=0.03)
box("console_screen", P, (-3.05, 1.1, 0.75), (0.02, 2.6, 1.55), m=RED_SCREEN, bevel=0)
for i, (t, s) in enumerate((("FAULT 0x3E", 0.26), ("ACS  OFFLINE", 0.2), ("Kp = NaN", 0.2))):
    text(f"console_text{i}", P, t, (-3.03, 1.1, 1.2 - 0.38 * i), "-x", s, RED_EM)
for i in range(5):
    cyl(f"console_btn{i}", P, (-3.08, 2.1 - 0.5 * i, -0.45), 0.11, 0.12, (0, pi / 2, 0),
        m=[RED_EM, AMBER_EM, AMBER_EM, GREEN_EM, RED_EM][i])
box("console_keys", P, (-3.08, 1.1, -0.85), (0.1, 2.2, 0.3), m=DARK, bevel=0.03)
cyl("console_beacon_base", P, (-3.6, 1.1, 2.05), 0.25, 0.25, m=TRIM)
beacon = cyl("console_beacon", P, (-3.6, 1.1, 2.3), 0.2, 0.35, m=RED_EM, r2=0.12)

STARS = bpy.data.materials.get("starfield") or bpy.data.materials.new("starfield")
STARS.use_nodes = True
nt = STARS.node_tree
nt.nodes.clear()
out = nt.nodes.new("ShaderNodeOutputMaterial")
em = nt.nodes.new("ShaderNodeEmission")
noise = nt.nodes.new("ShaderNodeTexVoronoi")
noise.inputs["Scale"].default_value = 60
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = 0.0
ramp.color_ramp.elements[0].color = (1, 1, 1, 1)
ramp.color_ramp.elements[1].position = 0.06
ramp.color_ramp.elements[1].color = (0.004, 0.006, 0.02, 1)
nt.links.new(noise.outputs["Distance"], ramp.inputs["Fac"])
nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
em.inputs["Strength"].default_value = 3
nt.links.new(em.outputs["Emission"], out.inputs["Surface"])

torus("porthole_ring", P, (-3.75, -2.2, 1.7), 1.05, 0.2, (0, pi / 2, 0), m=WHITE)
cyl("porthole_well", P, (-3.85, -2.2, 1.7), 1.08, 0.3, (0, pi / 2, 0), m=TRIM)
cyl("porthole_glass", P, (-3.69, -2.2, 1.7), 1.0, 0.02, (0, pi / 2, 0), m=STARS, seg=48)
for k in range(8):
    a = k * pi / 4
    cyl(f"porthole_bolt{k}", P, (-3.6, -2.2 + 1.05 * math.cos(a), 1.7 + 1.05 * math.sin(a)), 0.06, 0.12, (0, pi / 2, 0), m=METAL)

# ---------- +x: crew locker (screen right = +y), badge reader ----------
LOCKER = mat("locker", (0.45, 0.48, 0.55), rough=0.5, metal=0.3)
box("locker_back", P, (3.9, 0, 0), (0.1, 2.9, 6.6), m=LOCKER, bevel=0.03)
for s in (-1, 1):
    box(f"locker_side{s}", P, (3.45, s * 1.4, 0), (1.0, 0.1, 6.6), m=LOCKER, bevel=0.03)
    box(f"locker_cap{s}", P, (3.45, 0, s * 3.25), (1.0, 2.9, 0.1), m=LOCKER, bevel=0.03)
box("locker_shelf", P, (3.45, 0, 2.0), (0.9, 2.7, 0.08), m=LOCKER, bevel=0.02)
# no mugs in zero g: bagged food and drink pouches, strapped to the shelf
FOIL = mat("foil", (0.7, 0.72, 0.75), rough=0.3, metal=0.7)
FOOD = [mat(f"food{i}", c, rough=0.7) for i, c in enumerate([(0.75, 0.55, 0.25), (0.35, 0.5, 0.25), (0.7, 0.3, 0.15)])]
for i, y in enumerate((0.95, 0.55)):
    box(f"locker_pouch{i}", P, (3.5, y, 2.5), (0.12, 0.32, 0.7), m=FOIL, bevel=0.05)
    box(f"locker_pouch{i}_label", P, (3.43, y, 2.45), (0.02, 0.24, 0.3), m=RAIL, bevel=0)
    cyl(f"locker_straw{i}", P, (3.45, y + 0.08, 2.95), 0.03, 0.3, m=WHITE)
for i, (y, z) in enumerate(((0.05, 2.35), (-0.5, 2.35), (-0.25, 2.75))):
    box(f"locker_food{i}", P, (3.55, y, z), (0.22, 0.5, 0.38), m=FOOD[i], bevel=0.1)
box("locker_food_strap", P, (3.4, 0.2, 2.45), (0.04, 2.6, 0.08), m=mat("strap", (0.05, 0.05, 0.06), rough=0.9), bevel=0)
box("locker_suit", P, (3.6, -0.3, -0.4), (0.25, 1.7, 3.8), m=mat("suit", (0.65, 0.25, 0.05), rough=0.9), bevel=0.2)
cyl("locker_hook", P, (3.6, -0.3, 1.7), 0.05, 0.5, m=METAL)
door_h = empty("locker_hinge", P, (2.95, -1.45, 0))
door = child(box("locker_door", P, (0, 1.45, 0), (0.1, 2.9, 6.6), m=LOCKER, bevel=0.04), door_h)
for i in range(6):
    child(box(f"locker_vent{i}", P, (-0.06, 1.45, 2.4 - 0.22 * i), (0.04, 1.6, 0.08), m=DARK, bevel=0), door_h)
child(box("locker_handle", P, (-0.15, 2.55, 0), (0.12, 0.12, 1.2), m=RAIL, bevel=0.03), door_h)
child(box("locker_plate", P, (-0.06, 1.45, -2.2), (0.03, 1.2, 0.4), m=WHITE, bevel=0.01), door_h)
child(box("locker_note", P, (0.07, 1.6, 1.2), (0.01, 0.9, 1.1), (0.05, 0, 0), m=mat("paper", (0.85, 0.82, 0.7), rough=1)), door_h)
box("reader_body", P, (3.75, 2.2, 0.95), (0.35, 0.6, 0.9), m=DARK, bevel=0.06)
box("reader_slot", P, (3.56, 2.2, 0.75), (0.04, 0.4, 0.06), m=METAL, bevel=0)
box("reader_led", P, (3.56, 2.2, 1.2), (0.04, 0.3, 0.12), m=RED_EM, bevel=0)

# ---------- -y: hatch (screen right = +x) and keypad ----------
gate = kit("gate-door", P, (0, -4.3, -2.3), tag="hatch_gate")
for o in [gate] + list(gate.children):
    o.animation_data_clear()  # the kit animates the door; pose it ourselves
HATCH_DOOR = bpy.data.objects["hatch_gate_door"]
HATCH_DOOR.location.z = 0.25  # closed
box("hatch_sign", P, (0, -3.97, 3.2), (3.4, 0.05, 0.45), m=RED_SCREEN, bevel=0)
text("hatch_sign_text", P, "EMERGENCY POWER MODE", (0, -3.94, 3.2), "-y", 0.24, RED_EM)
box("keypad_body", P, (3.05, -3.75, 1.3), (1.0, 0.3, 1.4), m=DARK, bevel=0.06)
box("keypad_screen", P, (3.05, -3.59, 1.75), (0.7, 0.02, 0.25), m=RED_SCREEN, bevel=0)
for r in range(4):
    for cc in range(3):
        box(f"keypad_key{r}{cc}", P, (2.8 + 0.25 * cc, -3.58, 1.4 - 0.22 * r), (0.18, 0.05, 0.15), m=METAL, bevel=0.02)

# ---------- +z ceiling: red light panels, air vent ----------
for s in (-1, 1):
    box(f"ceil_light_frame{s}", P, (s * 2.4, 0, 4.15), (1.1, 5.8, 0.15), m=TRIM, bevel=0.04)
    box(f"ceil_light{s}", P, (s * 2.4, 0, 4.07), (0.85, 5.5, 0.05), m=LIGHT_RED, bevel=0)
box("vent_frame", P, (0, 0, 4.12), (2.2, 2.6, 0.2), m=TRIM, bevel=0.06)
box("vent_hole", P, (0, 0, 4.06), (1.9, 2.3, 0.1), m=DARK, bevel=0)
for i in range(7):
    box(f"vent_slat{i}", P, (-0.75 + 0.25 * i, 0, 4.0), (0.06, 2.3, 0.12), (0, 0.5, 0), m=METAL, bevel=0)

# ---------- -z floor: stowage net with bags, a loose sock ----------
import random
random.seed(4)
BAGS = [mat(f"bag{i}", c, rough=0.95) for i, c in enumerate([(0.55, 0.5, 0.35), (0.15, 0.25, 0.5), (0.35, 0.42, 0.3), (0.65, 0.65, 0.68)])]
for i, (x, y, sx, sy, sz) in enumerate([(-2.6, -2.2, 1.6, 1.3, 0.9), (-2.4, -0.6, 1.2, 1.5, 1.1), (-2.8, 1.0, 1.5, 1.2, 0.8),
                                         (-1.3, -1.5, 1.1, 1.0, 0.7), (-2.5, 2.5, 1.2, 1.1, 0.9), (-1.2, 0.5, 1.0, 1.2, 0.6)]):
    b = box(f"bag{i}", P, (x, y, -4.2 + sz / 2), (sx, sy, sz), (0, 0, random.uniform(-0.3, 0.3)), m=BAGS[i % 4], bevel=0.3)
    b.modifiers["bev"].segments = 4
bpy.ops.mesh.primitive_grid_add(x_subdivisions=10, y_subdivisions=22, size=1)
net = bpy.context.active_object
for cc in net.users_collection:
    cc.objects.unlink(net)
P.objects.link(net)
old = bpy.data.objects.get("stow_net")
if old:
    bpy.data.objects.remove(old)
net.name = "stow_net"
net.scale = (2.9, 7.0, 1)
net.location = (-2.15, 0, -3.15)
for v in net.data.vertices:
    gx, gy = v.co.x * 2.9 - 2.15, v.co.y * 7.0
    edge = min(abs(v.co.x) * 2, abs(v.co.y) * 2)
    v.co.z = -0.9 * (1 - (2 * max(abs(v.co.x), abs(v.co.y))) ** 4) * 0 - 0.0
    v.co.z = -0.5 * (2 * abs(v.co.x)) ** 3 - 0.5 * (2 * abs(v.co.y)) ** 6
w = net.modifiers.new("wire", "WIREFRAME")
w.thickness = 0.035
net.data.materials.append(mat("net", (0.25, 0.27, 0.33), rough=0.8))
for sx in (-1, 1):
    for sy in (-1, 1):
        cyl(f"net_hook{sx}{sy}", P, (-2.15 + sx * 1.4, sy * 3.45, -4.1), 0.12, 0.25, m=RAIL)
SOCK = mat("sock", (0.7, 0.7, 0.7), rough=1)
SOCKSTRIPE = mat("sock_stripe", (0.6, 0.05, 0.05), rough=1)
sock = empty("sock", P, (-0.75, 0.8, -2.2), (0.6, 0.3, 0.8))
sock.scale = (1.5, 1.5, 1.5)
child(cyl("sock_leg", P, (0, 0, 0.18), 0.11, 0.42, m=SOCK), sock)
child(cyl("sock_band", P, (0, 0, 0.37), 0.115, 0.08, m=SOCKSTRIPE), sock)
child(cyl("sock_foot", P, (0.14, 0, -0.08), 0.1, 0.36, (0, 1.3, 0), m=SOCK), sock)

# ---------- lights ----------
def light(name, kind, loc, energy, color, rot=(0, 0, 0), size=None):
    d = bpy.data.lights.get(name) or bpy.data.lights.new(name, kind)
    d.energy = energy
    d.color = color
    if size and kind == "AREA":
        d.shape = "RECTANGLE"
        d.size, d.size_y = size
    o = bpy.data.objects.new(name, d)
    L.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return o


for s in (-1, 1):
    light(f"emerg{s}", "AREA", (s * 2.4, 0, 3.95), 450, (1.0, 0.1, 0.05), size=(0.85, 5.5))
light("fill", "POINT", (0, 0, 0), 180, (0.6, 0.7, 1.0))
light("pod_glow", "AREA", (0, 3.0, 1.9), 60, (0.7, 0.85, 1.0), size=(2.2, 0.6))
light("console_glow", "AREA", (-2.9, 1.1, 0.75), 80, (1.0, 0.15, 0.05), (0, -pi / 2, 0), size=(1.6, 2.6))
light("porthole_glow", "AREA", (-3.6, -2.2, 1.7), 60, (0.6, 0.75, 1.0), (0, -pi / 2, 0), size=(1.6, 1.6))

w = bpy.context.scene.world
w.node_tree.nodes["Background"].inputs[0].default_value = (0.01, 0.01, 0.015, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 1

mirror_y(P)
mirror_y(L)
for o in P.objects:
    if o.type == "FONT":
        o.rotation_euler = face_rot(o["face"])
