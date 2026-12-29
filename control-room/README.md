# Control Room (prototype)

A point-and-click escape room on a tumbling space station. To get out, the player does the work of a
control systems engineer: diagnose, detumble, write requirements, identify the plant, design and analyse
a controller, implement it, test it, and close the loop. Work in progress. It is not linked from the
gallery yet and is marked `noindex`.

## Navigation

The station has no gravity, so every room is a box with six faces (four walls, ceiling and floor) and
there is no fixed up.

- <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> (or the arrow buttons) turn 90°.
- <kbd>R</kbd> rolls the view 90° clockwise, <kbd>Shift</kbd>+<kbd>R</kbd> counter-clockwise (or the roll buttons).
- Click an object to see a close-up; <kbd>Esc</kbd>, <kbd>Backspace</kbd> or the back button leaves it.
- Click a hatch to float through it. You keep facing the way you were going.
- Select an item in the inventory, then click where to use it.

## The station

Eight rooms, joined as in the [3D plan](https://claude.ai/artifact/J798wzEFki2eL9mdpSUCZ7):

```
                    lab (+Z)
                       |
 service - avionics - node - control - bridge     (spine along X, fore = +X)
              |       /  \
             sim   sleep  archive                 (sleep +Y, archive -Y; cargo port -Z, empty)
```

Only the sleep bay is locked (badge, locker, note, keypad code). The other hatches are open until their
puzzles exist; equipment shows a "(Puzzle comes later.)" line.

## Run

From the arcade root: `python -m http.server`, then open http://localhost:8000/control-room/.

- `?debug` outlines every hotspot and shows view ids, even over finished art.
- `?room=<id>` jumps to a room (`sleep`, `node`, `archive`, `lab`, `control`, `avionics`, `sim`, `bridge`).
- `?zoom=<id>` jumps to a close-up, e.g. `?zoom=keypad`.
- **Restart** (top bar) clears saved progress.

Tests (from the arcade root): `node --test`. `test/control-room.test.mjs` checks the orientation math
(all 24 orientations), the content (broken references, hatches that do not line up in space, rooms no
hatch reaches), and plays the game: escapes the sleep bay and visits every room.

## Layout

```
index.html, style.css, game.js   page, scene styles, entry point
engine/orient.js    the six faces, turning, rolling, and how far to rotate each face's image
engine/world.js     pure game logic: room, orientation, close-ups, flags, inventory; validateContent()
engine/render.js    draws the view as DOM, including the placeholder perspective drawing
engine/save.js      progress in localStorage
content/index.js    puts the game together (format documented at the top of the file)
content/rooms/      one file per room: its six faces and its close-ups
content/items.js    inventory items
content/helpers.js  hatch(), thing(), station() builders
puzzles/logic.js    answer checks per puzzle type (pure, testable)
puzzles/ui.js       puzzle interfaces per type (browser)
puzzles/keypad/     logic.js + ui.js
```

## Art

Until a face has an `image`, the game draws a one-point-perspective placeholder: the face you look at
as the far wall, the four neighbouring faces receding around it (labelled), and the face's
`placeholder` text as the art brief.

- Render each face **square** (1400 × 1400) with a one-point perspective: camera in the middle of the
  room, looking straight at the face.
- Walls are drawn with **zenith up**; the ceiling with aft up, the floor with fore up (`CANONICAL_UP` in
  `engine/orient.js`). The game rotates the image when the player rolls.
- Name files `assets/rooms/<room>_<face>.webp` (e.g. `sleep_+y.webp`) and set `image` on the face.
- Run with `?debug` to line the hotspot rectangles up with the art. Rectangles are percentages of the
  unrotated image, so they hold at every size and roll.
- Close-ups are drawn upright and never rotate.
- The sleep bay faces are done (`art/blender/` builds and renders them from the Kenney Modular Space Kit
  in `lib/`); close-ups and the other rooms are still placeholders.

## Adding a puzzle type

Add `puzzles/<type>/logic.js` (`check(params, answer)`) and `ui.js` (`mount(container, params, { submit })`),
register them in `puzzles/logic.js` and `puzzles/ui.js`, and put any physics in a pure `plant.js` beside
them with its own tests, like the arcade's `physics.js` files.
