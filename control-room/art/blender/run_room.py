# Build and render one room. In Blender, with ART set to this folder:
#   ROOM = "node"; exec(open(f"{ART}/run_room.py").read())
# Optional: PCT (resolution %, default 100), SAMPLES (default 96), FACES (list).
import os

exec(open(os.path.join(ART, "room_kit.py")).read())
exec(open(os.path.join(ART, "rooms", ROOM + ".py")).read())
result = build_and_render(
    ROOM,
    build,
    HOTSPOTS,
    faces=globals().get("FACES", ["+x", "-x", "+y", "-y", "+z", "-z"]),
    pct=globals().get("PCT", 100),
    samples=globals().get("SAMPLES", 96),
)
