# Room 4: Dynamics lab (node, +Z). System identification on the spare reaction wheel.
# The module runs along Z: hatch to the node in the floor (-z), test rig at the far end (+z).
# Clean, white, instrument racks; full power after the detumble.

ROOM = "lab"
HATCHES = {"-z": "open"}

LAB_WHITE = mat("k_lab_white", (0.82, 0.83, 0.86), rough=0.35)
STRAP = mat("k_strap", (0.05, 0.05, 0.06), rough=0.9)
CABLE_O = mat("k_cable_o", (0.85, 0.4, 0.08), rough=0.5)
CABLE_B = mat("k_cable_b", (0.08, 0.25, 0.7), rough=0.5)
CABLE_K = mat("k_cable_k", (0.04, 0.04, 0.05), rough=0.5)


def knobs(prefix, F, x0, y0, cols, rows, step=0.32, d0=0.0, r=0.1):
    for i in range(cols):
        for j in range(rows):
            fcyl(f"{prefix}{i}{j}", F, x0 + i * step, y0 - j * step, r, 0.12, m=METAL, d0=d0)


def build():
    world((0.02, 0.022, 0.03))
    shell(HATCHES)
    sign("-z", "CENTRAL NODE")

    # +z, far end: the spare reaction wheel clamped in its test rig, facing you
    F = "+z"
    fbox("rig_base", F, 0, 0, 5.0, 3.8, 0.25, m=LAB_WHITE, bevel=0.08)
    for sx in (-1, 1):
        for sy in (-1, 1):
            fbox(f"rig_post{sx}{sy}", F, sx * 1.95, sy * 1.45, 0.3, 0.3, 1.3, m=METAL, d0=0.25, bevel=0.04)
        fbox(f"rig_bar{sx}", F, sx * 1.95, 0, 0.3, 3.2, 0.25, m=METAL, d0=1.3, bevel=0.04)
    fbox("rig_clamp", F, 0, 0, 4.2, 0.35, 0.25, m=METAL, d0=1.3, bevel=0.04)
    fcyl("rig_motor", F, 0, 0, 0.65, 0.8, m=GREY, d0=0.25)
    fcyl("rig_wheel", F, 0, 0, 1.25, 0.3, m=mat("k_wheel", (0.12, 0.13, 0.16), rough=0.55, metal=0.4), d0=1.05)
    ftorus("rig_rim", F, 0, 0, 1.25, 0.13, m=RAIL, d0=1.07)
    fcyl("rig_hub", F, 0, 0, 0.32, 0.55, m=mat("k_hub", (0.5, 0.52, 0.56), rough=0.6, metal=0.5), d0=1.05)
    fbox("rig_spoke0", F, 0, 0, 2.3, 0.14, 0.06, m=GREY, d0=1.36, bevel=0.02)
    fbox("rig_spoke1", F, 0, 0, 0.14, 2.3, 0.06, m=GREY, d0=1.36, bevel=0.02)
    fbox("rig_mark", F, 0.0, 0.95, 0.12, 0.3, 0.05, m=mat("k_mark", (0.9, 0.9, 0.9), rough=0.5), d0=1.36, bevel=0)
    fbox("rig_breakout", F, 1.6, -2.45, 1.7, 0.9, 0.5, m=GREY, d0=0.0, bevel=0.05)
    for k, m in enumerate((LED_GREEN, LED_GREEN, LED_AMBER, LED_GREEN)):
        fcyl(f"rig_led{k}", F, 1.05 + 0.32 * k, -2.3, 0.07, 0.06, m=m, d0=0.5)
    fcyl("rig_cable0", F, 1.05, -1.6, 0.06, 1.5, m=CABLE_O, d0=0.3, axis="y")
    fcyl("rig_cable1", F, 1.3, -1.5, 0.06, 1.7, m=CABLE_B, d0=0.35, axis="y")
    ftext("rig_label", F, -1.2, -1.6, "RW SPARE  SN 004", 0.18, DARK, d0=0.26)

    # +x: oscilloscope (left) and signal generator (right) strapped to a shelf
    F = "+x"
    fbox("bench_shelf", F, 0, -0.75, 7.0, 0.22, 1.2, m=LAB_WHITE, d0=0.4, bevel=0.03)
    fbox("scope_body", F, -1.35, 0.45, 3.0, 2.0, 0.95, m=GREY, d0=0.45, bevel=0.06)
    fscreen("scope_screen", F, -1.75, 0.55, 1.85, 1.16, "scope", d0=1.4, depth=0.04, strength=2.0, bezel=0.08)
    knobs("scope_knob", F, -0.55, 1.0, 2, 4, d0=1.4)
    fbox("siggen_body", F, 1.9, 0.2, 1.9, 1.4, 0.8, m=GREY, d0=0.45, bevel=0.06)
    fscreen("siggen_screen", F, 1.7, 0.35, 1.2, 0.75, "siggen", d0=1.25, depth=0.04, strength=2.0, bezel=0.06)
    knobs("siggen_knob", F, 2.55, 0.6, 1, 3, d0=1.25)
    for k, (m, y) in enumerate(((CABLE_O, -0.35), (CABLE_B, -0.5))):
        fcyl(f"bnc{k}", F, 0.25, y, 0.05, 1.4, m=m, d0=1.0, axis="x")
    for k, x in enumerate((-2.4, -0.3, 1.9)):
        fbox(f"bench_strap{k}", F, x, -0.75, 0.25, 0.3, 1.25, m=STRAP, d0=0.38, bevel=0.01)

    # -x: modelling workstation, two monitors and a keyboard strapped down
    F = "-x"
    fbox("ws_desk", F, 0, -0.75, 6.4, 0.22, 1.3, m=LAB_WHITE, d0=0.4, bevel=0.03)
    for k, (x, png) in enumerate(((-1.4, "model"), (1.4, "step"))):
        fbox(f"ws_arm{k}", F, x, 0.1, 0.2, 1.4, 0.2, m=METAL, d0=0.45, bevel=0.02)
        fscreen(f"ws_mon{k}", F, x, 1.2, 2.5, 1.56, png, d0=0.65, depth=0.12, strength=1.8)
    fbox("ws_keyboard", F, 0, -0.55, 2.6, 0.12, 0.8, m=DARK, d0=0.7, bevel=0.03, tilt=0.15)
    for k, x in enumerate((-1.0, 1.0)):
        fbox(f"ws_strap{k}", F, x, -0.52, 0.22, 0.16, 0.85, m=STRAP, d0=0.69, bevel=0.01)
    fplane("ws_sticky", F, 2.75, 1.85, 0.5, 0.5, image_mat("img_sticky_b", "sticky_b", emissive=False), d0=0.78)

    # +y: instrument racks: power supplies and a data logger
    F = "+y"
    for k, x in enumerate((-1.75, 1.75)):
        fbox(f"rack{k}", F, x, 0, 3.0, 6.8, 0.9, m=DARK, d0=0.4, bevel=0.05)
    for j, (png, y) in enumerate((("psu_a", 2.2), ("psu_b", 1.0), ("psu_c", -1.4))):
        fbox(f"psu{j}", F, -1.75, y, 2.7, 1.0, 0.1, m=GREY, d0=1.3, bevel=0.03)
        fscreen(f"psu{j}_screen", F, -2.3, y, 0.9, 0.45, png, d0=1.4, depth=0.03, strength=2.2, bezel=0.04)
        knobs(f"psu{j}_knob", F, -1.3, y + 0.15, 3, 1, step=0.38, d0=1.4)
    fbox("logger", F, 1.75, 1.4, 2.7, 1.8, 0.1, m=GREY, d0=1.3, bevel=0.03)
    fscreen("logger_screen", F, 1.4, 1.5, 1.6, 1.0, "logic", d0=1.4, depth=0.03, strength=1.6, bezel=0.05)
    for k in range(8):
        fcyl(f"logger_led{k}", F, 0.7 + 0.3 * k, 0.6, 0.06, 0.06, m=LED_GREEN if k != 5 else LED_AMBER, d0=1.4)
    fbox("patch", F, 1.75, -1.2, 2.7, 1.3, 0.1, m=GREY, d0=1.3, bevel=0.03)
    for i in range(8):
        for j in range(3):
            fcyl(f"patch{i}{j}", F, 0.75 + 0.28 * i, -0.8 - 0.35 * j, 0.06, 0.08, m=DARK, d0=1.4)
    for k, (x, m) in enumerate(((0.9, CABLE_O), (1.5, CABLE_B), (2.2, CABLE_K))):
        fcyl(f"patch_lead{k}", F, x, -2.4, 0.05, 1.6, m=m, d0=1.45, axis="y")

    # -y: a porthole; a radiator panel swings past
    porthole("porthole", "-y", 0, 0.6, 1.2, view="stars_radiator", d0=0.45)

    ceiling_lights((1.0, 0.96, 0.9), 4, 520, hatch=True, fill=(0.95, 0.97, 1.0), fill_energy=220)


HOTSPOTS = {
    "wheel-rig": ("+z", ["rig_base", "rig_wheel", "rig_breakout"]),
    "hatch-node": ("-z", ["gate-z"]),
    "scope": ("+x", ["scope_body"]),
    "siggen": ("+x", ["siggen_body"]),
    "model-pc": ("-x", ["ws_mon0_bezel", "ws_mon1_bezel", "ws_keyboard"]),
    "porthole": ("-y", ["porthole_ring"]),
}
