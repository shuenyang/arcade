"""Screen, whiteboard and porthole images for the room renders.

Run with plain Python (needs Pillow), not inside Blender:
    python control-room/art/blender/textures.py
Writes PNGs to control-room/art/blender/textures/. The game will later draw live
HTML over the important screens; these only have to read as the right kind of
display in the room art.
"""

import math
import os
import random
import re

from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "textures")
FONTS = r"C:\Windows\Fonts"
W, H = 640, 400


def font(name, size):
    try:
        return ImageFont.truetype(os.path.join(FONTS, name), size)
    except OSError:
        return ImageFont.load_default()


MONO = lambda s: font("consola.ttf", s)  # noqa: E731
SANS = lambda s: font("bahnschrift.ttf", s)  # noqa: E731
HAND = lambda s: font("segoepr.ttf", s)  # noqa: E731


def canvas(bg=(6, 12, 20), w=W, h=H):
    im = Image.new("RGB", (w, h), bg)
    return im, ImageDraw.Draw(im)


def grid(d, box, step, col):
    x0, y0, x1, y1 = box
    for x in range(x0, x1 + 1, step):
        d.line([(x, y0), (x, y1)], fill=col)
    for y in range(y0, y1 + 1, step):
        d.line([(x0, y), (x1, y)], fill=col)
    d.rectangle(box, outline=tuple(min(255, c * 2) for c in col))


def plot(d, box, fn, col, width=3, n=300):
    x0, y0, x1, y1 = box
    pts = []
    for i in range(n + 1):
        t = i / n
        v = fn(t)
        pts.append((x0 + t * (x1 - x0), y1 - v * (y1 - y0)))
    d.line(pts, fill=col, width=width, joint="curve")


def step_resp(t, zeta=0.45, wn=14.0):
    wd = wn * math.sqrt(1 - zeta * zeta)
    return 1 - math.exp(-zeta * wn * t) * (math.cos(wd * t) + zeta / math.sqrt(1 - zeta * zeta) * math.sin(wd * t))


def save(im, name):
    im.save(os.path.join(OUT, name + ".png"))


def scope():
    im, d = canvas((4, 14, 8))
    grid(d, (20, 20, 620, 380), 60, (18, 60, 30))
    plot(d, (20, 60, 620, 330), lambda t: 0.62 * step_resp(t) / 1.25 + 0.05, (90, 255, 140))
    plot(d, (20, 60, 620, 330), lambda t: 0.05 + (0.5 if t > 0.04 else 0), (255, 220, 80), 2)
    d.text((28, 26), "CH1 WHEEL SPEED   CH2 STEP", font=MONO(20), fill=(140, 255, 170))
    d.text((440, 352), "50 ms/div", font=MONO(18), fill=(140, 255, 170))
    save(im, "scope")


def scope_flip():
    im, d = canvas((4, 14, 8))
    grid(d, (20, 20, 620, 380), 60, (18, 60, 30))
    mid = 200
    d.line([(20, mid), (620, mid)], fill=(40, 110, 60), width=1)
    plot(d, (20, 80, 620, 320), lambda t: 0.5 + 0.38 * math.sin(2 * math.pi * 2 * t), (255, 220, 80))
    plot(d, (20, 80, 620, 320), lambda t: 0.5 - 0.38 * math.sin(2 * math.pi * 2 * t) * (1 + 0.6 * t), (90, 255, 140))
    d.text((28, 26), "CMD RATE (Y)   MEAS RATE (G)", font=MONO(20), fill=(140, 255, 170))
    save(im, "scope_flip")


def siggen():
    im, d = canvas((10, 8, 4))
    d.text((24, 30), "FUNC  STEP", font=MONO(44), fill=(255, 170, 60))
    d.text((24, 110), "AMPL  0.50 V", font=MONO(44), fill=(255, 170, 60))
    d.text((24, 190), "WIDTH 200 ms", font=MONO(44), fill=(255, 170, 60))
    d.rectangle((24, 290, 616, 370), outline=(120, 70, 20), width=3)
    d.line([(40, 350), (200, 350), (200, 310), (420, 310), (420, 350), (600, 350)], fill=(255, 170, 60), width=4)
    save(im, "siggen")


