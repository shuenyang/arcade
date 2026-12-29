# Room 3: Engineering archive (node, -Y). Opens once the game is won: the engineer's
# notebook of learning cards covers the far wall. Warm, cluttered, human; full power.

import random

ROOM = "archive"
HATCHES = {"+y": "open"}

CORK = mat("k_cork", (0.42, 0.3, 0.18), rough=0.95)
WOOD = mat("k_shelf", (0.45, 0.36, 0.26), rough=0.7)
CARDBOARD = mat("k_cardboard", (0.55, 0.42, 0.26), rough=0.95)
PAPER = mat("k_paper", (0.92, 0.92, 0.88), rough=0.9)
CABINET = mat("k_cabinet", (0.36, 0.4, 0.36), rough=0.5, metal=0.4)
CORD = mat("k_cord", (0.85, 0.35, 0.1), rough=0.8)
BINDERS = [mat(f"k_binder{i}", c, rough=0.6) for i, c in enumerate([(0.12, 0.2, 0.45), (0.5, 0.1, 0.08), (0.15, 0.35, 0.2), (0.6, 0.5, 0.1), (0.25, 0.25, 0.28), (0.45, 0.2, 0.4)])]
LAMP = mat("k_lamp_warm", (0.4, 0.3, 0.2), em=(1.0, 0.72, 0.45), es=3)


def binder_row(prefix, F, x0, x1, y, h, d0, seed):
    random.seed(seed)
    x = x0
    k = 0
    while x < x1 - 0.2:
        w = random.uniform(0.16, 0.28)
        hh = h * random.uniform(0.82, 1.0)
        fbox(f"{prefix}{k}", F, x + w / 2, y - (h - hh) / 2, w - 0.02, hh, 0.85, m=random.choice(BINDERS), d0=d0, bevel=0.015)
        x += w
        k += 1


