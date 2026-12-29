# Contact sheet of one room's renders: python sheet.py <room> <out.png>
import sys, os
from PIL import Image, ImageDraw
room, out = sys.argv[1], sys.argv[2]
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out", room)
fs = sorted(f for f in os.listdir(d) if f.endswith(".png"))
sheet = Image.new("RGB", (3 * 480, ((len(fs) + 2) // 3) * 480))
dr = ImageDraw.Draw(sheet)
for i, f in enumerate(fs):
    sheet.paste(Image.open(os.path.join(d, f)).convert("RGB").resize((480, 480)), ((i % 3) * 480, (i // 3) * 480))
    dr.text(((i % 3) * 480 + 8, (i // 3) * 480 + 6), f, fill=(255, 255, 0))
sheet.save(out)
