// Replays the MATLAB reference trajectories (test/fixtures/*.csv, written by
// matlab/log_trajectory_<game>.m) through the JS physics and checks every
// state variable, frame by frame.
//
// Tolerance: |js - matlab| <= RTOL*|matlab| + ATOL with RTOL = ATOL = 1e-9.
// Justification: both sides run the same integrator, the same step and the
// same operation order in IEEE double precision. For the lander only
// + - * / floor max are involved, which are correctly rounded in both
// languages, so the expected difference is exactly 0; 1e-9 is a margin that
// still catches any modelling or ordering error (those show up at >= 1e-6
// within a few steps). Games that use sin/cos/sqrt may differ by ~1 ulp per
// call between MATLAB's libm and V8's; over ~1e4 steps that stays far below
// 1e-9. ATOL guards variables that pass through zero. Discrete variables
// (engine flag, phase) must match exactly.
//
// A missing fixture skips that game with a message instead of failing.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import * as lander from '../lunar-lander/physics.js';
import * as orbital from '../orbital-rendezvous/physics.js';
import * as detumble from '../rw-detumble/physics.js';
import * as tracking from '../rw-tracking/physics.js';

const RTOL = 1e-9;
const ATOL = 1e-9;
const FIXTURES = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');

function readCsv(path) {
  const lines = readFileSync(path, 'utf8').trim().split(/\r?\n/);
  const cols = lines[0].split(',').map((c) => c.trim());
  return lines.slice(1).map((line) => {
    const vals = line.split(',').map(Number);
    return Object.fromEntries(cols.map((c, i) => [c, vals[i]]));
  });
}

function fixturesFor(prefix) {
  if (!existsSync(FIXTURES)) return [];
  return readdirSync(FIXTURES)
    .filter((f) => f === `${prefix}.csv` || (f.startsWith(`${prefix}--`) && f.endsWith('.csv')))
    .sort();
}

function close(js, ml) {
  return Math.abs(js - ml) <= RTOL * Math.abs(ml) + ATOL;
}

/**
 * Each game: fixture prefix, the MATLAB script that generates it, and how to
 * replay a fixture. replay(rows) yields, per row, [continuous, discrete]
 * pairs of {name: [jsValue, matlabValue]}.
 */