def bode():
    im, d = canvas((6, 14, 30))
    for (y0, y1, label) in ((20, 190, "MAGNITUDE dB"), (210, 380, "PHASE deg")):
        grid(d, (60, y0, 620, y1), 40, (24, 44, 80))
        d.text((66, y0 + 4), label, font=MONO(16), fill=(140, 180, 255))
    plot(d, (60, 30, 620, 190), lambda t: 0.85 - 0.75 * t + 0.08 * math.exp(-((t - 0.45) / 0.05) ** 2), (110, 190, 255))
    plot(d, (60, 220, 620, 380), lambda t: 0.8 - 0.55 / (1 + math.exp(-(t - 0.5) * 9)), (255, 170, 90))
    d.line([(352, 20), (352, 380)], fill=(255, 255, 255), width=1)
    d.text((360, 150), "wc 1.9 rad/s", font=MONO(16), fill=(230, 230, 230))
    d.text((360, 300), "PM 52 deg", font=MONO(16), fill=(230, 230, 230))
    save(im, "bode")


def stepplot():
    im, d = canvas((6, 14, 30))
    grid(d, (40, 30, 620, 370), 58, (24, 44, 80))
    d.line([(40, 130), (620, 130)], fill=(90, 110, 150), width=1)
    plot(d, (40, 130, 620, 370), lambda t: step_resp(t * 1.2), (110, 190, 255))
    d.rectangle((40, 112, 620, 148), outline=(255, 170, 90), width=1)
    d.text((48, 36), "STEP RESPONSE  Mp 18 %  ts 4.1 s", font=MONO(18), fill=(160, 200, 255))
    save(im, "step")


def telemetry(name, rows):
    im, d = canvas((6, 12, 26))
    y = 22
    for label, value, colour, trace in rows:
        d.text((24, y), label, font=SANS(22), fill=(140, 170, 210))
        d.text((24, y + 26), value, font=MONO(38), fill=colour)
        box = (300, y + 6, 616, y + 70)
        d.rectangle(box, outline=(30, 50, 90))
        plot(d, box, trace, colour, 2)
        y += 92
    save(im, name)


def gyro():
    im, d = canvas((8, 10, 14))
    d.text((24, 18), "BODY RATES  deg/s", font=SANS(26), fill=(200, 210, 220))
    for i, (ax, v) in enumerate((("ROLL", 0.1), ("PITCH", -0.3), ("YAW", 2.0))):
        y = 90 + i * 100
        d.text((24, y), ax, font=MONO(30), fill=(200, 210, 220))
        d.rectangle((170, y, 600, y + 40), outline=(60, 70, 80))
        d.line([(385, y - 6), (385, y + 46)], fill=(120, 130, 140))
        col = (255, 80, 60) if abs(v) > 1 else (120, 220, 140)
        x1 = 385 + v * 100
        d.rectangle((min(385, x1), y + 6, max(385, x1), y + 34), fill=col)
        d.text((470 if v < 0 else 250, y + 4), f"{v:+.1f}", font=MONO(28), fill=col)
    save(im, "gyro")


def rcs():
    im, d = canvas((14, 8, 6))
    d.text((20, 16), "RCS  EMERGENCY", font=SANS(30), fill=(255, 150, 90))
    cx, cy = 200, 220
    d.ellipse((cx - 110, cy - 110, cx + 110, cy + 110), outline=(255, 120, 70), width=3)
    for k in range(8):
        a = k * math.pi / 4
        x, y = cx + 130 * math.cos(a), cy + 130 * math.sin(a)
        d.rectangle((x - 12, y - 12, x + 12, y + 12), outline=(255, 120, 70), width=3)
    d.text((cx - 40, cy - 16), "YAW", font=MONO(28), fill=(255, 150, 90))
    d.text((400, 90), "PROP", font=SANS(28), fill=(255, 150, 90))
    d.rectangle((420, 140, 500, 360), outline=(255, 120, 70), width=3)
    d.rectangle((426, 140 + 0.36 * 220, 494, 354), fill=(255, 140, 60))
    d.text((520, 180), "64 %", font=MONO(30), fill=(255, 150, 90))
    save(im, "rcs")


