// Orbital Rendezvous: flight physics.
//
// Port of updateState() (flight branch), newGame(), tgt() and fd() from
// matlab/Orbital Rendezvous.txt. Pure: no DOM, no Math.random, no rendering.
//
// Planar two-body problem in canonical units: length unit R0 = 7178 km
// (target orbit radius), mu = 1, so the circular target orbit has radius 1,
// speed 1 and period 2*pi. State s = [x, y, vx, vy] (y-up, inertial).
// Thrust is a constant acceleration aT along +/- the velocity unit vector
// (prograde / retrograde), integrated with classical RK4 at a fixed step.
//
// The original shares no physics with the lunar lander (only the
// tap-to-start / tap-to-cut idea), so this module stands alone.

import { mod } from '../common/matlab.js';

const R0 = 7178;//                       target orbit radius [km]          (S.R0)
const MU = 398600; //                     Earth GM [km^3/s^2] (literal in S.V0)
const V0 = Math.sqrt(MU / R0); //         circular speed at R0 [km/s]       (S.V0)

export const PARAMS = Object.freeze({
  R0,
  V0,
  Rp: 6378 / R0, //                       planet radius [R0]                (S.Rp)
  Ra: (6378 + 120) / R0, //               atmosphere interface, 120 km [R0] (S.Ra)
  aT: 0.055, //                           thrust acceleration [mu/R0^2], ~0.425 m/s^2 (S.aT)
  ts: (2 * Math.PI) / 8, //               canonical time per game second: 8 s/orbit (S.ts)
  DVb: 600 / (V0 * 1e3), //               delta-v budget, 600 m/s [V0]      (S.DVb)
  gR: 200 / R0, //                        rendezvous gate range, 200 km [R0] (S.gR)
  gV: 50 / (V0 * 1e3), //                 rendezvous gate rel. speed, 50 m/s [V0] (S.gV)
  h: 2e-3, //                             RK4 step [canonical time]         (S.h)
  Tlim: 20 * 2 * Math.PI, //              time limit: 20 orbits [canonical time] (S.Tlim)
  c0: -Math.PI / 2, //                    chaser start anomaly [rad]        (c0 in newGame)
  dt: 1 / 30, //                          harness frame time [s] (30 fps)
});

export const RESULT = Object.freeze({
  win: 'RENDEZVOUS - DOCKING GATE REACHED',
  burn: 'BURNED UP IN THE ATMOSPHERE',
  time: 'OUT OF TIME',
});

const deg2rad = (deg) => (Math.PI / 180) * deg; // MATLAB's deg2rad
const norm2 = (a, b) => Math.sqrt(a * a + b * b);

/** Station phase, range and relative speed for the current time (tgt). */
function withTarget(st, p) {
  const ph = st.ph0 + st.t;
  const c = Math.cos(ph);
  const s = Math.sin(ph);
  const [x, y, vx, vy] = st.s;
  st.ph = ph;
  st.dR = norm2(x - c, y - s);
  st.dV = norm2(vx + s, vy - c);
  return st;
}

/**
 * New round (newGame). The station starts 25..55 deg ahead of the chaser:
 * ph0 = c0 + deg2rad(25 + 30*r) with r the original's `rand` draw.
 * @param opts { r }   uniform draw in [0,1), or
 *             { ph0 } the initial station phase directly (fixtures log this)
 */
export function initialState(opts = {}, p = PARAMS) {
  const c0 = p.c0;
  const ph0 = opts.ph0 !== undefined ? opts.ph0 : c0 + deg2rad(25 + 30 * (opts.r ?? 0.5));
  return withTarget(
    {
      s: [Math.cos(c0), Math.sin(c0), -Math.sin(c0), Math.cos(c0)], // circular orbit at r = 1
      t: 0, //       canonical time                      (S.t)
      dvU: 0, //     delta-v used [V0]                   (S.dvU)
      nx: -1, //     direction of the next burn, -1 retro (S.nx)
      d: -1, //      direction of the current burn       (S.d)
      on: 0, //      engine on (0/1)                     (S.on)
      u: 0, //       thrust command applied this frame   (S.u)
      acc: 0, //     integrator time accumulator         (S.acc)
      bp: null, //   position where the last burn started (S.bp)
      ph0, //        station phase at t = 0              (S.ph0)
      ph: 0, dR: 0, dV: 0, // filled by withTarget       (S.ph, S.dR, S.dV)
      done: false, //                                    (st == 2)
      res: '', //    result text                         (S.res)
    },
    p,
  );
}