def build():
    world((0.025, 0.02, 0.015))
    shell(HATCHES)
    sign("+y", "CENTRAL NODE")

    # -y, far wall: the engineer's notebook, every learning card pinned up; binders below
    F = "-y"
    fbox("nb_board", F, 0, 1.0, 7.4, 4.4, 0.12, m=CORK, d0=0.45, bevel=0.03)
    fbox("nb_header", F, 0, 2.85, 5.6, 0.5, 0.02, m=mat("k_header", (0.1, 0.13, 0.2), rough=0.5), d0=0.57, bevel=0)
    ftext("nb_header_text", F, 0, 2.85, "ENGINEER'S NOTEBOOK  ·  LEARNING CARDS", 0.26, mat("k_header_text", (0.9, 0.9, 0.9), em=(1, 0.6, 0.3), es=1.5), d0=0.6)
    random.seed(7)
    for i in range(14):
        cx, cy = -3.0 + (i % 7) * 1.0, 1.7 if i < 7 else 0.15
        fplane(f"card{i + 1:02d}", F, cx, cy, 0.9, 1.26, image_mat(f"img_card_{i + 1:02d}", f"card_{i + 1:02d}", emissive=False), d0=0.58 + 0.002 * i, spin=random.uniform(-0.06, 0.06))
        fcyl(f"card{i + 1:02d}_pin", F, cx, cy + 0.55, 0.06, 0.06, m=RAIL, d0=0.6)
    fbox("binder_shelf", F, 0, -2.4, 7.2, 0.15, 1.0, m=WOOD, d0=0.45, bevel=0.02)
    binder_row("binder", F, -3.5, 3.5, -1.75, 1.2, 0.5, seed=3)
    fcyl("binder_cord", F, 0, -1.75, 0.035, 7.1, m=CORD, d0=1.3, axis="x")

    # +x: the document terminal, cracked screen, keyboard, a drink pouch strapped down
    F = "+x"
    fbox("term_desk", F, 0, -1.0, 6.6, 0.22, 1.4, m=WOOD, d0=0.4, bevel=0.03)
    fbox("term_body", F, -0.6, 0.55, 3.0, 2.4, 1.2, m=mat("k_term", (0.62, 0.6, 0.55), rough=0.5), d0=0.45, bevel=0.15)
    fscreen("term_screen", F, -0.6, 0.6, 2.3, 1.44, "docs", d0=1.65, depth=0.03, strength=1.7, bezel=0.08)
    fbox("term_keyboard", F, -0.6, -0.8, 2.6, 0.12, 0.8, m=mat("k_beige", (0.55, 0.52, 0.46), rough=0.6), d0=0.75, bevel=0.03, tilt=0.15)
    fbox("term_pouch", F, 2.0, -0.35, 0.5, 0.75, 0.14, m=mat("k_foil", (0.7, 0.72, 0.75), rough=0.3, metal=0.7), d0=0.5, bevel=0.06, tilt=-0.3)
    fbox("term_pouch_label", F, 2.0, -0.4, 0.34, 0.3, 0.01, m=RAIL, d0=0.66, bevel=0, tilt=-0.3)
    fcyl("term_pouch_straw", F, 2.1, 0.15, 0.035, 0.35, m=mat("k_straw", (0.9, 0.9, 0.9), rough=0.4), d0=0.6, axis="y")
    fbox("term_pouch_strap", F, 2.0, -0.55, 0.7, 0.12, 0.3, m=CORD, d0=0.45, bevel=0.01)
    for k, (x, y, png) in enumerate(((1.25, 1.55, "sticky_a"), (1.75, 1.0, "sticky_b"))):
        fplane(f"term_sticky{k}", F, x, y, 0.45, 0.45, image_mat(f"img_{png}", png, emissive=False), d0=0.47, spin=0.1 - 0.2 * k)

    # -x: the ACS gain records cabinet, and more binders beside it
    F = "-x"
    fbox("cab_body", F, -0.9, -0.2, 2.6, 5.8, 1.1, m=CABINET, d0=0.4, bevel=0.05)
    for j in range(4):
        y = 2.0 - j * 1.4
        fbox(f"cab_drawer{j}", F, -0.9, y, 2.3, 1.2, 0.06, m=CABINET, d0=1.5, bevel=0.03)
        fbox(f"cab_handle{j}", F, -0.9, y + 0.3, 0.9, 0.12, 0.12, m=METAL, d0=1.56, bevel=0.03)
        fbox(f"cab_tag{j}", F, -0.9, y - 0.15, 0.8, 0.3, 0.01, m=PAPER, d0=1.56, bevel=0)
    fbox("cab_label", F, -0.9, 2.95, 2.2, 0.4, 0.02, m=PAPER, d0=1.5, bevel=0)
    ftext("cab_label_text", F, -0.9, 2.95, "ACS GAIN RECORDS", 0.22, DARK, d0=1.53)
    for k, y in enumerate((1.6, -0.6)):
        fbox(f"side_shelf{k}", F, 2.15, y - 0.7, 2.6, 0.12, 0.9, m=WOOD, d0=0.4, bevel=0.02)
        binder_row(f"side_binder{k}_", F, 0.95, 3.4, y, 1.25, 0.42, seed=10 + k)

    # +z: warm reading lights, all on now
    F = "+z"
    for i, x in enumerate((-2.4, 0, 2.4)):
        for j, y in enumerate((-1.8, 1.8)):
            fcyl(f"lamp_rim{i}{j}", F, x, y, 0.55, 0.12, m=TRIM, d0=0.0)
            fcyl(f"lamp{i}{j}", F, x, y, 0.42, 0.04, m=LAMP, d0=0.12)
    for j, y in enumerate((-1.8, 1.8)):
        light(f"lamp_area{j}", "AREA", at(F, 0, y, 0.4), 520, (1.0, 0.72, 0.45), size=(6.0, 1.0), aim=(0, 0, -1))
    light("fill", "POINT", (0, 0, 0), 200, (1.0, 0.75, 0.5))

    # -z: a box of loose printouts, pages drifting up; a porthole looking down on the empty cargo port
    F = "-z"
    fbox("print_box", F, -1.7, -1.3, 2.4, 1.7, 0.9, m=CARDBOARD, d0=0.0, bevel=0.04)
    fbox("print_stack", F, -1.7, -1.3, 2.1, 1.4, 0.1, m=PAPER, d0=0.85, bevel=0)
    random.seed(21)
    for k in range(6):
        fplane(f"page{k}", F, -1.7 + random.uniform(-1.6, 1.8), -0.6 + random.uniform(-0.6, 2.4), 0.75, 1.0, PAPER,
               d0=1.0 + 0.18 * k, tilt=random.uniform(-0.5, 0.5), spin=random.uniform(-0.8, 0.8))
    porthole("porthole", F, 2.0, 0.5, 1.0, view="stars_ring", d0=0.0)


HOTSPOTS = {
    "cards": ("-y", ["nb_board"]),
    "binders": ("-y", ["binder_shelf", "binder0"]),
    "hatch-node": ("+y", ["gate+y"]),
    "terminal": ("+x", ["term_body", "term_keyboard"]),
    "records": ("-x", ["cab_body"]),
    "printouts": ("-z", ["print_box"]),
    "porthole": ("-z", ["porthole_ring"]),
}
