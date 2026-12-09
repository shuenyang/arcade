// JS-only checks that need no MATLAB fixtures: shared helpers against known
// MATLAB values, and physics against closed-form results.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { MatlabTwister, mulberry32 } from '../common/random.js';
import { mod, mround, sprintf } from '../common/matlab.js';
import * as lander from '../lunar-lander/physics.js';

test('MatlabTwister reproduces MATLAB rand', () => {
  // >> rng(0); rand   -> 0.8147236863931789  (seed 0 maps to 5489)
  assert.equal(new MatlabTwister(0).rand(), 0.8147236863931789);
  // >> rng(7); rand(1,3)  (cross-checked against numpy RandomState(7))
  const r = new MatlabTwister(7);
  assert.deepEqual([r.rand(), r.rand(), r.rand()], [0.07630828937395717, 0.7799187922401146, 0.4384092314408935]);
});

test('mulberry32 is deterministic', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  for (let i = 0; i < 100; i++) assert.equal(a(), b());
});

test('MATLAB-semantics helpers', () => {
  assert.equal(mround(2.5), 3);
  assert.equal(mround(-2.5), -3);
  assert.equal(mod(-1, 4), 3);
  assert.equal(mod(5, 4), 1);
  assert.equal(sprintf('ALT %6.1f m', 12.345), 'ALT   12.3 m');
  assert.equal(sprintf('%+6.2f|%d|%s|%.0f', 1.5, 2.5, 'x', 7.4), ' +1.50|3|x|7');
});

test('lander: free fall matches the semi-implicit Euler closed form', () => {
  // With T = 0: v_k = v0 - g h k, y_k = y0 + h * sum_{j=1..k} v_j
  const P = lander.PARAMS;
  let s = lander.initialState();
  for (let i = 0; i < 300; i++) s = lander.step(s, { pressed: false }, P.dt); // 10 s
  // Substeps actually taken: 10 s / 0.005 s = 2000 minus what the accumulator
  // still holds (floating-point rounding of 1/30 leaves ~1 substep pending).
  const k = Math.round((300 * P.dt - s.acc) / P.h);
  assert.ok(k === 1999 || k === 2000);
  const v = P.V0 - P.g * P.h * k;
  const y = P.Y0 + P.h * (k * P.V0 - P.g * P.h * (k * (k + 1)) / 2);
  assert.ok(Math.abs(s.v - v) < 1e-9, `v ${s.v} vs ${v}`);
  assert.ok(Math.abs(s.y - y) < 1e-8, `y ${s.y} vs ${y}`);
  assert.equal(s.F, P.F0);
});

test('lander: propellant use follows first-order spool-up and mdot = T/(Isp g0)', () => {
  // Engine on at t = 0 with lag tau: integral of T = Tmx (t - tau (1 - e^(-t/tau))).
  const P = lander.PARAMS;
  let s = lander.step(lander.initialState(), { pressed: true }, P.dt);
  for (let i = 1; i < 90; i++) s = lander.step(s, { pressed: false }, P.dt);
  const t = 90 * P.dt; // 3 s (substeps: 600 exactly, up to accumulator rounding)
  const expected = (P.Tmx * (t - P.tau * (1 - Math.exp(-t / P.tau)))) / (P.Isp * P.g0);
  const used = P.F0 - s.F;
  assert.ok(s.eng && s.T > 0.99 * P.Tmx, 'engine spooled up');
  // Explicit-Euler lag + one-substep accumulator slack: agree to 0.5 %
  assert.ok(Math.abs(used - expected) / expected < 5e-3, `used ${used} kg, expected ${expected} kg`);
});

test('lander: no taps -> crash; scripted suicide burn -> perfect landing', () => {
  const P = lander.PARAMS;
  const run = (taps) => {
    let s = lander.initialState();
    for (let k = 1; !s.done && k < 20000; k++) s = lander.step(s, { pressed: taps.includes(k) }, P.dt);
    return { s, ...lander.outcome(s) };
  };
  const crash = run([]);
  assert.equal(crash.rating, 'CRASHED');
  assert.equal(crash.score, 0);
  assert.ok(crash.s.crash);
  const good = run([30, 75, 478, 889]);
  assert.equal(good.rating, '* PERFECT TOUCHDOWN *');
  assert.ok(good.score > 2000);
});

