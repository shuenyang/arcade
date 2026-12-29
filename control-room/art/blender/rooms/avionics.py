# Room 6: Avionics bay (aft of the node, -X). Implementation. Tight, technical:
# flight computer racks, cable looms, status lights everywhere.

ROOM = "avionics"
HATCHES = {"+x": "open", "+y": "open", "-x": "sealed"}

RACK = mat("k_rack", (0.08, 0.09, 0.11), rough=0.4, metal=0.5)
BLADE = mat("k_blade", (0.2, 0.22, 0.26), rough=0.4, metal=0.6)
HAZARD = mat("k_hazard", (0.8, 0.6, 0.05), rough=0.6)
LOOM = [mat(f"k_loom{i}", c, rough=0.6) for i, c in enumerate([(0.05, 0.05, 0.06), (0.6, 0.6, 0.62), (0.75, 0.35, 0.08), (0.1, 0.25, 0.6)])]
RIBBON = mat("k_ribbon", (0.6, 0.62, 0.66), rough=0.6)


def loom(prefix, F, pts, n=4, spread=0.09):
    for k in range(n):
        off = (k - (n - 1) / 2) * spread
        fcable(f"{prefix}{k}", F, [(x + off, y + off * 0.5, d) for (x, y, d) in pts], 0.045, LOOM[k % len(LOOM)])


def build():
    world((0.01, 0.012, 0.016))
    shell(HATCHES)
    sign("+x", "CENTRAL NODE")
    sign("+y", "SIMULATION BENCH")
    sign("-x", "SERVICE MODULE", warn=True)

    # -x: the sealed service module hatch, hazard-striped
    F = "-x"
    for k in range(6):
        fbox(f"svc_stripe{k}", F, -1.75 + 0.7 * k, -2.75, 0.32, 0.4, 0.03, m=HAZARD if k % 2 == 0 else DARK, d0=0.7, bevel=0)
    fbox("svc_plate", F, 0, -2.75, 2.6, 0.3, 0.02, m=mat("k_sign", (0.8, 0.8, 0.82), rough=0.4), d0=0.74, bevel=0)
    ftext("svc_plate_text", F, 0, -2.75, "NO CREW ACCESS", 0.2, DARK, d0=0.77)

    # -y: flight computer racks; bank 2 flashes amber where the upset hit
    F = "-y"
    for r, x in enumerate((-2.4, 0, 2.4)):
        fbox(f"fc_rack{r}", F, x, 0, 2.2, 6.6, 1.0, m=RACK, d0=0.4, bevel=0.04)
        fbox(f"fc_label{r}", F, x, 2.95, 1.4, 0.35, 0.02, m=mat("k_sign", (0.8, 0.8, 0.82), rough=0.4), d0=1.4, bevel=0)
        ftext(f"fc_label{r}_text", F, x, 2.95, f"BANK {r + 1}", 0.2, DARK, d0=1.43)
        for b in range(9):
            y = 2.3 - b * 0.55
            fbox(f"fc_blade{r}{b}", F, x, y, 1.9, 0.45, 0.06, m=BLADE, d0=1.4, bevel=0.01)
            for k in range(4):
                bad = r == 1 and b in (2, 3, 4)
                m = LED_AMBER if bad else (LED_GREEN if (b + k + r) % 5 else LED_RED if (r, b, k) == (2, 6, 1) else LED_GREEN)
                fcyl(f"fc_led{r}{b}{k}", F, x - 0.75 + 0.18 * k, y, 0.045, 0.05, m=m, d0=1.46)
            fbox(f"fc_port{r}{b}", F, x + 0.45, y, 0.6, 0.18, 0.04, m=DARK, d0=1.46, bevel=0)
    fbox("fc_bank2_glow", F, 0, 1.2, 2.0, 1.6, 0.01, m=mat("k_amber_wash", (0.2, 0.1, 0.0), em=(1.0, 0.5, 0.1), es=0.25, alpha=0.4), d0=1.52, bevel=0)

    # +z: a serial console on a fold-out arm
    F = "+z"
    fbox("ser_mount", F, -3.0, -3.0, 0.8, 0.8, 0.2, m=GREY, d0=0.0, bevel=0.04)
    fcable("ser_arm", F, [(-3.0, -3.0, 0.2), (-2.9, -2.9, 0.9), (-2.0, -1.8, 1.15), (-1.3, -0.9, 1.15)], 0.1, METAL)
    fbox("ser_body", F, 0, 0, 3.0, 2.2, 0.16, m=DARK, d0=1.1, bevel=0.05)
    fscreen("ser_screen", F, 0, 0.25, 2.6, 1.3, "serial", d0=1.26, depth=0.02, strength=1.8, bezel=0.05)
    fbox("ser_keys", F, 0, -0.75, 2.6, 0.45, 0.04, m=GREY, d0=1.26, bevel=0.02)
    loom("ser_cable", F, [(-2.7, -3.0, 0.2), (-2.5, -2.4, 0.8), (-1.6, -1.2, 1.2)], n=2)

    # -z: a logic analyzer clipped to a test port by ribbon cables
    F = "-z"
    fbox("la_port", F, -2.4, -1.6, 1.6, 1.2, 0.15, m=GREY, d0=0.0, bevel=0.03)
    ftext("la_port_text", F, -2.4, -1.25, "TEST PORT J7", 0.14, LED_AMBER, d0=0.16)
    fbox("la_body", F, 0.6, 0.3, 3.0, 2.0, 0.8, m=mat("k_la", (0.75, 0.76, 0.78), rough=0.4), d0=0.25, bevel=0.08)
    fscreen("la_screen", F, 0.4, 0.4, 2.2, 1.375, "logic", d0=1.05, depth=0.03, strength=1.8, bezel=0.06)
    for k in range(4):
        fcyl(f"la_knob{k}", F, 1.75, 0.95 - 0.35 * k, 0.09, 0.08, m=METAL, d0=1.05)
    for k in range(3):
        fcable(f"la_ribbon{k}", F, [(-2.0 + 0.15 * k, -1.2, 0.18), (-1.4, -0.9 + 0.1 * k, 0.5), (-0.7, -0.4 + 0.1 * k, 0.6), (-0.8, 0.0 + 0.1 * k, 0.9)], 0.05, RIBBON)

    # cable looms along the walls: tight and technical
    loom("loom_y", "+y", [(-3.5, -3.5, 0.5), (-3.4, 0, 0.6), (-3.5, 3.5, 0.5)])
    loom("loom_y2", "+y", [(3.5, -3.5, 0.5), (3.4, 0, 0.6), (3.5, 3.5, 0.5)])
    loom("loom_x", "+x", [(-3.5, -3.5, 0.5), (-3.4, 0, 0.6), (-3.5, 3.5, 0.5)])

    ceiling_lights((0.85, 0.92, 1.0), 2.0, 300, across=True, fill=(0.7, 0.8, 1.0), fill_energy=140)


HOTSPOTS = {
    "service-hatch": ("-x", ["gate-x"]),
    "hatch-node": ("+x", ["gate+x"]),
    "hatch-sim": ("+y", ["gate+y"]),
    "flight-computer": ("-y", ["fc_rack0", "fc_rack1", "fc_rack2"]),
    "serial": ("+z", ["ser_body"]),
    "logic": ("-z", ["la_body"]),
}