def terminal(name, lines, fg=(255, 176, 60), bg=(14, 9, 4), size=24, crack=False):
    im, d = canvas(bg)
    for i, line in enumerate(lines):
        d.text((22, 18 + i * (size + 8)), line, font=MONO(size), fill=fg)
    if crack:
        random.seed(3)
        x, y = 430, 0
        for _ in range(14):
            nx, ny = x + random.randint(-50, 30), y + random.randint(20, 40)
            d.line([(x, y), (nx, ny)], fill=(220, 220, 220), width=2)
            if random.random() < 0.4:
                d.line([(nx, ny), (nx + random.randint(-80, 80), ny + random.randint(10, 60))], fill=(170, 170, 170), width=1)
            x, y = nx, ny
    save(im, name)


def model_fit():
    im, d = canvas((8, 12, 22))
    grid(d, (40, 40, 620, 370), 58, (28, 40, 70))
    random.seed(5)
    tau = 0.22
    for i in range(46):
        t = i / 45
        v = 1 - math.exp(-t / tau) + random.uniform(-0.04, 0.04)
        x, y = 40 + t * 580, 370 - v * 300
        d.ellipse((x - 4, y - 4, x + 4, y + 4), fill=(255, 200, 90))
    plot(d, (40, 70, 620, 370), lambda t: 1 - math.exp(-t / tau), (110, 190, 255))
    d.text((48, 8), "FIT  tau_m = 0.22 s   J = 9.4e5 kg m2", font=MONO(20), fill=(170, 200, 255))
    save(im, "model")


def psu(name, value, col):
    im, d = canvas((6, 6, 6), 400, 200)
    d.text((20, 30), value, font=MONO(110), fill=col)
    save(im, name)


def logic():
    im, d = canvas((6, 8, 14))
    random.seed(9)
    cols = [(120, 220, 255), (255, 200, 90), (140, 255, 150), (255, 120, 160)]
    for ch in range(6):
        y0 = 30 + ch * 60
        d.text((10, y0 + 8), f"D{ch}", font=MONO(20), fill=(150, 160, 180))
        x, lvl = 60, 0
        pts = [(x, y0 + 36)]
        period = [20, 40, 80, 160, 33, 57][ch]
        while x < 630:
            nx = x + period + (random.randint(-6, 6) if ch > 3 else 0)
            lvl = 1 - lvl
            y = y0 + (8 if lvl else 36)
            pts += [(x, y), (nx, y)]
            x = nx
        d.line(pts, fill=cols[ch % 4], width=2)
    d.line([(330, 20), (330, 390)], fill=(255, 80, 80), width=1)
    d.text((340, 372), "loop 9.8 ms", font=MONO(18), fill=(255, 120, 120))
    save(im, "logic")


def testpc():
    rows = [
        ("TC-01 step, +yaw", "PASS"), ("TC-02 step, -yaw", "PASS"), ("TC-03 disturbance", "PASS"),
        ("TC-04 wheel saturation", "PASS"), ("TC-05 sensor polarity", "FAIL"), ("TC-06 mode handover", "----"),
    ]
    im, d = canvas((240, 242, 245))
    d.rectangle((0, 0, W, 50), fill=(40, 70, 120))
    d.text((18, 10), "HIL TEST SUITE  build ACS-2208", font=SANS(26), fill=(255, 255, 255))
    for i, (t, r) in enumerate(rows):
        y = 70 + i * 52
        d.text((24, y), t, font=MONO(26), fill=(30, 30, 40))
        col = {"PASS": (20, 140, 60), "FAIL": (210, 40, 40)}.get(r, (120, 120, 120))
        d.text((520, y), r, font=MONO(26), fill=col)
    save(im, "testpc")


