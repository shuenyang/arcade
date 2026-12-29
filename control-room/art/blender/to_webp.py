# Convert one room's renders to game assets: python to_webp.py <room>
import os, sys
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__))
room = sys.argv[1]
src = os.path.join(here, "out", room)
dst = os.path.join(here, "..", "..", "assets", "rooms")
os.makedirs(dst, exist_ok=True)
for f in sorted(os.listdir(src)):
    if f.endswith(".png"):
        Image.open(os.path.join(src, f)).convert("RGB").save(os.path.join(dst, f[:-4] + ".webp"), "WEBP", quality=82, method=6)
        print(f[:-4] + ".webp")