// ---------------------------------------------------------------- orbital rendezvous
import * as orbital from '../orbital-rendezvous/physics.js';

const ORB_PH0 = orbital.PARAMS.c0 + (Math.PI / 180) * 40;
function orbitalRun(taps, maxFrames = 10000) {
  const P = orbital.PARAMS;
  let s = orbital.initialState({ ph0: ORB_PH0 });
  let k = 0;
  while (!s.done && k < maxFrames) {
    k++;
    s = orbital.step(s, { pressed: taps.includes(k) }, P.dt);
  }
  return { s, k };
}

test('orbital: coasting conserves energy and angular momentum (RK4, h = 2e-3)', () => {
  const P = orbital.PARAMS;
  let s = orbital.initialState({ ph0: ORB_PH0 });
  const inv = (st) => {
    const [x, y, vx, vy] = st.s;
    return { E: (vx * vx + vy * vy) / 2 - 1 / Math.hypot(x, y), H: x * vy - y * vx };
  };
  const a = inv(s);
  for (let i = 0; i < 240; i++) s = orbital.step(s, { pressed: false }, P.dt); // ~1 orbit
  const b = inv(s);
  assert.ok(Math.abs(b.E - a.E) < 1e-12, `dE ${b.E - a.E}`);
  assert.ok(Math.abs(b.H - a.H) < 1e-12, `dH ${b.H - a.H}`);
  // Circular target orbit: the chaser stays at r = 1 and keeps its 40 deg lag
  assert.ok(Math.abs(Math.hypot(s.s[0], s.s[1]) - 1) < 1e-12);
  assert.ok(Math.abs(orbital.elements(s).lead - 40) < 1e-9);
});

test('orbital: delta-v used = aT x canonical burn time', () => {
  const P = orbital.PARAMS;
  let s = orbital.initialState({ ph0: ORB_PH0 });
  s = orbital.step(s, { pressed: true }, P.dt);
  const t0 = s.t - (s.dvU / P.aT); // burn started at the beginning of this frame
  for (let i = 0; i < 9; i++) s = orbital.step(s, { pressed: false }, P.dt);
  const tb = s.t - t0; // burn time; the cut frame below coasts
  s = orbital.step(s, { pressed: true }, P.dt); // cut
  assert.equal(s.on, 0);
  assert.equal(s.nx, 1); // next burn is prograde
  assert.ok(Math.abs(s.dvU - P.aT * tb) < 1e-12, `dvU ${s.dvU} vs ${P.aT * tb}`);
  // retro burn lowers the orbit: semi-major axis < 1, positive phase gain
  assert.ok(orbital.elements(s).sma < 1 && orbital.elements(s).gain > 0);
});

test('orbital: scripted phasing reaches the docking gate', () => {
  const { s } = orbitalRun([30, 50, 1228, 1246]);
  assert.equal(s.res, orbital.RESULT.win);
  assert.ok(s.dR < orbital.PARAMS.gR && s.dV < orbital.PARAMS.gV);
});

test('orbital: budget auto-cut, then a tap with an empty budget only flips direction', () => {
  const P = orbital.PARAMS;
  let s = orbital.initialState({ ph0: ORB_PH0 });
  let k = 0;
  let cutFrame = null;
  while (k < 257) {
    k++;
    const was = s.on;
    s = orbital.step(s, { pressed: k === 30 }, P.dt);
    if (was && !s.on && cutFrame === null) cutFrame = k;
  }
  assert.ok(cutFrame !== null, 'auto-cut happened');
  assert.ok(s.dvU >= P.DVb && s.nx === 1);
  const before = s.dvU;
  s = orbital.step(s, { pressed: true }, P.dt);
  assert.equal(s.on, 0);
  assert.equal(s.nx, -1);
  assert.equal(s.dvU, before);
  const end = orbitalRun([30, 258]).s;
  assert.equal(end.res, orbital.RESULT.burn);
});

test('orbital: no input -> out of time after 20 orbits', () => {
  const { s } = orbitalRun([]);
  assert.equal(s.res, orbital.RESULT.time);
  assert.ok(s.t > orbital.PARAMS.Tlim);
});
