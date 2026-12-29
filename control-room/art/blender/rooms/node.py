# Room 2: Central node. Six hatches; the thruster panel and the gyro display.
# Still on emergency power (red) until the detumble.

ROOM = "node"
HATCHES = {"+x": "open", "-x": "open", "+y": "open", "-y": "open", "+z": "open", "-z": "sealed"}
SIGNS = {"+x": "CONTROL ROOM", "-x": "AVIONICS BAY", "+y": "SLEEP BAY", "-y": "ARCHIVE", "+z": "DYNAMICS LAB", "-z": "CARGO PORT"}


def build():
    world()
    shell(HATCHES)
    for F, t in SIGNS.items():
        sign(F, t, warn=(HATCHES[F] == "sealed"))

    # +x: emergency thruster panel, right of the hatch
    fbox("rcs_body", "+x", 3.07, 0.5, 1.6, 3.4, 0.25, m=GREY, d0=0.4, bevel=0.06)
    fscreen("rcs_screen", "+x", 3.07, 1.25, 1.3, 0.81, "rcs", d0=0.65, strength=2.0)
    for i, (m, y) in enumerate(((LED_RED, 0.2), (LED_AMBER, 0.2), (LED_RED, -0.35), (LED_AMBER, -0.35))):
        fcyl(f"rcs_btn{i}", "+x", 2.75 + 0.6 * (i % 2), y, 0.16, 0.12, m=m, d0=0.65)
    fbox("rcs_guard", "+x", 3.07, -0.85, 1.0, 0.35, 0.18, m=mat("k_hazard", (0.8, 0.6, 0.05)), d0=0.65, bevel=0.03)

    # -x: rate gyro display, left of the hatch
    fbox("gyro_body", "-x", -3.07, 0.5, 1.6, 2.2, 0.25, m=GREY, d0=0.4, bevel=0.06)
    fscreen("gyro_screen", "-x", -3.07, 0.6, 1.3, 0.81, "gyro", d0=0.65, strength=2.0)
    fcyl("gyro_led", "-x", -3.07, -0.25, 0.1, 0.1, m=LED_RED, d0=0.65)

    # -z: sealed cargo hatch; amber status strip and VESTA's reading beside it
    fbox("cargo_strip", "-z", 0, -2.9, 3.4, 0.45, 0.05, m=AMBER_EM, d0=0.0, bevel=0.02)
    ftext("cargo_strip_text", "-z", 0, -2.9, "NO PRESSURE BEYOND HATCH", 0.24, DARK, d0=0.06)
    fscreen("cargo_vesta", "-z", -3.05, 0.6, 1.4, 0.88, "vesta", d0=0.0, strength=1.6)

    # cable runs along the corners: bare and utilitarian
    for i, F in enumerate(("+y", "-y")):
        for s in (-1, 1):
            fcyl(f"conduit{F}{s}", F, s * 3.45, 0, 0.09, 8.0, m=GREY, d0=0.5, axis="y")

    ceiling_lights((1.0, 0.1, 0.05), 5, 450, hatch=True, fill=(0.6, 0.7, 1.0), fill_energy=180)


HOTSPOTS = {
    "hatch-control": ("+x", ["gate+x"]),
    "rcs": ("+x", ["rcs_body"]),
    "hatch-avionics": ("-x", ["gate-x"]),
    "gyro": ("-x", ["gyro_body"]),
    "hatch-sleep": ("+y", ["gate+y"]),
    "hatch-archive": ("-y", ["gate-y"]),
    "hatch-lab": ("+z", ["gate+z"]),
    "cargo-hatch": ("-z", ["gate-z"]),
}
