// Coriolis Catch has no MATLAB original, so instead of fixtures these tests
// check the physics against closed-form results and check that every level
// is winnable within the controls, and that aiming straight at the target
// is not enough.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import * as C from '../coriolis/physics.js';
import { LEVELS } from '../coriolis/levels.js';

const P = C.PARAMS;
const D = Math.PI / 180;

test('station: crew-frame path obeys a = -2 w x v + w^2 r (Coriolis + centrifugal)', () => {
  const level = LEVELS.find((l) => l.name === 'ACROSS THE RING');
  const th = C.throwBall(level, 0.4, 15);
  const w = th.omega;
  const h = 1e-3;
  for (const t of [0.3, 1.1, 2.0, 3.4]) {
    const [x0, y0] = C.ballRotating(th, t - h);
    const [x1, y1] = C.ballRotating(th, t);
    const [x2, y2] = C.ballRotating(th, t + h);
    const vx = (x2 - x0) / (2 * h);
    const vy = (y2 - y0) / (2 * h);
    const ax = (x2 - 2 * x1 + x0) / (h * h);
    const ay = (y2 - 2 * y1 + y0) / (h * h);
    // -2 w z x v = (2 w vy, -2 w vx);  centrifugal = w^2 r
    assert.ok(Math.abs(ax - (2 * w * vy + w * w * x1)) < 1e-4, `ax at t=${t}`);
    assert.ok(Math.abs(ay - (-2 * w * vx + w * w * y1)) < 1e-4, `ay at t=${t}`);
  }
});

test('station: the throw adds the floor velocity, and the ball ends at hand height', () => {
  const level = LEVELS.find((l) => l.name === 'TO THE HUB');
  const th = C.throwBall(level, 0, 10);
  const floor = th.omega * (P.R - P.hand);
  assert.ok(Math.abs(th.v[0] - floor) < 1e-12); // thrower at the bottom moves +x
  assert.ok(Math.abs(th.v[1] - 10) < 1e-12); //   aimed straight up at the hub
  const end = C.ballInertial(th, th.tEnd);
  assert.ok(Math.abs(Math.hypot(...end) - (P.R - P.hand)) < 1e-9);
});

test('station: spin rate gives the requested floor gravity', () => {
  for (const g of [0.2, 0.3, 1]) {
    const w = C.spinRate(g);
    assert.ok(Math.abs(w * w * P.R - g * P.g0) < 1e-12);
  }
});

test('Earth: non-rotating RK4 range matches the free-flight range equation', () => {
  const site = C.geo(10, 20);
  for (const v of [3000, 5000, 6500]) {
    const f = C.fly(C.launchState(site, 0.7, v, false));
    const psi = C.arcAngle(site, f.rImp.map((x) => x / P.RE));
    const expect = C.naiveRange(v);
    assert.ok(Math.abs(psi - expect) * P.RE < 2e3, `v=${v}: ${(psi - expect) * P.RE} m`);
    assert.ok(Math.abs(C.naiveSpeed(expect) - v) < 1e-6);
  }
});

test('Earth: RK4 conserves energy and angular momentum over a flight', () => {
  const s0 = C.launchState(C.geo(45, 0), 1.2, 6000);
  let { r, v } = s0;
  const energy = (r, v) => (v[0] ** 2 + v[1] ** 2 + v[2] ** 2) / 2 - P.mu / Math.hypot(...r);
  const hz = (r, v) => r[0] * v[1] - r[1] * v[0];
  const e0 = energy(r, v);
  const h0 = hz(r, v);
  for (let k = 0; k < 900; k++) ({ r, v } = C.rk4(r, v, P.h, P.mu));
  assert.ok(Math.abs((energy(r, v) - e0) / e0) < 1e-9);
  assert.ok(Math.abs((hz(r, v) - h0) / h0) < 1e-9);
});

test('Earth: rotation adds omega x r at launch (465 m/s east at the equator)', () => {
  const a = C.launchState(C.geo(0, 0), 0, 0, true);
  assert.ok(Math.abs(a.v[1] - P.omegaE * P.RE) < 1e-9);
  assert.ok(Math.abs(a.v[1] - 464.6) < 0.1);
});

// ---- levels: winnable, and the naive throw misses

function stationGrid(level) {
  const hits = [];
  for (let i = 0; i <= 140; i++) {
    for (let j = 0; j <= 100; j++) {
      const off = -P.aimSpan + (2 * P.aimSpan * i) / 140;
      const v = P.vMin + ((P.vMax - P.vMin) * j) / 100;
      if (C.throwBall(level, off, v).outcome === 'catch') hits.push([off, v]);
    }
  }
  return hits;
}

for (const level of LEVELS.filter((l) => l.kind === 'station')) {
  test(`station level ${level.name}: winnable, and aiming straight at the target misses`, () => {
    const hits = stationGrid(level);
    assert.ok(hits.length >= 15, `only ${hits.length} winning grid points`);
    const sol = C.solveStation(level);
    assert.equal(C.throwBall(level, sol.offset, sol.speed).outcome, 'catch');
    for (let v = P.vMin; v <= P.vMax; v += 0.5) {
      assert.notEqual(C.throwBall(level, 0, v).outcome, 'catch', `straight throw at ${v} m/s is caught`);
    }
  });
}

for (const level of LEVELS.filter((l) => l.kind === 'earth')) {
  test(`Earth level ${level.name}: winnable, and the non-rotating solution misses`, () => {
    assert.equal(C.fire(level, 0, 1).outcome, 'miss');
    let hits = 0;
    for (let i = 0; i <= 40; i++) {
      for (let j = 0; j <= 32; j++) {
        const dAz = -P.earthAimSpan + (2 * P.earthAimSpan * i) / 40;
        const k = P.kMin + ((P.kMax - P.kMin) * j) / 32;
        if (C.fire(level, dAz, k).outcome === 'catch') hits++;
      }
    }
    assert.ok(hits >= 4, `only ${hits} winning grid points`);
    const sol = C.solveEarth(level);
    assert.ok(Math.abs(sol.dAz) <= P.earthAimSpan && sol.k >= P.kMin && sol.k <= P.kMax, 'solution inside the controls');
    assert.ok(C.fire(level, sol.dAz, sol.k).miss < 5e3, 'coach solution lands within 5 km');
  });
}
