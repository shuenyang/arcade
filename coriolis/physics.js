// Coriolis Catch: physics.
//
// Pure: no DOM, no randomness, no rendering. This game has no MATLAB original,
// so there is no fixture to match; test/coriolis.test.mjs checks it against
// closed-form results instead.
//
// Two settings, one idea: a throw is simple in the inertial frame and only
// looks strange from the rotating one.
//
// 1. Spinning station (planar, y-up, rotation counterclockwise about +z).
//    Nothing acts on the ball once it leaves the hand: in the inertial frame
//    it flies in a straight line, starting with the hand's velocity
//    (throw + omega x r). The crew's view is that same line rotated by
//    -omega*t, which is exactly the path that "Coriolis + centrifugal" would
//    produce in the rotating frame. No integrator needed.
//
// 2. Earth (3-D, spherical, Earth-centred). The launch site rides on the
//    surface, so the projectile starts with v_ground + omega_E x r. It then
//    follows a two-body (Kepler) arc in vacuum, integrated with RK4 in the
//    inertial frame. Earth-fixed coordinates are the inertial ones rotated
//    by -omega_E*t about the polar axis.

export const PARAMS = Object.freeze({
  dt: 1 / 60, //               game tick [s]

  // ---- station
  g0: 9.80665, //              standard gravity [m/s^2]
  R: 40, //                    station radius to the floor [m]
  hand: 1.5, //                hand height above the floor [m]; throws and catches happen at R - hand
  catchRim: 2, //              catch reach for a crewmate on the rim [m]
  catchHub: 2, //              catch reach for the crewmate floating at the hub [m]
  aimSpan: (70 * Math.PI) / 180, // aim sweep: +/- this about the line to the target [rad]
  vMin: 4, //                  slowest throw [m/s]
  vMax: 24, //                 fastest throw [m/s]

  // ---- Earth
  mu: 3.986004418e14, //       Earth GM [m^3/s^2]
  RE: 6.371e6, //              mean Earth radius (spherical model) [m]
  omegaE: 7.2921159e-5, //     Earth rotation rate, sidereal [rad/s]
  gamma: (40 * Math.PI) / 180, // launch flight-path angle above the horizon [rad]
  earthAimSpan: (10 * Math.PI) / 180, // azimuth sweep: +/- this about the great-circle bearing [rad]
  kMin: 0.92, //               slowest launch, as a fraction of the non-rotating-Earth speed
  kMax: 1.08, //               fastest launch, same
  h: 2, //                     RK4 step [s]
  sampleEvery: 5, //           keep every 5th RK4 state for drawing (10 s)
});

// ======================================================================= 2-D helpers
export const rot2 = ([x, y], a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c * x - s * y, s * x + c * y];
};
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross2 = (a, b) => a[0] * b[1] - a[1] * b[0];
const norm2 = (a) => Math.hypot(a[0], a[1]);
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ======================================================================= station

/** Spin rate that gives `gFrac` g at the floor: omega^2 R = g. [rad/s] */
export function spinRate(gFrac, p = PARAMS) {
  return Math.sqrt((gFrac * p.g0) / p.R);
}

/** Point where a crewmate's hands are, in the rotating frame. */
function handPoint(spot, p) {
  if (spot.at === 'hub') return [0, 0];
  const r = p.R - p.hand;
  return [r * Math.cos(spot.ang), r * Math.sin(spot.ang)];
}

/**
 * Geometry of a station level in the rotating frame (= inertial at release).
 * level: { g, thrower: {at:'rim'|'hub', ang}, target: {at:'rim'|'hub'|'self', ang} }
 * Returns the release point, the aim reference direction (straight at the
 * target, or straight "up" toward the hub for a throw to yourself) and the
 * target's hand point.
 */
export function stationSetup(level, p = PARAMS) {
  const omega = spinRate(level.g, p);
  const p0 = handPoint(level.thrower, p);
  const self = level.target.at === 'self';
  const tp = self ? p0 : handPoint(level.target, p);
  let d = [tp[0] - p0[0], tp[1] - p0[1]];
  if (self || norm2(d) < 1e-9) d = [-p0[0], -p0[1]]; // straight up, toward the hub
  const n = norm2(d);
  return { omega, p0, target: tp, ref: [d[0] / n, d[1] / n] };
}

