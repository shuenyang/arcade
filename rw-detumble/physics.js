// Single-Wheel Detumble: flight physics.
//
// Port of updateState() (flight branch, st == 1) and newGame() from
// matlab/Single-Wheel Detumble.txt. Pure: no DOM, no Math.random, no
// rendering. Randomness (initial conditions, gyro noise) comes in through
// initialState() options and the per-frame `noise` input.
//
// Planar attitude: rigid body (I_b = 5 kg m^2) + one reaction wheel
// (I_w = 3e-3 kg m^2) on the same axis, motor torque +/-0.1 N m, a slowly
// varying disturbance torque, explicit Euler at 20 ms. The original folds
// h/I into literal coefficients (0.004 = h/I_b, 6.667 ~ h/I_w); those
// literals are kept, so total momentum is conserved only to ~5e-5 relative,
// exactly as in MATLAB. The gyro reads the body rate delayed by 15 substeps
// (0.3 s) plus white noise; game time runs 5x, or 1.5x when the measured rate
// is under 3 deg/s.

export const PARAMS = Object.freeze({
  h: 0.02, //              physics substep [s]                                  (.02)
  tq: 0.1, //              wheel motor torque [N m]                             (.1)
  hOverIb: 0.004, //       h / I_body, I_body = 5 kg m^2 [s/(kg m^2)]           (.004)
  hOverIw: 6.667, //       h / I_wheel, I_wheel = 3e-3 kg m^2 (rounded literal)  (6.667)
  dqVar: 0.5, //           disturbance modulation depth [-]                     (.5 in dq*(1+.5*sin(t/20)))
  dqPeriod: 20, //         disturbance modulation time scale [s]                (20 in sin(t/20))
  nOrb: 1.0382e-3, //      orbital rate added to the drawn attitude [rad/s]     (1.0382e-3)
  wvDiv: 7500, //          drawn wheel angle per substep = Wr / wvDiv [rad]     (7500)
  WrMax: 200 * Math.PI, // wheel saturation, 6000 rpm [rad/s]                  (200*pi)
  gbLen: 15, //            gyro delay line length [substeps] = 0.3 s            (numel(S.gb))
  gyroSigma: 2.618e-3, //  gyro noise 1-sigma, 0.15 deg/s [rad/s]               (2.618e-3)
  kFast: 5, //             time warp [-]                                        (S.k = 5)
  kSlowDrop: 3.5, //       warp reduction below wSlow -> 1.5x [-]               (3.5)
  wSlow: 0.05236, //       measured rate for slow warp, 3 deg/s [rad/s]         (.05236)
  wGoal: 8.727e-3, //      detumbled threshold, 0.5 deg/s [rad/s]               (8.727e-3)
  holdGoal: 2, //          time under wGoal with the motor off [s, real time]   (2)
  lockout: 0.6, //         retry lockout after saturation [s, real time]        (.6)
  Ib: 5, //                body inertia for the TOTAL H readout [kg m^2]        (5*S.wm)
  Iw: 3e-3, //             wheel inertia for the TOTAL H readout [kg m^2]       (3e-3*(...))
  dt: 1 / 30, //           harness frame time [s] (30 fps)
});

/**
 * Hold-to-run wheel motor with alternating direction (shared with
 * rw-tracking). Mirrors the original's appdata 'up' flag: a release
 * (KeyReleaseFcn / WindowButtonUpFcn) sets up = 1 before the frame's update;
 * a press while off starts the motor in direction nx and clears up; while on,
 * up stops the motor and flips nx for the next hold.
 * Note: a press and release inside the same frame therefore latches the
 * motor on in the original; game.js avoids that by deferring such a release
 * by one frame, which keeps this function identical to MATLAB.
 */
export function motorCommand(s, input) {
  let { on, d, nx, up } = s;
  if (input.released) up = 1;
  if (input.pressed && !on) {
    on = 1;
    d = nx;
    up = 0;
  } else if (on && up) {
    on = 0;
    nx = -nx;
  }
  return { on, d, nx, up };
}

/**
 * Input glue for the deliberate deviation from the original: if a press and
 * its release both arrive within one frame (a quick tap) and the button is
 * already up, deliver the press now and the release on the next frame, so
 * the motor runs for at least one frame and stops instead of latching on.
 * @param pressed, released  edges collected since the last frame
 * @param isDown             current button level
 * @param pending            release deferred from the previous frame
 * @returns { pressed, released, pending } for this frame
 */
