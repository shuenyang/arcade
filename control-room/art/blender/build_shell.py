import os
# Sleep bay shell: a near-cube 8 x 8 x 8.5 (kit units), centred on the origin.
# Bottom wall row stands on the floor (-z), top row hangs from the ceiling (+z).
exec(open(os.path.join(ART, "bayhelp.py")).read())

H = 4.25
root = bpy.data.collections["sleep_bay"]
for o in list(root.objects):
    bpy.data.objects.remove(o)
S = coll("shell")
clear(S)

TRIM = mat("bay_trim", (0.16, 0.2, 0.33))
RAIL = mat("bay_rail", (0.9, 0.5, 0.1))
BACK = mat("bay_back", (0.08, 0.09, 0.14))

# floor and ceiling
for i, x in enumerate((-2, 2)):
    for j, y in enumerate((-2, 2)):
        kit("template-floor-detail" if (i + j) % 2 else "template-floor", S, (x, y, -H), tag=f"floor{i}{j}")
        kit("template-floor", S, (x, y, H), (pi, 0, 0), tag=f"ceil{i}{j}")


def wallpos(side, u):
    return {"-y": ((u, -5), 0), "+y": ((-u, 5), pi), "-x": ((-5, -u), -pi / 2), "+x": ((5, u), pi / 2)}[side]


for side in ["-y", "+y", "-x", "+x"]:
    for k, u in enumerate((-2, 2)):
        (x, y), rz = wallpos(side, u)
        kit("template-wall", S, (x, y, -H), (0, 0, rz), tag=f"wall{side}_bot{k}")
        kit("template-wall", S, (x, y, H), (0, pi, rz), tag=f"wall{side}_top{k}")

# backing boxes just outside the walls close the slivers between kit pieces
for side, (ax, s) in {"-y": ("y", -1), "+y": ("y", 1), "-x": ("x", -1), "+x": ("x", 1)}.items():
    if side == "-y":
        continue  # the hatch wall gets its own backing with a hole
    loc = (0, s * 4.7, 0) if ax == "y" else (s * 4.7, 0, 0)
    size = (9, 0.2, 9) if ax == "y" else (0.2, 9, 9)
    box(f"back{side}", S, loc, size, m=BACK, bevel=0)

# corner chamfers
for sx in (-1, 1):
    for sy in (-1, 1):
        box(f"corner_{sx}{sy}", S, (sx * 3.88, sy * 3.88, 0), (0.75, 0.4, 8.6), (0, 0, math.atan2(sy, sx) + pi / 2), m=TRIM)

# handrail band around the seam between the rows (split on the hatch wall)
GATE_HALF = 2.15
for side, (ax, s) in {"-y": ("y", -1), "+y": ("y", 1), "-x": ("x", -1), "+x": ("x", 1)}.items():
    spans = [(-3.7, 3.7)] if side != "-y" else [(-3.7, -GATE_HALF), (GATE_HALF, 3.7)]
    for i, (a, b) in enumerate(spans):
        mid, L = (a + b) / 2, b - a
        if ax == "y":
            box(f"band{side}{i}", S, (mid, s * 3.8, 0), (L, 0.4, 1.15), m=TRIM)
            cyl(f"rail{side}{i}", S, (mid, s * 3.45, 0), 0.07, L - 0.6, (0, pi / 2, 0), m=RAIL)
        else:
            box(f"band{side}{i}", S, (s * 3.8, mid, 0), (0.4, L, 1.15), m=TRIM)
            cyl(f"rail{side}{i}", S, (s * 3.45, mid, 0), 0.07, L - 0.6, (pi / 2, 0, 0), m=RAIL)

# hatch wall: narrowed kit walls either side of the gate, trim panels above and below
for n in ["wall-y_bot0", "wall-y_bot1", "wall-y_top0", "wall-y_top1"]:
    o = bpy.data.objects[n]
    sgn = -1 if n.endswith("0") else 1
    o.scale = (0.47, 1, 1)
    o.location.x = sgn * (4 - 0.94)
for z, h in ((3.29, 1.95), (-3.27, 1.98)):
    box(f"hatch_trim{'+' if z > 0 else '-'}", S, (0, -4.35, z), (4.3, 0.7, h), m=TRIM)
for x in (-3.0, 3.0):
    box(f"back-y{'+' if x > 0 else '-'}", S, (x, -4.7, 0), (3, 0.2, 9), m=BACK, bevel=0)

mirror_y(S)

# camera
cam = bpy.data.objects["Camera"]
cam.data.lens_unit = "FOV"
cam.data.angle = math.radians(108)
cam.data.clip_start = 0.05
sc = bpy.context.scene
sc.render.resolution_x = sc.render.resolution_y = 1400
sc.render.resolution_percentage = 100
sc.render.engine = "BLENDER_EEVEE"
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Punchy"