const GAMES = [
  {
    prefix: 'lunar-lander',
    script: 'matlab/log_trajectory_lunar_lander.m',
    *replay(rows) {
      const P = lander.PARAMS;
      let s = lander.initialState();
      for (const r of rows) {
        if (r.frame > 0) s = lander.step(s, { pressed: r.input === 1 }, P.dt);
        yield {
          row: r,
          cont: { y: [s.y, r.y], v: [s.v, r.v], F: [s.F, r.F], T: [s.T, r.T], acc: [s.acc, r.acc] },
          disc: { eng: [Number(s.eng), r.eng], st: [s.done ? 2 : 1, r.st] },
        };
      }
    },
  },
  {
    // RK4 dynamics use only + - * / sqrt and pow(r,3); sqrt is correctly
    // rounded everywhere, pow and MATLAB's BLAS norm can differ by ~1 ulp.
    // Kepler-orbit errors grow ~linearly (along-track), so ~6e4 steps stay
    // around 1e-12, well inside 1e-9.
    prefix: 'orbital-rendezvous',
    script: 'matlab/log_trajectory_orbital_rendezvous.m',
    *replay(rows) {
      const P = orbital.PARAMS;
      let s = orbital.initialState({ ph0: rows[0].ph0 });
      for (const r of rows) {
        if (r.frame > 0) s = orbital.step(s, { pressed: r.input === 1 }, P.dt);
        yield {
          row: r,
          cont: {
            x: [s.s[0], r.x], y: [s.s[1], r.y], vx: [s.s[2], r.vx], vy: [s.s[3], r.vy],
            tc: [s.t, r.tc], dvU: [s.dvU, r.dvU], acc: [s.acc, r.acc], dR: [s.dR, r.dR], dV: [s.dV, r.dV],
          },
          disc: { on: [s.on, r.on], d: [s.d, r.d], nx: [s.nx, r.nx], u: [s.u, r.u], st: [s.done ? 2 : 1, r.st] },
        };
      }
    },
  },
  {
    // Euler with + - * / and sin(t/20) in the disturbance (~1 ulp between
    // libms, scaled by dq*h/I ~ 1e-6, so ~1e-22 per step). The gyro noise is
    // replayed from the fixture's `noise` column (the exact randn sample).
    prefix: 'rw-detumble',
    script: 'matlab/log_trajectory_rw_detumble.m',
    *replay(rows) {
      const P = detumble.PARAMS;
      const r0 = rows[0];
      let s = detumble.initialState({ w: r0.w, be: r0.be, dq: r0.dq });
      for (const r of rows) {
        if (r.frame > 0) {
          s = detumble.step(s, { pressed: r.press === 1, released: r.release === 1, noise: r.noise }, P.dt);
        }
        yield {
          row: r,
          cont: {
            w: [s.w, r.w], Wr: [s.Wr, r.Wr], be: [s.be, r.be], tc: [s.t, r.tc], wv: [s.wv, r.wv],
            wm: [s.wm, r.wm], k: [s.k, r.k], acc: [s.acc, r.acc], hd: [s.hd, r.hd],
          },
          disc: {
            on: [s.on, r.on], d: [s.d, r.d], nx: [s.nx, r.nx], st: [s.done ? 2 : 1, r.st], win: [Number(s.win), r.win],
          },
        };
      }
    },
  },
  {
    // Body/wheel update is + - * / only; atan2/sin/cos/mod enter only the
    // pointing error (lock condition) and the displayed target rate.
    prefix: 'rw-tracking',
    script: 'matlab/log_trajectory_rw_tracking.m',
    *replay(rows) {
      const P = tracking.PARAMS;
      let s = tracking.initialState({ be: rows[0].be });
      for (const r of rows) {
        if (r.frame > 0) s = tracking.step(s, { pressed: r.press === 1, released: r.release === 1 }, P.dt);
        yield {
          row: r,
          cont: {
            w: [s.w, r.w], Wr: [s.Wr, r.Wr], be: [s.be, r.be], tc: [s.t, r.tc], wv: [s.wv, r.wv],
            L0: [s.L0, r.L0], lk: [s.lk, r.lk], ar: [s.ar, r.ar], er: [s.er, r.er], acc: [s.acc, r.acc],
          },
          disc: {
            on: [s.on, r.on], d: [s.d, r.d], nx: [s.nx, r.nx], st: [s.done ? 2 : 1, r.st], win: [Number(s.win), r.win],
          },
        };
      }
    },
  },
];

for (const game of GAMES) {
  const files = fixturesFor(game.prefix);
  if (files.length === 0) {
    test(`${game.prefix}: matches MATLAB`, {
      skip: `no fixture test/fixtures/${game.prefix}.csv - run ${game.script} in MATLAB to create it`,
    }, () => {});
    continue;
  }
  for (const file of files) {
    test(`${file}: JS physics matches MATLAB (rtol ${RTOL}, atol ${ATOL})`, () => {
      const rows = readCsv(join(FIXTURES, file));
      assert.ok(rows.length > 1, 'fixture has no data rows');
      let worst = { err: 0 };
      let n = 0;
      for (const { row, cont, disc } of game.replay(rows)) {
        n++;
        for (const [name, [js, ml]] of Object.entries(disc)) {
          assert.equal(js, ml, `frame ${row.frame} (t=${row.t}): ${name} js=${js} matlab=${ml}`);
        }
        for (const [name, [js, ml]] of Object.entries(cont)) {
          const err = Math.abs(js - ml);
          if (err > worst.err) worst = { err, name, frame: row.frame };
          assert.ok(
            close(js, ml),
            `frame ${row.frame} (t=${row.t}): ${name} js=${js} matlab=${ml} |diff|=${err}`,
          );
        }
      }
      assert.equal(n, rows.length);
      const w = worst.err === 0 ? 'bit-identical' : `worst |diff| ${worst.err} (${worst.name}, frame ${worst.frame})`;
      console.log(`  ${file}: ${rows.length} frames, ${w}`);
    });
  }
}