/** Two-body + thrust derivative (fd). */
function deriv(s, u, aT) {
  const [x, y, vx, vy] = s;
  const r3 = Math.pow(norm2(x, y), 3);
  const vn = norm2(vx, vy);
  const ua = u * aT;
  return [vx, vy, -x / r3 + (ua * vx) / vn, -y / r3 + (ua * vy) / vn];
}

// s + c*k, elementwise
const axpy = (s, c, k) => [s[0] + c * k[0], s[1] + c * k[1], s[2] + c * k[2], s[3] + c * k[3]];

/** One RK4 step, same operation order as the original. */
function rk4(s, u, aT, h) {
  const k1 = deriv(s, u, aT);
  const k2 = deriv(axpy(s, h / 2, k1), u, aT);
  const k3 = deriv(axpy(s, h / 2, k2), u, aT);
  const k4 = deriv(axpy(s, h, k3), u, aT);
  // s + h/6*(k1 + 2*k2 + 2*k3 + k4)
  const sum = [0, 1, 2, 3].map((i) => k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  return axpy(s, h / 6, sum);
}

/**
 * Advance one harness frame of flight.
 * @param input { pressed } - tap: start a burn (direction nx) or cut it
 * @param dt    frame time [s]; game time runs at ts canonical/s, 4x slower while burning
 */
export function step(state, input, dt, p = PARAMS) {
  if (state.done) return state;
  const S = { ...state };
  if (input.pressed) {
    if (S.on) { // tap: cut engine, alternate direction
      S.on = 0;
      S.nx = -S.nx;
    } else { //    tap: burn starts
      S.on = 1;
      S.d = S.nx;
      S.bp = [S.s[0], S.s[1]];
    }
  }
  if (S.on && S.dvU >= p.DVb) { // budget exhausted: auto-cut (checked once per frame)
    S.on = 0;
    S.nx = -S.nx;
  }
  const u = S.d * S.on;
  S.u = u;
  S.acc = S.acc + dt * p.ts * (1 - 0.75 * (u !== 0)); // slow-mo while burning
  const n = Math.floor(S.acc / p.h);
  S.acc = S.acc - n * p.h;

  const h = p.h;
  const aT = p.aT;
  for (let k = 0; k < n; k++) { // RK4 two-body + thrust
    S.s = rk4(S.s, u, aT, h);
    S.t = S.t + h;
    S.dvU = S.dvU + Math.abs(u) * aT * h;
    withTarget(S, p);
    if (S.dR < p.gR && S.dV < p.gV) { S.done = true; S.res = RESULT.win; break; }
    if (norm2(S.s[0], S.s[1]) < p.Ra) { S.done = true; S.res = RESULT.burn; break; }
    if (S.t > p.Tlim) { S.done = true; S.res = RESULT.time; break; }
  }
  if (S.done) {
    S.on = 0;
    S.u = 0;
  }
  return S;
}

/**
 * Osculating elements of the chaser orbit (renderFrame), canonical units.
 * Returns eccentricity vector angle om, sma, peri/apo radii, angular momentum,
 * phase gain per rev [deg] and the station's lead angle [deg].
 */
export function elements(state) {
  const [x, y, vx, vy] = state.s;
  const rn = norm2(x, y);
  const hh = x * vy - y * vx;
  const vv = vx * vx + vy * vy;
  const rv = x * vx + y * vy;
  const ex = (vv - 1 / rn) * x - rv * vx;
  const ey = (vv - 1 / rn) * y - rv * vy;
  const e = norm2(ex, ey);
  const om = Math.atan2(ey, ex);
  const sma = 1 / (2 / rn - vv);
  const bound = e < 0.95 && sma > 0;
  // phd = mod(rad2deg(ph - atan2(y, x)) + 180, 360) - 180
  const lead = mod((180 / Math.PI) * (state.ph - Math.atan2(y, x)) + 180, 360) - 180;
  return {
    e, om, sma, hh, bound,
    pa: sma * (1 - e),
    aa: sma * (1 + e),
    gain: bound ? 360 * (1 - Math.pow(sma, 1.5)) : NaN, // deg gained per rev
    lead, //                                           station ahead [deg]
  };
}
