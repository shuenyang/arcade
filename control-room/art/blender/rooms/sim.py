# Room 7: Simulation bench (off the avionics bay, +Y). Hardware-in-the-loop testing.
# Lab bench clutter; warm work light. Hatch back to the avionics bay at -y.

ROOM = "sim"
HATCHES = {"-y": "open"}

BENCH = mat("k_bench", (0.55, 0.5, 0.42), rough=0.6)
HULL = mat("k_model_hull", (0.85, 0.86, 0.84), rough=0.4)
MODEL_RAD = mat("k_model_rad", (0.45, 0.2, 0.15), rough=0.6)
PAPER = mat("k_paper", (0.92, 0.92, 0.88), rough=0.9)
STRAP = mat("k_strap", (0.05, 0.05, 0.06), rough=0.9)
LEADS = [mat(f"k_lead{i}", c, rough=0.5) for i, c in enumerate([(0.8, 0.1, 0.08), (0.05, 0.05, 0.06), (0.9, 0.7, 0.1), (0.1, 0.35, 0.8), (0.1, 0.6, 0.25)])]


def build():
    world((0.02, 0.018, 0.016))
    shell(HATCHES)
    sign("-y", "AVIONICS BAY")

    # +y, far end: the HIL rig, a scale model of the ship on a turntable, wired to a flight computer twin
    F = "+y"
    fbox("hil_bench", F, 0, -1.9, 7.0, 0.25, 1.6, m=BENCH, d0=0.4, bevel=0.03)
    fcyl("hil_turntable", F, -0.6, 0.4, 1.8, 0.25, m=GREY, d0=0.45, seg=48)
    ftorus("hil_turntable_rim", F, -0.6, 0.4, 1.8, 0.06, m=RAIL, d0=0.6)
    fcyl("hil_stalk", F, -0.6, 0.4, 0.1, 0.5, m=METAL, d0=0.7)
    # the model: spine across, node in the middle, modules up and down, radiators, drive
    d = 1.3
    fcyl("hil_spine", F, -0.6, 0.4, 0.13, 2.6, m=HULL, d0=d - 0.13, axis="x")
    fcyl("hil_node", F, -0.6, 0.4, 0.2, 0.32, m=HULL, d0=d - 0.2, axis="x")
    fcyl("hil_mod_up", F, -0.6, 0.8, 0.12, 0.55, m=HULL, d0=d - 0.12, axis="y")
    fcyl("hil_mod_dn", F, -0.6, 0.0, 0.12, 0.55, m=HULL, d0=d - 0.12, axis="y")
    fcyl("hil_dome", F, 0.72, 0.4, 0.13, 0.1, m=mat("k_model_glass", (0.05, 0.1, 0.15), rough=0.1, metal=0.6), d0=d - 0.13, axis="x")
    fbox("hil_truss", F, -1.35, 0.4, 0.06, 1.8, 0.06, m=METAL, d0=d - 0.03, bevel=0)
    for s_ in (-1, 1):
        fbox(f"hil_rad{s_}", F, -1.35, 0.4 + s_ * 0.65, 0.38, 0.45, 0.02, m=MODEL_RAD, d0=d - 0.01, bevel=0)
    fcyl("hil_nozzle", F, -2.0, 0.4, 0.12, 0.25, m=GREY, d0=d - 0.12, axis="x", r2=0.06)
    fbox("hil_plate", F, -0.6, -1.9, 2.4, 0.2, 0.02, m=mat("k_sign", (0.8, 0.8, 0.82), rough=0.4), d0=2.0, bevel=0, tilt=-pi / 2)
    ftext("hil_label", F, -0.6, -1.78, "HIL RIG  MERIDIAN 1:50", 0.16, DARK, d0=2.03)
    # the flight computer twin
    fbox("hil_fc", F, 2.55, -0.9, 1.6, 1.8, 0.9, m=DARK, d0=0.45, bevel=0.05)
    for k in range(6):
        fcyl(f"hil_fc_led{k}", F, 2.05 + 0.2 * k, -0.35, 0.05, 0.05, m=LED_GREEN if k != 4 else LED_AMBER, d0=1.35)
    fbox("hil_fc_label", F, 2.55, -1.3, 1.2, 0.3, 0.02, m=mat("k_sign", (0.8, 0.8, 0.82), rough=0.4), d0=1.35, bevel=0)
    ftext("hil_fc_label_text", F, 2.55, -1.3, "FC TWIN  ACS-2208", 0.13, DARK, d0=1.38)
    fcable("hil_cable0", F, [(1.8, -0.6, 1.0), (1.2, -0.9, 1.1), (0.6, -0.3, 0.9), (0.3, 0.0, 0.55)], 0.05, LEADS[1])
    fcable("hil_cable1", F, [(1.8, -1.2, 1.0), (1.0, -1.6, 1.2), (0.2, -1.2, 0.9), (-0.4, -1.0, 0.5)], 0.045, LEADS[0])

    # +x: the test PC and a printer with a curl of test reports
    F = "+x"
    fbox("test_desk", F, 0, -1.0, 7.0, 0.22, 1.4, m=BENCH, d0=0.4, bevel=0.03)
    fbox("test_post", F, -1.0, 0.1, 0.25, 1.9, 0.2, m=METAL, d0=0.45, bevel=0.03)
    fscreen("test_screen", F, -1.0, 1.1, 3.2, 2.0, "testpc", d0=0.65, depth=0.12, strength=1.3)
    fbox("test_keyboard", F, -1.0, -0.8, 2.6, 0.12, 0.8, m=DARK, d0=0.75, bevel=0.03, tilt=0.15)
    fbox("test_strap", F, -1.0, -0.77, 0.22, 0.16, 0.85, m=STRAP, d0=0.74, bevel=0.01)
    fbox("printer", F, 2.0, -0.45, 1.8, 0.9, 1.0, m=mat("k_printer", (0.75, 0.75, 0.72), rough=0.5), d0=0.4, bevel=0.08)
    fbox("printer_slot", F, 2.0, -0.12, 1.3, 0.08, 0.1, m=DARK, d0=1.35, bevel=0)
    for k in range(5):
        a = k / 4
        fbox(f"report{k}", F, 2.0, 0.05 + 0.3 * a, 1.1, 0.35, 0.02, m=PAPER, d0=1.4 + 0.12 * math.sin(a * 2.4), bevel=0, tilt=0.3 + 0.4 * a)
    for k, (x, y, t) in enumerate(((1.3, 1.9, 0.3), (2.5, 1.5, -0.4))):
        fbox(f"loose_sheet{k}", F, x, y, 0.7, 0.9, 0.01, m=PAPER, d0=0.9 + 0.2 * k, bevel=0, tilt=t)

    # -x: the oscilloscope, commanded against measured rate (watch the signs)
    F = "-x"
    fbox("simscope_shelf", F, 0, -1.2, 6.6, 0.22, 1.3, m=BENCH, d0=0.4, bevel=0.03)
    fbox("simscope_body", F, -0.3, 0.3, 4.2, 2.7, 1.1, m=GREY, d0=0.45, bevel=0.07)
    fscreen("simscope_screen", F, -0.75, 0.4, 2.8, 1.75, "scope_flip", d0=1.55, depth=0.04, strength=2.0, bezel=0.08)
    for i in range(2):
        for j in range(4):
            fcyl(f"simscope_knob{i}{j}", F, 1.15 + 0.35 * i, 1.2 - 0.42 * j, 0.11, 0.12, m=METAL, d0=1.55)
    for k, (m, x) in enumerate(((LEADS[2], 0.6), (LEADS[4], 1.0))):
        fcable(f"probe{k}", F, [(x, -0.8, 1.6), (x + 0.3, -1.4, 1.9), (x + 1.2, -1.6, 1.4), (x + 2.0, -1.3, 1.0)], 0.04, m)

    # +z: cable trays, a tangle of test leads, and a porthole onto the radiator truss
    F = "+z"
    for s in (-1, 1):
        fbox(f"tray{s}", F, s * 2.5, 0, 1.2, 7.4, 0.12, m=GREY, d0=0.15, bevel=0.02)
        for k in range(9):
            fbox(f"tray{s}_rung{k}", F, s * 2.5, -3.2 + 0.8 * k, 1.2, 0.08, 0.18, m=METAL, d0=0.27, bevel=0)
        for k in range(3):
            fcable(f"tray{s}_run{k}", F, [(s * 2.5 - 0.35 + 0.35 * k, -3.6, 0.45), (s * 2.5 - 0.35 + 0.35 * k, 0, 0.5), (s * 2.5 - 0.35 + 0.35 * k, 3.6, 0.45)], 0.06, LEADS[k + 1])
    random_pts = [
        [(-1.6, 2.6, 0.6), (-0.6, 1.8, 1.4), (0.8, 2.4, 0.9), (1.5, 1.4, 1.6)],
        [(-1.8, -1.2, 0.7), (-0.9, -2.0, 1.5), (0.3, -1.4, 1.1), (1.4, -2.4, 0.8)],
        [(1.7, 2.8, 0.8), (1.0, 1.6, 1.9), (-0.2, 1.4, 1.2), (-1.3, 2.2, 1.7)],
    ]
    for k, pts in enumerate(random_pts):
        fcable(f"lead{k}", F, pts, 0.045, LEADS[k])
    porthole("porthole", F, 0, 0, 0.95, view="stars_radiator", d0=0.0)

    # -z: stowage: a clear box of spare model parts, the tiny cargo vehicle on top
    F = "-z"
    fbox("parts_box", F, 0, -0.4, 3.4, 2.0, 0.9, m=mat("k_clear", (0.75, 0.85, 0.95), rough=0.1, alpha=0.25), d0=0.0, bevel=0.06)
    fcyl("parts_cargo", F, -0.6, -0.4, 0.2, 1.1, m=RAIL, d0=0.95, axis="x")
    fcyl("parts_cargo_dock", F, 0.05, -0.4, 0.12, 0.25, m=GREY, d0=1.03, axis="x")
    for k, (x, y) in enumerate(((0.9, -0.1), (1.1, -0.8), (-1.2, -0.9))):
        fcyl(f"parts_spare{k}", F, x, y, 0.12, 0.5, m=HULL, d0=0.25, axis="y" if k % 2 else "x")
    for k in range(2):
        fbox(f"parts_strap{k}", F, -0.8 + 1.6 * k, -0.4, 0.2, 2.2, 1.0, m=STRAP, d0=-0.02, bevel=0.01)
    ftext("parts_label", F, 0, 0.85, "SPARE MODEL PARTS", 0.18, DARK, d0=0.92)

    ceiling_lights((1.0, 0.92, 0.8), 3.0, 420, across=True, fill=(1.0, 0.93, 0.85), fill_energy=200)


HOTSPOTS = {
    "hil": ("+y", ["hil_turntable", "hil_fc"]),
    "hatch-avionics": ("-y", ["gate-y"]),
    "test-pc": ("+x", ["test_screen_bezel", "test_keyboard", "printer"]),
    "sim-scope": ("-x", ["simscope_body"]),
    "porthole": ("+z", ["porthole_ring"]),
    "spare-parts": ("-z", ["parts_box"]),
}