export function deferQuickRelease(pressed, released, isDown, pending) {
  if (pending) released = true;
  if (pressed && released && !isDown) return { pressed: true, released: false, pending: true };
  return { pressed, released, pending: false };
}

/**
 * New round (newGame). Options:
 *   { w, be, dq } explicit initial body rate [rad/s], attitude [rad] and
 *                 disturbance torque [N m] (fixtures), or
 *   { rand }      a [0,1) generator, drawn in the original's order:
 *                 w = sign(r1-.5)*(10+9*r2) deg/s, be = 2*pi*r3,
 *                 dq = sign(r4-.5)*(1.5+1.5*r5)*1e-3
 */
export function initialState(opts = {}, p = PARAMS) {
  let { w, be, dq } = opts;
  if (opts.rand) {
    const r = opts.rand;
    w = (Math.sign(r() - 0.5) * (10 + 9 * r()) * Math.PI) / 180;
    be = 2 * Math.PI * r();
    dq = Math.sign(r() - 0.5) * (1.5 + 1.5 * r()) * 1e-3;
  }
  return {
    w, //                        body rate [rad/s]                   (S.w)
    Wr: 0, //                    wheel speed relative to body [rad/s] (S.Wr)
    be, //                       drawn attitude [rad]                (S.be)
    dq, //                       disturbance torque [N m]            (S.dq)
    t: 0, //                     game time [s]                       (S.t)
    wv: 0, //                    drawn wheel angle [rad]             (S.wv)
    gb: new Array(p.gbLen).fill(w), // gyro delay line [rad/s]       (S.gb)
    wm: w, //                    measured rate [rad/s]               (S.wm)
    k: p.kFast, //               time warp [-]                       (S.k)
    acc: 0, //                   substep accumulator [s]             (S.acc)
    hd: 0, //                    time detumbled with motor off [s]   (S.hd)
    on: 0, d: 1, nx: 1, up: 0, // motor state                        (S.on, S.d, S.nx, appdata 'up')
    done: false, //              round over (st == 2)
    win: false, //               (S.win)
    lk: 0, //                    retry lockout [s]                   (S.lk)
  };
}

/**
 * Advance one harness frame of flight.
 * @param input { pressed, released, noise } - button edges this frame and the
 *              frame's standard-normal gyro noise sample (randn)
 */
export function step(state, input, dt, p = PARAMS) {
  if (state.done) return state;
  const S = { ...state, gb: state.gb.slice(), ...motorCommand(state, input) };
  const tq = S.d * S.on * p.tq;
  S.k = p.kFast - p.kSlowDrop * (Math.abs(S.wm) < p.wSlow); // slow warp near the goal
  S.acc = S.acc + dt * S.k;
  const n = Math.floor(S.acc / p.h);
  S.acc = S.acc - n * p.h;

  for (let k = 0; k < n; k++) {
    const dw = (S.dq * (1 + p.dqVar * Math.sin(S.t / p.dqPeriod)) - tq) * p.hOverIb; // body: disturbance - motor
    S.w = S.w + dw;
    S.Wr = S.Wr + tq * p.hOverIw - dw; //   wheel relative speed: motor reaction minus body change
    S.gb.shift();
    S.gb.push(S.w); //                     gyro delay line
    S.be = S.be + (S.w + p.nOrb) * p.h;
    S.t = S.t + p.h;
    S.wv = S.wv + S.Wr / p.wvDiv;
    if (Math.abs(S.Wr) >= p.WrMax) { // wheel saturated
      S.done = true;
      S.win = false;
      S.lk = p.lockout;
      break;
    }
  }
  S.wm = S.gb[0] + p.gyroSigma * input.noise;
  S.hd = (S.hd + dt) * (!S.done && !S.on && Math.abs(S.w) < p.wGoal);
  if (S.hd >= p.holdGoal) {
    S.done = true;
    S.win = true;
  }
  if (S.done) S.on = 0;
  return S;
}

/** Momentum bookkeeping shown in the HUD/graph (uses the measured rate, as the original). */
export function momentum(s, p = PARAMS) {
  const body = p.Ib * s.wm;
  const wheel = p.Iw * (s.wm + s.Wr);
  return { body, wheel, total: body + wheel };
}