def antenna():
    im, d = canvas((6, 12, 24))
    cx, cy = 230, 200
    for r in (60, 120, 170):
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(40, 70, 120), width=2)
    d.line([(cx - 180, cy), (cx + 180, cy)], fill=(40, 70, 120))
    d.line([(cx, cy - 180), (cx, cy + 180)], fill=(40, 70, 120))
    d.ellipse((cx - 150 - 8, cy + 40 - 8, cx - 150 + 8, cy + 40 + 8), outline=(120, 220, 255), width=3)
    d.text((cx - 150 - 40, cy + 56), "HOME", font=MONO(18), fill=(120, 220, 255))
    d.line([(cx, cy), (cx + 110, cy - 90)], fill=(255, 170, 80), width=3)
    d.text((440, 40), "HGA", font=SANS(30), fill=(170, 200, 255))
    d.text((440, 100), "AZ 132.4", font=MONO(24), fill=(170, 200, 255))
    d.text((440, 140), "EL -18.0", font=MONO(24), fill=(170, 200, 255))
    d.text((440, 200), "NO LOCK", font=MONO(26), fill=(255, 120, 90))
    d.text((440, 260), "1-WAY 2.0 y", font=MONO(22), fill=(170, 200, 255))
    save(im, "antenna")


def whiteboard():
    im, d = canvas((236, 238, 234), 1024, 640)
    blue, red, black = (30, 60, 160), (190, 40, 40), (30, 30, 30)
    d.text((40, 30), "J θ'' = u        G(s) = 1 / (J s²)", font=HAND(46), fill=black)
    d.text((40, 120), "u = Kp e + Ki ∫e dt + Kd ė", font=HAND(42), fill=blue)
    d.line([(560, 300), (560, 560), (980, 560)], fill=black, width=3)
    pts = [(560 + i * 4, 320 + (i * 1.2 if i < 40 else 48 + (i - 40) * 2.6)) for i in range(100)]
    d.line(pts, fill=blue, width=4)
    d.text((600, 270), "|L(jw)|", font=HAND(30), fill=blue)
    d.text((40, 250), "PM ≈ 100 ζ", font=HAND(40), fill=black)
    d.text((40, 330), "ts ≈ 4 / (ζ wn)", font=HAND(40), fill=black)
    d.text((40, 450), "Re-identify the plant", font=HAND(54), fill=red)
    d.text((40, 520), "after ANY docking change!", font=HAND(54), fill=red)
    d.line([(40, 590), (620, 584)], fill=red, width=5)
    save(im, "whiteboard")


def sticky(name, text, col):
    im, d = canvas(col, 256, 256)
    d.multiline_text((16, 20), text, font=HAND(30), fill=(40, 40, 60), spacing=6)
    save(im, name)


def stars(name, extra=None, w=1024, h=1024, density=900, seed=11):
    random.seed(seed)
    im = Image.new("RGB", (w, h), (2, 3, 8))
    d = ImageDraw.Draw(im)
    for _ in range(density):
        x, y = random.uniform(0, w), random.uniform(0, h)
        b = random.random() ** 3
        r = 0.6 + 1.6 * b
        c = int(110 + 145 * b)
        tint = random.choice([(1, 1, 1), (1, 0.92, 0.8), (0.85, 0.9, 1)])
        d.ellipse((x - r, y - r, x + r, y + r), fill=tuple(int(c * t) for t in tint))
    if extra:
        extra(im, d, w, h)
    save(im, name)


def glow(im, x, y, r, col):
    from PIL import ImageChops
    layer = Image.new("RGB", im.size, (0, 0, 0))
    ImageDraw.Draw(layer).ellipse((x - r, y - r, x + r, y + r), fill=col)
    layer = layer.filter(ImageFilter.GaussianBlur(r * 0.8))
    im.paste(ImageChops.add(im, layer))
    ImageDraw.Draw(im).ellipse((x - r * 0.25, y - r * 0.25, x + r * 0.25, y + r * 0.25), fill=(255, 250, 235))


