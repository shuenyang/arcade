# Room art (Blender)

Build scripts for the room renders. The rooms are built from the Kenney Modular Space Kit (CC0) plus simple
modelled props. The kit is not in git: download it from https://kenney.nl/assets/modular-space-kit and unzip it to
`lib/kenney_modular-space-kit_1.0` at the arcade root (only `Models/GLB format` is used).

In Blender's Python console (or through the Blender MCP), with `ART` set to this folder:

```python
ART = r"<arcade>/control-room/art/blender"
for f in ["build_shell.py", "build_props.py", "render_all.py"]:
    exec(open(f"{ART}/{f}").read())
```

`render_all.py` writes PNGs to `out/final/`; convert them to `assets/rooms/<room>_<face>.webp`
(1400 × 1400, WebP quality 82). It also returns `rects`: each hotspot's screen rectangle in
percent, measured from the 3D objects, ready to paste into `content/rooms/sleep.js`.

## Conventions

- The room is a near-cube 8 × 8 × 8.5 kit units centred on the camera; the camera has a 108° FOV, so
  the far wall fills 14–86 % of the frame like the placeholder drawing.
- The game's axes (x fore, y starboard, z zenith, screen right = up × front) are left-handed. Props are
  placed in game coordinates and `mirror_y()` flips the built scene into Blender's right-handed space.
  Text is not mirrored: `face_rot()` turns it to face the camera.
- The kit's gate door is animated; `build_props.py` clears that and poses it closed.

## Other rooms (room kit)

Every room after the sleep bay uses `room_kit.py`: a shell with kit gates in any face (`open` hatches get a lit
passage, `sealed` ones a closed door), and helpers that place props in **face-local** coordinates (x right, y up
in that face's image, depth from the wall), so the left-handed game frame is handled in one place.

1. `python textures.py` (plain Python with Pillow) draws the screen, whiteboard and porthole images into `textures/`.
2. In Blender: `ROOM = "node"; exec(open(f"{ART}/run_room.py").read())`. It renders `out/<room>/<room>_<face>.png`
   and returns the hotspot rectangles (also saved as `out/<room>/rects.json`). Set `PCT = 36; SAMPLES = 16` for
   a quick test.
3. `python to_webp.py <room>` writes `assets/rooms/<room>_<face>.webp`; set `image` on each face and paste the rects.

One file per room in `rooms/`: `HATCHES`, `build()` and `HOTSPOTS` (hotspot id → face and the objects it covers).
