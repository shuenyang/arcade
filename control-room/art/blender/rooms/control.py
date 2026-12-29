# Room 5: Control room (fore of the node, +X). Design and analysis. Blue screen glow.

ROOM = "control"
HATCHES = {"+x": "open", "-x": "open"}

DESK = mat("k_desk", (0.22, 0.25, 0.32), rough=0.5, metal=0.2)
STRAP = mat("k_strap", (0.05, 0.05, 0.06), rough=0.9)
BOARD = mat("k_board_frame", (0.6, 0.62, 0.66), rough=0.3, metal=0.6)


def build():
    world((0.01, 0.015, 0.03))
    shell(HATCHES)
    sign("+x", "BRIDGE")
    sign("-x", "CENTRAL NODE")

    # +y: design workstation: a big plotting display, a step-response screen, a desk
    F = "+y"
    fbox("design_desk", F, 0, -1.0, 7.0, 0.22, 1.4, m=DESK, d0=0.4, bevel=0.03)
    fbox("design_post", F, -0.9, 0.2, 0.3, 2.2, 0.25, m=METAL, d0=0.45, bevel=0.03)
    fscreen("design_main", F, -0.9, 1.35, 3.9, 2.44, "bode", d0=0.7, depth=0.12, strength=1.8)
    fbox("design_post2", F, 2.25, 0.2, 0.2, 1.6, 0.2, m=METAL, d0=0.45, bevel=0.03)
    fscreen("design_side", F, 2.25, 0.95, 1.9, 1.19, "step", d0=0.65, depth=0.1, strength=1.8)
    fbox("design_keyboard", F, -0.6, -0.8, 2.8, 0.12, 0.85, m=DARK, d0=0.75, bevel=0.03, tilt=0.15)
    fbox("design_pad", F, 1.4, -0.8, 0.8, 0.1, 0.7, m=DARK, d0=0.75, bevel=0.03, tilt=0.15)
    for k, x in enumerate((-1.6, 0.4)):
        fbox(f"design_strap{k}", F, x, -0.77, 0.22, 0.16, 0.9, m=STRAP, d0=0.74, bevel=0.01)
    fplane("design_sticky", F, 1.25, 2.4, 0.55, 0.55, image_mat("img_sticky_a", "sticky_a", emissive=False), d0=0.84)

    # -y: telemetry wall: four screens
    F = "-y"
    fbox("tele_frame", F, 0, 0.55, 7.0, 4.4, 0.3, m=DARK, d0=0.4, bevel=0.05)
    for k, (x, y, png) in enumerate(((-1.7, 1.6, "telemetry_att"), (1.7, 1.6, "telemetry_pwr"), (-1.7, -0.5, "gyro"), (1.7, -0.5, "scope"))):
        fscreen(f"tele{k}", F, x, y, 3.1, 1.94, png, d0=0.7, depth=0.06, strength=1.9, bezel=0.06)
    ftext("tele_label", F, 0, 2.95, "SHIP STATUS", 0.26, mat("k_label_blue", (0.1, 0.2, 0.4), em=(0.4, 0.65, 1.0), es=3), d0=0.72)

    # +z: light strips across the ceiling; the antenna access panel (left) and a porthole onto the dish (right)
    F = "+z"
    fbox("ant_panel", F, -1.9, 0.2, 2.4, 2.4, 0.12, m=GREY, d0=0.0, bevel=0.05)
    for sx in (-1, 1):
        for sy in (-1, 1):
            fcyl(f"ant_screw{sx}{sy}", F, -1.9 + sx * 1.0, 0.2 + sy * 1.0, 0.07, 0.06, m=METAL, d0=0.12)
    fbox("ant_label", F, -1.9, 0.75, 1.8, 0.4, 0.02, m=mat("k_sign", (0.8, 0.8, 0.82), rough=0.4), d0=0.12, bevel=0)
    ftext("ant_label_text", F, -1.9, 0.75, "HGA MOUNT ACCESS", 0.17, DARK, d0=0.15)
    fbox("ant_handle", F, -1.9, -0.4, 1.0, 0.18, 0.18, m=RAIL, d0=0.12, bevel=0.04)
    porthole("porthole", F, 2.1, 0.2, 1.0, view="stars_dish", d0=0.0)

    # -z: the whiteboard fixed to the floor panel, in your handwriting
    F = "-z"
    fbox("wb_frame", F, 0, 0.3, 5.9, 3.85, 0.12, m=BOARD, d0=0.0, bevel=0.04)
    fplane("wb", F, 0, 0.3, 5.6, 3.5, image_mat("img_whiteboard", "whiteboard", emissive=False), d0=0.13)
    fbox("wb_tray", F, 0, -1.75, 4.0, 0.22, 0.25, m=BOARD, d0=0.12, bevel=0.03)
    for k, (x, m) in enumerate(((-0.9, mat("k_marker_r", (0.7, 0.08, 0.06))), (-0.4, mat("k_marker_b", (0.08, 0.15, 0.6))), (0.1, DARK))):
        fcyl(f"wb_marker{k}", F, x, -1.75, 0.07, 0.4, m=m, d0=0.35, axis="x")
    fbox("wb_eraser", F, 1.2, -1.75, 0.6, 0.2, 0.18, m=mat("k_eraser", (0.15, 0.15, 0.18), rough=0.9), d0=0.35, bevel=0.03)

    ceiling_lights((0.65, 0.78, 1.0), 1.2, 260, across=True, fill=(0.45, 0.6, 1.0), fill_energy=140)
    light("screen_glow_y", "AREA", at("+y", 0, 1.2, 1.3), 140, (0.45, 0.65, 1.0), size=(5, 3), aim=tuple(-c for c in frame("+y")[0]))
    light("screen_glow_-y", "AREA", at("-y", 0, 0.6, 1.3), 140, (0.45, 0.65, 1.0), size=(6, 4), aim=tuple(-c for c in frame("-y")[0]))


HOTSPOTS = {
    "hatch-bridge": ("+x", ["gate+x"]),
    "hatch-node": ("-x", ["gate-x"]),
    "design-pc": ("+y", ["design_main_bezel", "design_side_bezel", "design_keyboard"]),
    "telemetry": ("-y", ["tele_frame"]),
    "antenna-panel": ("+z", ["ant_panel"]),
    "porthole": ("+z", ["porthole_ring"]),
    "whiteboard": ("-z", ["wb_frame"]),
}
