# arcade

Small space minigames, one button each, built on real flight dynamics. The idea came from the
[MATLAB One-Button Game Mini Hack](https://www.mathworks.com/matlabcentral/communitycontests/contests/10/entries)
(November 2026), where I wrote the first four in MATLAB. This repository rebuilds them for the
browser, and I plan to add more space-related minigames over time.

Each game card in the gallery links to its original MATLAB Central entry.

**Play:** https://shuenyang.github.io/arcade/ (once GitHub Pages is enabled for this repository)

| Game | One button does | Physics |
| --- | --- | --- |
| [Lunar Lander – Tap to Burn](lunar-lander/) | Tap toggles the engine | 1-D descent, lunar gravity, rocket-equation mass loss, first-order engine spool lag (semi-implicit Euler, 5 ms) |
| [Orbital Rendezvous](orbital-rendezvous/) | Tap starts and cuts a burn; burns alternate retro/prograde | Planar two-body problem in canonical units, velocity-aligned thrust, RK4 |
| [Single-Wheel Detumble](rw-detumble/) | Hold spins the reaction wheel; holds alternate direction | Body + wheel angular-momentum exchange, disturbance torque, delayed noisy gyro (Euler, 20 ms) |
| [Single-Wheel Target Tracking](rw-tracking/) | Same as Detumble | Same body + wheel, pointing at a ground station passing below (Euler, 50 ms) |
| [Coriolis Catch](coriolis/) | Hold winds up a throw, release throws (the aim sweeps by itself) | Throws on a spinning station (exact: straight line in the inertial frame, rotated into the crew frame); ballistic shots over a spinning spherical Earth (two-body RK4, 2 s) |

Coriolis Catch has no MATLAB original: it was written for the browser from the start. It shows the
rotating and inertial views of every throw side by side, and stacks them on tall (phone) screens.
`coriolis/?level=N` jumps to level N for practice (no best score is kept then).

Every game works with Space, Enter, a mouse click or a touch. Best scores are kept in the
browser's `localStorage`.

## Run locally

ES modules don't load from `file://`, so serve the repository root:

```sh
python -m http.server
```

Then open http://localhost:8000/ (or a game directly, e.g. http://localhost:8000/lunar-lander/).

There is no build step and no dependencies: plain HTML, Canvas 2D and native ES modules.

## Fidelity to the MATLAB originals

The originals are in [`matlab/`](matlab/), stored as `.txt` exactly as submitted. Each port keeps
the original integrator, timestep, operation order and every constant (including rounded literals),
and runs on the same fixed 30 Hz frame as the contest harness. Each `physics.js` is pure and lists
every constant in `PARAMS` with its units and MATLAB variable name.

Each game is checked frame by frame against the MATLAB entry:

1. In MATLAB, run the logging scripts. They execute the **unmodified** original `update` function
   with scripted inputs and write reference trajectories to `test/fixtures/`:

   ```matlab
   run('matlab/log_trajectory_lunar_lander.m')
   run('matlab/log_trajectory_orbital_rendezvous.m')
   run('matlab/log_trajectory_rw_detumble.m')
   run('matlab/log_trajectory_rw_tracking.m')
   ```

2. Replay them through the JS physics (Node 18+, built-in test runner, no packages):

   ```sh
   node --test
   ```

   Every state variable must match within 1e-9 (relative and absolute). A game whose fixtures are
   missing is skipped with a message. `test/sanity.test.mjs` adds MATLAB-free checks against
   closed-form results (free fall, spool-up fuel use, energy and momentum conservation).
   `test/coriolis.test.mjs` checks Coriolis Catch the same way (crew-frame path against the
   Coriolis + centrifugal equation, RK4 range against the free-flight range equation) and proves
   every level is winnable within the controls while aiming straight at the target misses.

Deliberate differences from the originals: best scores persist across sessions; random starting
conditions use a seeded generator instead of MATLAB's `rand`; and in the wheel games a press and
release within the same frame stops the motor instead of latching it on.

## Layout

```
index.html            gallery: one-button games, escape room teaser (coming soon)
img/escape-room/      blurred teaser images for the gallery
common/               loop, one-button input, HiDPI canvas, text, storage, RNGs, MATLAB helpers
lunar-lander/         physics.js, game.js, index.html
orbital-rendezvous/   physics.js, game.js, index.html
rw-detumble/          physics.js, scene.js (shared satellite renderer), game.js, index.html
rw-tracking/          physics.js, game.js, index.html
coriolis/             physics.js, levels.js, game.js, index.html (no MATLAB original)
matlab/               original entries + log_trajectory_*.m
test/                 compare.test.mjs, sanity.test.mjs, coriolis.test.mjs, fixtures/
```