def with_ring(im, d, w, h):
    # the empty cargo port seen from above: a bare docking ring and a torn seal
    cx, cy = w * 0.5, h * 0.55
    d.ellipse((cx - 300, cy - 300, cx + 300, cy + 300), outline=(120, 126, 132), width=46)
    d.ellipse((cx - 250, cy - 250, cx + 250, cy + 250), outline=(70, 74, 80), width=8)
    random.seed(4)
    for k in range(9):
        a = math.pi * (0.95 + k * 0.07)
        x0, y0 = cx + 262 * math.cos(a), cy + 262 * math.sin(a)
        d.line([(x0, y0), (x0 + random.randint(-50, 30), y0 + random.randint(10, 90))], fill=(30, 30, 30), width=random.randint(6, 14))


def with_radiator(im, d, w, h):
    d.polygon([(w * 0.55, -10), (w + 10, -10), (w + 10, h * 0.7), (w * 0.82, h * 0.62)], fill=(70, 30, 24))
    for k in range(7):
        t = k / 7
        d.line([(w * (0.58 + 0.24 * t), h * 0.02 + h * 0.6 * t), (w + 10, h * 0.1 * k)], fill=(110, 46, 34), width=3)


def with_dish(im, d, w, h):
    d.ellipse((w * 0.18, h * 0.3, w * 0.9, h * 0.62), fill=(150, 156, 162), outline=(200, 205, 210), width=8)
    d.ellipse((w * 0.3, h * 0.36, w * 0.78, h * 0.56), fill=(118, 124, 130))
    d.line([(w * 0.54, h * 0.46), (w * 0.62, h * 0.2)], fill=(200, 205, 210), width=10)
    d.rectangle((w * 0.48, h * 0.62, w * 0.6, h * 1.0), fill=(90, 96, 104))


def with_target(im, d, w, h):
    glow(im, w * 0.56, h * 0.44, 34, (255, 220, 150))


# The learning cards (story bible, "Card set"): number, title, room, core math.
CARDS = [
    (1, "Reading a fault log", "Sleep bay", "(-1)^s x 1.m x 2^(e-127)"),
    (2, "Angular momentum and the tumble", "Central node", "H = I w"),
    (3, "Detumbling with thrusters", "Central node", "u = -k w"),
    (4, "From requirements to numbers", "Archive", "ts = 4 / (z wn)"),
    (5, "System identification", "Dynamics lab", "tau w' + w = K u"),
    (6, "The rigid-body plant", "Dynamics lab", "G(s) = 1 / (J s^2)"),
    (7, "PID control", "Control room", "u = Kp e + Ki Ie + Kd e'"),
    (8, "Frequency response and margins", "Control room", "PM = 180 + <L(jwc)"),
    (9, "Why the old gains failed", "Control room", "wn = sqrt(Kp / J)"),
    (10, "Sampling and discretization", "Avionics bay", "s = (2/T)(z-1)/(z+1)"),
    (11, "Saturation and windup", "Avionics bay", "clamp the integrator"),
    (12, "Hardware-in-the-loop testing", "Simulation bench", "sign error: RHP pole"),
    (13, "Mode logic and handover", "Node, Bridge", "w_off > w_on"),
    (14, "Closing the loop", "Bridge", "|e| < band after ts"),
]
ROOM_COLOURS = {"Sleep bay": (190, 60, 50), "Central node": (200, 120, 40), "Archive": (150, 110, 70), "Dynamics lab": (60, 140, 120),
                "Control room": (50, 100, 190), "Avionics bay": (110, 80, 170), "Simulation bench": (70, 150, 70),
                "Node, Bridge": (200, 120, 40), "Bridge": (40, 60, 110)}