/**
 * Throw a ball. `offset` is the aim angle relative to the reference
 * direction (positive = counterclockwise = to the thrower's left), `speed`
 * the throw speed relative to the thrower.
 *
 * Returns everything needed to draw and score the throw:
 *   omega, p0, v (inertial velocity), tEnd (when the ball reaches hand height
 *   at the rim, is caught, or 0 if thrown into the floor), outcome
 *   ('catch' | 'miss' | 'floor'), miss distance [m] and side ('left' |
 *   'right' as seen by the thrower facing the target).
 */
export function throwBall(level, offset, speed, p = PARAMS) {
  const { omega, p0, target, ref } = stationSetup(level, p);
  const dir = rot2(ref, offset);
  const u = [speed * dir[0], speed * dir[1]];
  const v = [u[0] - omega * p0[1], u[1] + omega * p0[0]]; // u + omega x r
  const vv = dot2(v, v);
  const rc = p.R - p.hand;

  // Time to reach hand height at the rim: |p0 + v t| = rc, t > 0.
  const b = dot2(p0, v);
  const c = dot2(p0, p0) - rc * rc; // 0 for a rim thrower, < 0 at the hub
  const tRim = (-b + Math.sqrt(b * b - vv * c)) / vv;

  const base = { omega, p0, v, ref, target, speed, offset };
  if (level.thrower.at === 'rim' && b >= 0) {
    return { ...base, tEnd: 0, outcome: 'floor', miss: 0, side: null };
  }

  if (level.target.at === 'hub') {
    // Closest approach to the hub (the midpoint of the chord).
    const ts = Math.min(Math.max(-b / vv, 0), tRim);
    const cIn = [p0[0] + v[0] * ts, p0[1] + v[1] * ts];
    const miss = norm2(cIn);
    const cRot = rot2(cIn, -omega * ts);
    const side = cross2(ref, cRot) > 0 ? 'left' : 'right';
    const caught = miss <= p.catchHub;
    return { ...base, tEnd: caught ? ts : tRim, tClose: ts, outcome: caught ? 'catch' : 'miss', miss, side };
  }

  // Rim target (or yourself): where along the rim does the ball arrive?
  const hitIn = [p0[0] + v[0] * tRim, p0[1] + v[1] * tRim];
  const hitRot = rot2(hitIn, -omega * tRim);
  const angT = Math.atan2(target[1], target[0]);
  const dAng = wrapPi(Math.atan2(hitRot[1], hitRot[0]) - angT);
  const miss = Math.abs(dAng) * rc;
  const rel = [hitRot[0] - target[0], hitRot[1] - target[1]];
  const side = cross2(ref, rel) > 0 ? 'left' : 'right';
  let outcome = miss <= (level.target.reach ?? p.catchRim) ? 'catch' : 'miss';
  // Optional gate: the ball must pass within `via` metres of the hub on the way.
  let gateMiss = null;
  if (level.target.via) {
    const ts = Math.min(Math.max(-b / vv, 0), tRim);
    gateMiss = Math.hypot(p0[0] + v[0] * ts, p0[1] + v[1] * ts);
    if (gateMiss > level.target.via) outcome = 'gate';
  }
  return { ...base, tEnd: tRim, outcome, miss, side, hitRot, gateMiss };
}

/** Ball position at time t, inertial frame (aligned with the crew frame at release). */
export function ballInertial(th, t) {
  return [th.p0[0] + th.v[0] * t, th.p0[1] + th.v[1] * t];
}

/** Ball position at time t as the crew sees it (rotating frame). */
export function ballRotating(th, t) {
  return rot2(ballInertial(th, t), -th.omega * t);
}

// ======================================================================= Earth
const D2R = Math.PI / 180;
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a) => Math.hypot(a[0], a[1], a[2]);
const scale3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const unit3 = (a) => scale3(a, 1 / norm3(a));

/** Rotate about the polar (z) axis by angle a. */
export function rotZ([x, y, z], a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c * x - s * y, s * x + c * y, z];
}

/** Unit vector for latitude/longitude in degrees (Earth-fixed). */
export function geo(lat, lon) {
  const f = lat * D2R;
  const l = lon * D2R;
  return [Math.cos(f) * Math.cos(l), Math.cos(f) * Math.sin(l), Math.sin(f)];
}

/** Latitude/longitude in degrees of a vector. */
export function toGeo(r) {
  const u = unit3(r);
  return { lat: Math.asin(u[2]) / D2R, lon: Math.atan2(u[1], u[0]) / D2R };
}

