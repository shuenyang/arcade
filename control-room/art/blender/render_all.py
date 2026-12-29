import os
# Render the sleep bay faces and state variants at full size, and measure hotspots.
exec(open(os.path.join(ART, "bayhelp.py")).read())
OUT = os.path.join(SCRATCH, "final")
os.makedirs(OUT, exist_ok=True)
sc = bpy.context.scene
sc.render.resolution_percentage = 100
sc.eevee.taa_render_samples = 128
P = bpy.data.collections["props"]
V = coll("variants")
clear(V)


def state(locker_open, hatch_open):
    bpy.data.objects["locker_hinge"].rotation_euler.z = -math.radians(100) if locker_open else 0
    bpy.data.objects["reader_led"].data.materials[0] = bpy.data.materials["green_em" if locker_open else "red_em"]
    bpy.data.objects["hatch_gate_door"].hide_render = hatch_open
    for o in V.objects:
        o.hide_render = not hatch_open


# passage beyond the hatch (game -y, Blender +y), only seen when it is open
TRIM = bpy.data.materials["bay_trim"]
GLOW = mat("passage_glow", (0.2, 0.2, 0.25), em=(0.75, 0.85, 1.0), es=1.5)
for nm, loc, size in (("l", (-1.5, 7, -0.3), (0.2, 4, 4.4)), ("r", (1.5, 7, -0.3), (0.2, 4, 4.4)),
                      ("t", (0, 7, 1.9), (3.2, 4, 0.2)), ("b", (0, 7, -2.5), (3.2, 4, 0.2))):
    box(f"passage_{nm}", V, loc, size, m=TRIM, bevel=0)
box("passage_end", V, (0, 9, -0.3), (3.2, 0.2, 4.4), m=GLOW, bevel=0)
for i in range(3):
    box(f"passage_rib{i}", V, (0, 5.6 + 1.1 * i, -0.3), (3.0, 0.15, 4.2), m=TRIM, bevel=0)
    bpy.data.objects[f"passage_rib{i}"].modifiers.clear()
cut = box("passage_rib_hole", V, (0, 7, -0.3), (2.4, 5, 3.6), bevel=0)
cut.hide_viewport = True
for i in range(3):
    b = bpy.data.objects[f"passage_rib{i}"].modifiers.new("hole", "BOOLEAN")
    b.object = cut
    b.solver = "EXACT"
d = bpy.data.lights.get("passage_light") or bpy.data.lights.new("passage_light", "POINT")
d.energy = 120
d.color = (0.75, 0.85, 1.0)
lo = bpy.data.objects.new("passage_light", d)
V.objects.link(lo)
lo.location = (0, 7.5, 0.5)


def shot(face, name, locker_open=False, hatch_open=False):
    state(locker_open, hatch_open)
    for o in V.objects:
        if o.name == "passage_rib_hole":
            o.hide_render = True
    render(face, os.path.join(OUT, name + ".png"))


shot("+y", "sleep_+y")
shot("-x", "sleep_-x")
shot("+x", "sleep_+x")
shot("+x", "sleep_+x_open", locker_open=True)
shot("-y", "sleep_-y")
shot("-y", "sleep_-y_open", hatch_open=True)
shot("+z", "sleep_+z")
shot("-z", "sleep_-z")
state(False, False)

rects = {
    "pod": rect_of(["pod_shell"], "+y"),
    "console": rect_of(["console_body", "console_beacon"], "-x"),
    "porthole": rect_of(["porthole_ring"], "-x"),
    "locker": rect_of(["locker_back", "locker_side-1", "locker_side1", "locker_cap-1", "locker_cap1"], "+x"),
    "reader": rect_of(["reader_body"], "+x"),
    "hatch": rect_of(["hatch_gate"], "-y"),
    "keypad": rect_of(["keypad_body"], "-y"),
    "vent": rect_of(["vent_frame"], "+z"),
    "sock": rect_of(["sock"], "-z"),
    "net": rect_of(["stow_net"], "-z"),
}
