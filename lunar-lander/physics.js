// Lunar Lander - Tap to Burn: flight physics.
//
// Port of updateState() (flight branch, st == 1) and the touchdown/abort
// bookkeeping from matlab/Lunar Lander - Tap to Burn.txt. Pure: no DOM, no
// randomness, no rendering. Same integrator, same substep, same operation
// order as the original, so results match MATLAB to the last bit (only + - * /
// floor max are involved, all IEEE-exact in both languages).
//
// 1-D vertical descent, y-up: y = altitude [m], v = vertical speed [m/s]
// (negative = down). Variable mass (rocket equation), first-order engine
// spool lag, on/off engine toggled by a tap.

export const PARAMS = Object.freeze({
  g: 1.62, //        lunar surface gravity [m/s^2]             (s.g)
  g0: 9.80665, //    standard gravity for Isp [m/s^2]          (s.g0)
  Isp: 311, //       specific impulse [s]                      (s.Isp)
  Tmx: 16e3, //      on/off engine thrust [N]                  (s.Tmx)
  mD: 4000, //       dry mass [kg]                             (s.mD)
  F0: 200, //        propellant at start [kg]                  (s.F0)
  tau: 0.25, //      engine spool time constant [s]            (s.tau)
  h: 0.005, //       physics substep [s]                       (s.h)
  Y0: 500, //        start altitude [m]                        (s.Y0)
  V0: -10, //        start vertical speed [m/s], negative down (s.V0)
  Vok: 3, //         touchdown speed limit [m/s]               (s.Vok)
  dt: 1 / 30, //     harness frame time [s] (minihackContest.play runs at 30 fps)
});

/** Flight state at the start of a round (resetRound in the original). */
export function initialState(p = PARAMS) {
  return {
    y: p.Y0, //      altitude [m]                (s.y)
    v: p.V0, //      vertical speed [m/s]        (s.v)
    F: p.F0, //      propellant [kg]             (s.F)
    T: 0, //         actual (lagged) thrust [N]  (s.T)
    eng: false, //   engine command on/off       (s.eng)
    acc: 0, //       substep time accumulator [s] (s.acc)
    done: false, //  round over (st == 2)
    crash: false, // (s.crash)
    vt: 0, //        touchdown speed, -v at end [m/s]
  };
}

/**
 * Advance one harness frame.
 * @param state  flight state (not mutated)
 * @param input  { pressed: boolean } - a tap during this frame toggles the engine
 * @param dt     frame time [s]; substeps of p.h are taken from an accumulator
 * @returns new state
 */
export function step(state, input, dt, p = PARAMS) {
  if (state.done) return state;

  let eng = state.eng;
  if (input.pressed && state.F > 0) eng = !eng; // tap = toggle engine

  let acc = state.acc + dt;
  const n = Math.floor(acc / p.h);
  acc = acc - n * p.h;

  const h = p.h;
  let { y, v, F, T } = state;
  let done = false;
  for (let k = 0; k < n; k++) {
    const u = eng && F > 0 ? 1 : 0; //             engine command (on/off)
    T = T + ((p.Tmx * u - T) * h) / p.tau; //       spool lag
    const m = p.mD + F;
    v = v + (T / m - p.g) * h; //                   semi-implicit Euler
    y = y + v * h;
    F = Math.max(F - (T / (p.Isp * p.g0)) * h, 0); // mass flow = T/(Isp*g0)
    if (y <= 0 || y > 1.5 * p.Y0) {
      done = true;
      break;
    }
  }
  if (F <= 0) eng = false; // flame-out

  let crash = state.crash;
  let vt = state.vt;
  if (done) {
    vt = -v;
    y = Math.max(y, 0);
    crash = vt >= p.Vok;
    if (y > 0) crash = false; // climbed out: abort, not a crash
    T = 0;
    eng = false;
  }
  return { y, v, F, T, eng, acc, done, crash, vt };
}

/** Result of a finished round: rating text and score (as in the original). */
export function outcome(state, p = PARAMS) {
  const { vt, y, F } = state;
  let rating;
  if (y > 0) rating = 'ABORT: CLIMBED OUT';
  else if (vt < 1) rating = '* PERFECT TOUCHDOWN *';
  else if (vt < 2) rating = 'GOOD LANDING';
  else if (vt < p.Vok) rating = 'HARD LANDING';
  else rating = 'CRASHED';
  // sc = round(10*F*(vt<Vok)*(1+(vt<1))*(y==0)); F >= 0 so Math.round == MATLAB round
  const score = Math.round(10 * F * (vt < p.Vok) * (1 + (vt < 1)) * (y === 0));
  return { rating, score };
}

/** HUD telemetry (renderFrame in the original). */
export function telemetry(state, p = PARAMS) {
  const m = p.mD + state.F;
  const aB = p.Tmx / m - p.g; //                                   net decel at full thrust
  const dS = (state.v < 0) * ((state.v * state.v) / (2 * aB)) + Math.abs(state.v) * p.tau; // stop distance incl. lag
  const dV = p.Isp * p.g0 * Math.log(m / p.mD); //                 remaining delta-v
  return {
    stopDist: dS,
    dV,
    tw: state.T / (m * p.g),
    burnNow: state.y < 1.05 * dS, //                                 red HUD = burn now
  };
}