def card(n, title, room, math_):
    im, d = canvas((242, 238, 228), 300, 420)
    col = ROOM_COLOURS[room]
    d.rectangle((0, 0, 300, 70), fill=col)
    d.text((16, 12), f"{n:02d}", font=SANS(44), fill=(255, 255, 255))
    d.text((110, 26), room.upper(), font=SANS(18), fill=(255, 255, 255))
    words, lines, line = re.sub(r"-(?=\w)", "- ", title).split(), [], ""
    for w_ in words:
        if len(line + w_) > 16:
            lines.append(line)
            line = w_
        else:
            line = (line + ("" if line.endswith("-") else " ") + w_).strip()
    lines.append(line)
    for i, l_ in enumerate(lines):
        d.text((18, 92 + i * 36), l_, font=SANS(30), fill=(30, 34, 44))
    # a small diagram band, then the key equation
    y0 = 250
    d.rectangle((18, y0, 282, y0 + 90), outline=(200, 195, 185), width=2)
    random.seed(n)
    pts = [(24 + i * 4.3, y0 + 75 - 55 * (1 - math.exp(-i / (8 + n))) - 8 * math.sin(i / (3 + n % 4))) for i in range(60)]
    d.line(pts, fill=col, width=3)
    d.text((18, 360), math_, font=MONO(17), fill=(40, 44, 56))
    save(im, f"card_{n:02d}")


def notebook_cover():
    im, d = canvas((24, 32, 46), 640, 400)
    d.text((40, 60), "ENGINEER'S NOTEBOOK", font=SANS(46), fill=(230, 232, 236))
    d.text((40, 130), "LEARNING CARDS  14 / 14", font=MONO(30), fill=(231, 123, 66))
    d.text((40, 300), "Meridian  ACS recovery", font=SANS(24), fill=(150, 165, 180))
    save(im, "notebook")


if __name__ == "__main__":
    for c in CARDS:
        card(*c)
    notebook_cover()
    os.makedirs(OUT, exist_ok=True)
    scope()
    scope_flip()
    siggen()
    bode()
    stepplot()
    telemetry("telemetry_att", [
        ("ATTITUDE ERROR", "112.4 deg", (255, 120, 90), lambda t: 0.5 + 0.4 * math.sin(6 * t)),
        ("BODY RATE YAW", "2.00 deg/s", (255, 120, 90), lambda t: 0.75),
        ("COURSE ERROR", "+0.41 mrad", (255, 190, 80), lambda t: 0.2 + 0.6 * t),
        ("PROPELLANT", "64.0 %", (120, 220, 255), lambda t: 0.8 - 0.1 * t),
    ])
    telemetry("telemetry_pwr", [
        ("REACTOR OUTPUT", "18 % EMERG", (255, 190, 80), lambda t: 0.2),
        ("BUS VOLTAGE", "24.1 V", (120, 220, 140), lambda t: 0.6),
        ("DRIVE THRUST", "OFF-AXIS", (255, 120, 90), lambda t: 0.5 + 0.35 * math.sin(12 * t)),
        ("WHEEL SPEEDS", "0 / 0 / 0", (120, 220, 255), lambda t: 0.1),
    ])
    gyro()
    rcs()
    terminal("docs", ["MERIDIAN DOC SYSTEM v3.1", "", "> search pointing spec", "  ACS-SPEC-004 rev F", "  3.2 Pointing accuracy", "  3.3 Settling time", "  3.4 Overshoot", "> open 3.2_"], crack=True)
    terminal("serial", ["acs> status", "build ACS-2207 (backup)", "bank2 CRC FAIL", "acs> set rate 50", "acs> flash ACS-2208", "  erasing..... ok", "  writing....", "_"], fg=(120, 255, 140), bg=(4, 12, 6))
    terminal("vesta", ["VESTA//LOG", "cargo vehicle: DOCKED", "status: NOMINAL", "", "corr: 0x3E 0x3E 0x3E"], fg=(150, 200, 255), bg=(4, 8, 18))
    model_fit()
    psu("psu_a", "12.0", (255, 60, 50))
    psu("psu_b", "0.85", (90, 255, 120))
    psu("psu_c", "28.0", (255, 180, 60))
    logic()
    testpc()
    antenna()
    whiteboard()
    sticky("sticky_a", "check\nsign\nconv!", (250, 230, 110))
    sticky("sticky_b", "spec 3.3\nts < 60 s", (160, 220, 250))
    stars("stars")
    stars("stars_ring", with_ring, seed=12)
    stars("stars_radiator", with_radiator, seed=13)
    stars("stars_dish", with_dish, seed=14)
    stars("stars_target", with_target, w=2048, h=2048, density=3200, seed=15)
    print("textures written to", OUT)