/** Local east and north unit vectors at unit position u. */
export function eastNorth(u) {
  let e = cross3([0, 0, 1], u);
  if (norm3(e) < 1e-12) e = [0, 1, 0]; // at a pole: pick any east
  e = unit3(e);
  return { e, n: cross3(u, e) };
}

/** Great-circle angle between two unit vectors [rad]. */
export function arcAngle(a, b) {
  return Math.atan2(norm3(cross3(a, b)), dot3(a, b));
}

/** Initial great-circle bearing from a to b (unit vectors), clockwise from north [rad]. */
export function bearing(a, b) {
  const { e, n } = eastNorth(a);
  return Math.atan2(dot3(b, e), dot3(b, n));
}

/**
 * Launch speed that reaches range angle psi on a NON-rotating spherical
 * Earth at flight-path angle gamma (free-flight range equation):
 *   tan(psi/2) = Q sin(g) cos(g) / (1 - Q cos^2(g)),  Q = v^2 R / mu
 */
export function naiveSpeed(psi, p = PARAMS) {
  const T = Math.tan(psi / 2);
  const s = Math.sin(p.gamma);
  const c = Math.cos(p.gamma);
  const Q = T / (s * c + T * c * c);
  return Math.sqrt((Q * p.mu) / p.RE);
}

/** Inverse of naiveSpeed: range angle [rad] for launch speed v (non-rotating). */
export function naiveRange(v, p = PARAMS) {
  const Q = (v * v * p.RE) / p.mu;
  const s = Math.sin(p.gamma);
  const c = Math.cos(p.gamma);
  return 2 * Math.atan2(Q * s * c, 1 - Q * c * c);
}

/**
 * Inertial launch state for a shot from `site` (unit vector, Earth-fixed =
 * inertial at t = 0) at azimuth az (rad, clockwise from north) and speed v
 * relative to the ground. spin = false gives the non-rotating-Earth shot.
 */
export function launchState(site, az, v, spin = true, p = PARAMS) {
  const { e, n } = eastNorth(site);
  const ch = Math.cos(p.gamma);
  const sh = Math.sin(p.gamma);
  const r = scale3(site, p.RE);
  const vg = [0, 1, 2].map((i) => v * (ch * Math.sin(az) * e[i] + ch * Math.cos(az) * n[i] + sh * site[i]));
  const w = spin ? p.omegaE : 0;
  const vin = [vg[0] - w * r[1], vg[1] + w * r[0], vg[2]]; // + omega x r
  return { r, v: vin };
}

function accel(r, mu) {
  const d = norm3(r);
  const k = -mu / (d * d * d);
  return [r[0] * k, r[1] * k, r[2] * k];
}

/** One classical RK4 step of the two-body problem. */
export function rk4(r, v, h, mu) {
  const add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const k1v = accel(r, mu);
  const k1r = v;
  const k2v = accel(add(r, k1r, h / 2), mu);
  const k2r = add(v, k1v, h / 2);
  const k3v = accel(add(r, k2r, h / 2), mu);
  const k3r = add(v, k2v, h / 2);
  const k4v = accel(add(r, k3r, h), mu);
  const k4r = add(v, k3v, h);
  const comb = (x, a, b, c, d) => [0, 1, 2].map((i) => x[i] + (h / 6) * (a[i] + 2 * b[i] + 2 * c[i] + d[i]));
  return { r: comb(r, k1r, k2r, k3r, k4r), v: comb(v, k1v, k2v, k3v, k4v) };
}

/**
 * Fly from launch to impact. Returns inertial samples [{t, r}] (every
 * sampleEvery steps, plus the impact point) and the impact time/position.
 * Impact: first step that ends below the surface, refined by linear
 * interpolation of the radius over that step.
 */
export function fly(state, p = PARAMS) {
  let { r, v } = state;
  let t = 0;
  const samples = [{ t: 0, r }];
  for (let k = 1; k < 100000; k++) {
    const nx = rk4(r, v, p.h, p.mu);
    const d0 = norm3(r) - p.RE;
    const d1 = norm3(nx.r) - p.RE;
    if (d1 < 0 && k > 1) {
      const f = d0 / (d0 - d1);
      const rImp = scale3(unit3([0, 1, 2].map((i) => r[i] + (nx.r[i] - r[i]) * f)), p.RE);
      const tImp = t + f * p.h;
      samples.push({ t: tImp, r: rImp });
      return { samples, tImp, rImp };
    }
    r = nx.r;
    v = nx.v;
    t += p.h;
    if (k % p.sampleEvery === 0) samples.push({ t, r });
  }
  throw new Error('no impact');
}

