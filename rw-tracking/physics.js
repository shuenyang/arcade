// Single-Wheel Target Tracking: flight physics.
//
// Port of U() (flight branch), N() and G() from
// matlab/Single-Wheel Target Tracking.txt. Pure: no DOM, no Math.random.
//
// Same body + reaction-wheel idea as rw-detumble, and the same hold-to-run
// motor logic (imported), but its own integrator: no disturbance, no gyro
// model, h = 0.05 s at 10x time warp, motor torque 0.05 N m, I_b = 5,
// I_w = 1.5e-3 kg m^2. The original folds the coefficients into literals
// (1/2e3 = tq*h/I_b, 1.66717 = tq*h/I_w + tq*h/I_b); they are kept verbatim
// so results stay bit-identical rather than routed through a shared formula.
//
// The body must point at a ground station that passes below at orbital rate;
// when a station sets (L < -0.166 rad) the next one rises (L0 += 0.332).
// Lock = pointing error under 3 deg for 30 s of game time (3 s real).

import { motorCommand } from '../rw-detumble/physics.js';
import { mod } from '../common/matlab.js';

export { motorCommand };

export const PARAMS = Object.freeze({
  nOrb: Math.sqrt(398600 / 7178 ** 3), // orbital rate at 7178 km [rad/s]       (S.n)
  rate: 200, //            substeps per real second (10x warp at h = 0.05)  (dt*200)
  h: 0.05, //              physics substep [s]                            (.05, /20)
  dwDiv: 2e3, //           body rate change per substep = q / dwDiv [rad/s] (q/2e3)
  dWr: 1.66717, //         wheel rel. speed change per substep * q [rad/s]  (q*1.66717)
  wvDiv: 3e3, //           drawn wheel angle per substep = Wr / wvDiv       (3e3)
  WrMax: 200 * Math.PI, // wheel saturation, 6000 rpm [rad/s]              (200*pi)
  lockTol: Math.PI / 60, // lock pointing tolerance, 3 deg [rad]            (pi/60)
  lockTime: 30, //         lock time [s game] = 3 s real                    (30)
  L0: Math.PI / 22.5, //   first station anomaly, 8 deg [rad]               (pi/22.5)
  Lset: -0.166, //         station sets below this anomaly [rad]            (-.166)
  Lstep: 0.332, //         next station's anomaly offset [rad]              (.332)
  Re: 6378, //             Earth radius [km]                                (6378)
  R: 7178, //              orbit radius [km]                                (7178)
  Ib: 5, //                body inertia for the TOTAL H readout [kg m^2]    (5*S.w)
  Iw: 1.5e-3, //           wheel inertia for the TOTAL H readout [kg m^2]   (1.5e-3*(...))
  dt: 1 / 30, //           harness frame time [s] (30 fps)
});

/** Station geometry and pointing error (G in the original). Mutates s. */
function target(s, p) {
  const L = s.L0 - p.nOrb * s.t;
  const px = p.Re * Math.sin(L);
  const py = p.Re * Math.cos(L) - p.R;
  s.p = [px, py]; //                         station relative to the satellite [km]
  s.al = Math.atan2(py, px); //              station bearing [rad]
  const cosZ = (-Math.sin(L) * px + -Math.cos(L) * py) / Math.hypot(px, py);
  s.el = 90 - (180 / Math.PI) * Math.acos(cosZ); // satellite elevation seen from the station [deg]
  s.er = mod(s.be - s.al + Math.PI, 2 * Math.PI) - Math.PI; // pointing error [rad]
  return s;
}

/**
 * New round (N). Options:
 *   { be }        explicit initial attitude [rad] (fixtures), or
 *   { rand }      a [0,1) generator: be = al + sgn*(60 + 90*r2) deg with
 *                 sgn = 2*(r1 > .5) - 1, in the original's draw order.
 */
export function initialState(opts = {}, p = PARAMS) {
  const s = target(
    {
      t: 0, be: 0, w: 0, Wr: 0, acc: 0, wv: 0, //  (S.t S.be S.w S.Wr S.acc S.wv)
      lk: 0, //       time locked [s game]          (S.lk)
      ar: 0, //       station bearing rate [rad/s]  (S.ar)
      on: 0, d: 1, nx: 1, up: 0, //                 (S.on S.d S.nx, appdata 'up')
      L0: p.L0, //                                  (S.L0)
      done: false, win: false, //                   (st == 2, S.win)
    },
    p,
  );
  if (opts.be !== undefined) s.be = opts.be;
  else if (opts.rand) {
    const sgn = 2 * (opts.rand() > 0.5) - 1;
    s.be = s.al + (sgn * (60 + 90 * opts.rand()) * Math.PI) / 180;
  }
  return target(s, p);
}

/**
 * Advance one harness frame of flight.
 * @param input { pressed, released } - button edges this frame
 */
export function step(state, input, dt, p = PARAMS) {
  if (state.done) return state;
  const S = { ...state, ...motorCommand(state, input) };
  const q = S.d * S.on;
  const a = S.al;
  S.acc = S.acc + dt * p.rate;
  const n = Math.floor(S.acc);
  S.acc = S.acc - n;

  for (let k = 0; k < n; k++) {
    S.w = S.w - q / p.dwDiv;
    S.Wr = S.Wr + q * p.dWr;
    S.be = S.be + (S.w + p.nOrb) / 20; // = (w + n) * h, written as in the original
    S.t = S.t + p.h;
    S.wv = S.wv + S.Wr / p.wvDiv;
    const c = S.L0 - p.nOrb * S.t < p.Lset; // station set: hand over to the next
    S.L0 = S.L0 + p.Lstep * c;
    target(S, p);
    S.lk = (S.lk * !c + p.h) * (Math.abs(S.er) < p.lockTol);
    if (Math.abs(S.Wr) >= p.WrMax || S.lk >= p.lockTime) {
      S.done = true;
      S.on = 0;
      S.win = S.lk >= p.lockTime;
      break;
    }
  }
  if (n) S.ar = (mod(S.al - a + Math.PI, 2 * Math.PI) - Math.PI) / n / p.h;
  return S;
}

/** Momentum bookkeeping shown in the HUD/graph. */
export function momentum(s, p = PARAMS) {
  const body = p.Ib * s.w;
  const wheel = p.Iw * (s.w + s.Wr);
  return { body, wheel, total: body + wheel };
}