/** Earth-fixed position of inertial point r at time t. */
export function toEarthFixed(r, t, p = PARAMS) {
  return rotZ(r, -p.omegaE * t);
}

/** Aim reference for an Earth level: bearing and non-rotating speed to the target. */
export function earthSetup(level, p = PARAMS) {
  const site = geo(level.site.lat, level.site.lon);
  const target = geo(level.target.lat, level.target.lon);
  const psi = arcAngle(site, target);
  return { site, target, psi, az0: bearing(site, target), v0: naiveSpeed(psi, p) };
}

/**
 * Fire. `dAz` is the azimuth offset from the great-circle bearing (rad,
 * positive = clockwise = to the right), `kSpeed` scales the naive speed.
 * Also flies the same shot over a non-rotating Earth, for comparison.
 */
export function fire(level, dAz, kSpeed, p = PARAMS) {
  const S = earthSetup(level, p);
  const az = S.az0 + dAz;
  const speed = S.v0 * kSpeed;
  const real = fly(launchState(S.site, az, speed, true, p), p);
  const still = fly(launchState(S.site, az, speed, false, p), p);
  const hit = unit3(toEarthFixed(real.rImp, real.tImp, p));
  const miss = arcAngle(hit, S.target) * p.RE;
  // Cross-track (+ = left of the site->target great circle) and along-track (+ = long).
  const nrm = unit3(cross3(S.site, S.target));
  const cross = Math.asin(Math.max(-1, Math.min(1, dot3(hit, nrm)))) * p.RE;
  const along = (Math.atan2(dot3(cross3(S.site, hit), nrm), dot3(S.site, hit)) - S.psi) * p.RE;
  return {
    ...S,
    az,
    speed,
    real,
    still,
    hit,
    miss,
    cross,
    along,
    outcome: miss <= level.catch ? 'catch' : 'miss',
  };
}

// ======================================================================= coach
// Solutions used by the in-game coach (shown after repeated misses) and by
// the tests to prove every level is winnable.

/** A robust station solution: the winning grid point nearest the centroid of all winning points. */
export function solveStation(level, p = PARAMS) {
  const hits = [];
  for (let i = 0; i <= 140; i++) {
    for (let j = 0; j <= 100; j++) {
      const off = -p.aimSpan + (2 * p.aimSpan * i) / 140;
      const v = p.vMin + ((p.vMax - p.vMin) * j) / 100;
      if (throwBall(level, off, v, p).outcome === 'catch') hits.push([off, v]);
    }
  }
  if (!hits.length) return null;
  const sx = (2 * p.aimSpan) / 140; // normalise both axes to grid steps
  const sy = (p.vMax - p.vMin) / 100;
  const cx = hits.reduce((s, h) => s + h[0], 0) / hits.length;
  const cy = hits.reduce((s, h) => s + h[1], 0) / hits.length;
  let best = hits[0];
  let bd = Infinity;
  for (const h of hits) {
    const d = ((h[0] - cx) / sx) ** 2 + ((h[1] - cy) / sy) ** 2;
    if (d < bd) {
      bd = d;
      best = h;
    }
  }
  return { offset: best[0], speed: best[1], count: hits.length };
}

/**
 * Earth solution by Newton iteration on (cross-track, along-track) miss
 * with a finite-difference Jacobian in (dAz, kSpeed).
 */
export function solveEarth(level, p = PARAMS) {
  let x = [0, 1];
  const f = (a, k) => {
    const r = fire(level, a, k, p);
    return [r.cross, r.along];
  };
  for (let it = 0; it < 6; it++) {
    const f0 = f(x[0], x[1]);
    if (Math.hypot(f0[0], f0[1]) < 1e3) break;
    const da = 1e-3;
    const dk = 1e-3;
    const fa = f(x[0] + da, x[1]);
    const fk = f(x[0], x[1] + dk);
    const J = [
      [(fa[0] - f0[0]) / da, (fk[0] - f0[0]) / dk],
      [(fa[1] - f0[1]) / da, (fk[1] - f0[1]) / dk],
    ];
    const det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
    x = [x[0] - (J[1][1] * f0[0] - J[0][1] * f0[1]) / det, x[1] - (-J[1][0] * f0[0] + J[0][0] * f0[1]) / det];
  }
  return { dAz: x[0], k: x[1] };
}
