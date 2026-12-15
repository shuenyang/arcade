// Coriolis Catch: game flow and rendering.
//
// Two views of the same throw, side by side: on the left the rotating frame
// (the crew on the station, or the ground on Earth), on the right the
// inertial frame (an observer outside). Physics lives in physics.js; levels
// in levels.js.
//
// One button: while it is up, the aim arrow sweeps. Press to freeze the
// aim and wind up; release to throw. After four misses on a level a faint
// coach arrow shows one throw that works.

import { startLoop } from '../common/loop.js';
import { createInput } from '../common/input.js';
import { fitCanvas, makeView } from '../common/canvas.js';
import { getBest, submitBest } from '../common/storage.js';
import * as PH from './physics.js';
import { LEVELS } from './levels.js';

const P = PH.PARAMS;
// Virtual canvas, y down. Each view is an 800 x 790 panel; a 110-high
// strip holds the wind-up meter and another the score. Landscape puts the
// panels side by side (1600 x 900); portrait (phones) stacks everything
// (800 x 1800) with larger text. The canvas shape picks the layout.
const PW = 800; //  panel width
const PH_ = 790; // panel height
const STRIP = 110;
let LAY = null;

function computeLayout() {
  const portrait = size.width / size.height < 1.2;
  if (!portrait) {
    return { portrait, W: 1600, H: 900, FS: 1, crew: [0, 0], outside: [PW, 0], meter: [0, PH_], score: [PW, PH_] };
  }
  return { portrait, W: PW, H: 2 * PH_ + 2 * STRIP, FS: 1.6, crew: [0, 0], outside: [0, PH_], meter: [0, 2 * PH_], score: [0, 2 * PH_ + STRIP] };
}

// Palette shared with Lunar Lander: black space, purple nebula, cyan HUD,
// yellow-on-purple messages with a magenta neon edge, pixel-art Earth.
const COL = {
  bg: '#000',
  hud: 'rgb(89,255,255)', //          HUD cyan
  hudDim: 'rgba(89,255,255,0.6)',
  msg: 'rgb(255,235,89)', //          message yellow
  msgBg: 'rgb(15,5,36)',
  magenta: 'rgb(204,77,255)', //      neon edge / title core
  magentaDim: 'rgba(204,77,255,0.4)',
  halo: 'rgb(115,26,191)', //         title halo
  ink: '#1a1030', //                  outlines
  hull: 'rgb(199,199,209)',
  frame: 'rgb(107,107,122)',
  foil: 'rgb(245,194,56)',
  foilDk: 'rgb(168,122,26)',
  window: 'rgb(20,26,64)',
  white: '#fff',
  flame: 'rgb(255,128,26)',
  red: 'rgb(230,38,26)',
  faint: 'rgba(89,255,255,0.3)',
  ball: 'rgb(255,235,89)',
  good: 'rgb(51,255,102)',
  bad: 'rgb(255,77,64)',
  coach: 'rgba(51,255,102,0.85)',
  atmo: 'rgb(115,191,255)',
};
const MONO = '"Courier New", Courier, monospace';
const HEAD = MONO;

const AIM_RATE_STATION = (28 * Math.PI) / 180; // aim sweep speed [rad/s]
const AIM_RATE_EARTH = (5 * Math.PI) / 180;
const WIND_UP = 3; //       seconds from slowest to fastest throw
const ZOOM_T = 4.5; //      station -> Earth transition [s]
const COACH_AFTER = 4; //   misses before the coach arrow appears
const STATION_SHOW = 3.5; // longest on-screen station flight [s] (longer flights are sped up)
const EARTH_SHOW = 5; //    on-screen Earth flight [s]
const BEST_KEY = 'coriolis.best';

// ======================================================================= setup
const canvas = document.getElementById('game');
const { ctx, size } = fitCanvas(canvas);
const input = createInput(canvas);

const S = {
  mode: 'title', // title | intro | aim | charge | flight | result | zoom | done
  modeT: 0,
  t: 0, //          animation clock [s] (twinkles, blinks)
  li: 0, //         level index
  theta: 0, //      station angle in the inertial frame [rad]
  aimPh: 0.5, //    aim sweep phase (0.5 = centre, moving left)
  aim: 0, //        current aim offset [rad] (station: + = left; Earth: + = right)
  wind: 0, //       wind-up 0..1
  shot: null, //    current throw (station) or shot (Earth)
  tau: 0, //        physical time since release [s]
  warp: 1,
  ghosts: [], //    earlier throws on this level (crew view)
  misses: 0,
  throws: 0,
  last: null, //    {aim, wind} of the previous attempt, for meter ticks
  coach: null,
  best: getBest(BEST_KEY, null),
  fullRun: true, // false when started mid-way with ?level=N: no best score then
};

const level = () => LEVELS[S.li];
const isEarth = () => level().kind === 'earth';

function setMode(m) {
  S.mode = m;
  S.modeT = 0;
}

function startLevel(i) {
  S.li = i;
  S.ghosts = [];
  S.misses = 0;
  S.last = null;
  S.coach = null;
  S.shot = null;
  S.tau = 0;
  S.aimPh = 0.5;
  S.aim = 0;
  S.wind = 0;
  earthCache = null;
  setMode('intro');
}

// ======================================================================= controls
const tri = (ph) => 1 - 4 * Math.abs((((ph % 1) + 1) % 1) - 0.5); // -1..1 triangle, tri(0.25)=1

function aimSpan() {
  return isEarth() ? P.earthAimSpan : P.aimSpan;
}

function windToSpeed(w) {
  if (isEarth()) return P.kMin + (P.kMax - P.kMin) * w; // fraction of the no-spin speed
  return P.vMin + (P.vMax - P.vMin) * w; //               m/s
}

function release() {
  const L = level();
  S.throws++;
  S.last = { aim: S.aim, wind: S.wind };
  if (L.kind === 'station') {
    const th = PH.throwBall(L, S.aim, windToSpeed(S.wind));
    th.theta0 = S.theta;
    S.shot = th;
    S.warp = Math.max(1, th.tEnd / STATION_SHOW);
  } else {
    // Earth aim: + = clockwise = right, so the screen sweep maps directly.
    const f = PH.fire(L, S.aim, windToSpeed(S.wind));
    S.shot = f;
    S.warp = f.real.tImp / EARTH_SHOW;
  }
  S.tau = 0;
  setMode('flight');
}

function finishShot() {
  const L = level();
  const ok = S.shot.outcome === 'catch';
  if (L.kind === 'station') S.ghosts = [...S.ghosts.slice(-3), S.shot];
  if (!ok) {
    S.misses++;
    if (S.misses >= COACH_AFTER && !S.coach) {
      S.coach = L.kind === 'station' ? PH.solveStation(L) : PH.solveEarth(L);
    }
  }
  setMode('result');
}

// ======================================================================= update
function update(dt) {
  const pressed = input.consumePress();
  const released = input.consumeRelease();
  S.modeT += dt;
  S.t += dt;
  const L = level();
  const warp = S.mode === 'flight' ? S.warp : 1;
  // The station freezes on the result screen so both views stay comparable.
  if (L.kind === 'station' && S.mode !== 'result') S.theta += PH.spinRate(L.g) * dt * warp;

  switch (S.mode) {
    case 'title':
      if (pressed) startLevel(0);
      break;
    case 'intro':
      if (pressed && S.modeT > 0.3) setMode('aim');
      break;
    case 'aim': {
      const rate = isEarth() ? AIM_RATE_EARTH : AIM_RATE_STATION;
      S.aimPh += (rate * dt) / (4 * aimSpan());
      S.aim = aimSpan() * tri(S.aimPh + 0.25); // starts at the centre
      if (pressed) {
        S.wind = 0;
        setMode('charge');
        if (released && !input.isDown) release(); // tap shorter than one tick
      }
      break;
    }
    case 'charge':
      S.wind = Math.min(1, S.wind + dt / WIND_UP);
      if (released || !input.isDown) release();
      break;
    case 'flight': {
      S.tau += dt * warp;
      const tEnd = isEarth() ? S.shot.real.tImp : S.shot.tEnd;
      if (S.tau >= tEnd) {
        S.tau = tEnd;
        finishShot();
      }
      break;
    }
    case 'result':
      if (pressed && S.modeT > 0.35) {
        if (S.shot.outcome !== 'catch') setMode('aim');
        else if (S.li === LEVELS.length - 1) {
          if (S.fullRun) S.best = submitBest(BEST_KEY, S.throws, (a, b) => a < b);
          setMode('done');
        } else if (L.kind === 'station' && LEVELS[S.li + 1].kind === 'earth') {
          S.li++;
          earthCache = null;
          S.shot = null;
          S.tau = 0;
          setMode('zoom');
        } else startLevel(S.li + 1);
      }
      break;
    case 'zoom':
      if (S.modeT > ZOOM_T || (pressed && S.modeT > 0.5)) startLevel(S.li);
      break;
    case 'done':
      if (pressed && S.modeT > 0.5) {
        S.throws = 0;
        S.fullRun = true;
        startLevel(0);
      }
      break;
  }
}

// ======================================================================= drawing helpers
function font(px, weight = 700, family = MONO) {
  ctx.font = `${weight} ${px * LAY.FS}px ${family}`;
}

function text(str, x, y, { px = 20, color = COL.white, align = 'left', base = 'alphabetic', weight = 700, family = MONO } = {}) {
  font(px, weight, family);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.fillText(str, x, y);
}

function wrap(str, maxW, px, weight = 700, family = MONO) {
  font(px, weight, family);
  const out = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const t = line ? `${line} ${word}` : word;
      if (ctx.measureText(t).width > maxW && line) {
        out.push(line);
        line = word;
      } else line = t;
    }
    out.push(line);
  }
  return out;
}

function box(x, y, w, h, edge = COL.magenta) {
  ctx.fillStyle = COL.msgBg;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
}

/** Neon title: a dim halo (four offset copies) under a bright core, as in Lunar Lander. */
function neon(str, x, y, px, core = COL.magenta, halo = COL.halo, align = 'center') {
  const o = 2.5 * LAY.FS;
  for (const [dx, dy] of [[-o, -o], [o, -o], [-o, o], [o, o]]) text(str, x + dx, y + dy, { px, align, color: halo });
  text(str, x, y, { px, align, color: core });
}

/** Volleyball: yellow, ink outline, two seams and a glint. */
function drawBall(x, y, r = 7) {
  ctx.fillStyle = COL.ball;
  ctx.strokeStyle = COL.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = COL.flame;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x - r * 1.1, y, r * 1.1, -0.75, 0.75);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + r * 1.1, y, r * 1.1, Math.PI - 0.75, Math.PI + 0.75);
  ctx.stroke();
  dot(x - r * 0.35, y - r * 0.4, r * 0.25, COL.white);
}

/** Four-point pixel sparkle. */
function sparkle(x, y, s, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x - s * 0.3, y - s, s * 0.6, 2 * s);
  ctx.fillRect(x - s, y - s * 0.3, 2 * s, s * 0.6);
}

/** Burst of sparkles around a catch. */
function catchBurst(x, y) {
  const grow = Math.min(1, S.modeT * 2.5);
  for (let i = 0; i < 10; i++) {
    const a = (i * 2 * Math.PI) / 10 + 0.3 * S.modeT;
    const d = 14 + (i % 2 ? 22 : 34) * grow;
    const s = 3 + 2.5 * (0.5 + 0.5 * Math.sin(S.t * 9 + i * 1.7));
    sparkle(x + d * Math.cos(a), y + d * Math.sin(a), s, i % 3 === 0 ? COL.good : i % 2 ? COL.white : COL.msg);
  }
}

// Background: a chunky purple nebula (same layered sines as Lunar Lander,
// drawn nearest-neighbour from a low-res buffer) and twinkling stars.
let bgCache = null;

function background() {
  if (bgCache && bgCache.W === LAY.W && bgCache.H === LAY.H) return bgCache;
  const cell = 5;
  const w = Math.ceil(LAY.W / cell);
  const h = Math.ceil(LAY.H / cell);
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  const img = g.createImageData(w, h);
  let seed = 7;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const NEB = [[0, 0, 0], [18, 8, 38], [36, 13, 66], [61, 20, 97]];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const X = x / 2;
      const Y = y / 2;
      const n = Math.sin(X / 11 + Y / 7) + 0.7 * Math.sin(X / 6.5 - Y / 9) + 0.5 * Math.sin((X - Y) / 4.3) + 0.6 * rnd();
      const c = NEB[n > 2 ? 3 : n > 1.6 ? 2 : n > 1.1 ? 1 : 0];
      const o = 4 * (y * w + x);
      img.data[o] = c[0];
      img.data[o + 1] = c[1];
      img.data[o + 2] = c[2];
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const stars = [];
  const n = Math.round(w * h * 0.012);
  for (let i = 0; i < n; i++) {
    stars.push({ x: Math.floor(rnd() * w) * cell, y: Math.floor(rnd() * h) * cell, ph: 6.3 * rnd(), big: rnd() < 0.06 });
  }
  bgCache = { W: LAY.W, H: LAY.H, cv, cell, stars };
  return bgCache;
}

function drawBackground() {
  const b = background();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(b.cv, 0, 0, b.cv.width * b.cell, b.cv.height * b.cell);
  ctx.imageSmoothingEnabled = true;
  for (const s of b.stars) {
    const on = Math.sin(3 * S.t + s.ph) > 0.3;
    const c = on ? COL.white : 'rgb(115,115,128)';
    if (s.big) {
      sparkle(s.x + b.cell / 2, s.y + b.cell / 2, b.cell * (on ? 1.3 : 1), c);
    } else {
      ctx.fillStyle = c;
      ctx.fillRect(s.x, s.y, b.cell * 0.8, b.cell * 0.8);
    }
  }
}

function arrow(x0, y0, x1, y1, color, width = 3, dash = null) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 1) return;
  const hl = Math.min(14, len * 0.45);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1 - hl * 0.7 * Math.cos(a), y1 - hl * 0.7 * Math.sin(a));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x1 - hl * Math.cos(a - 0.4), y1 - hl * Math.sin(a - 0.4));
  ctx.lineTo(x1 - hl * Math.cos(a + 0.4), y1 - hl * Math.sin(a + 0.4));
  ctx.closePath();
  ctx.fill();
}

function polyline(pts, color, width = 2, dash = null) {
  if (pts.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function dot(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.fill();
}

// ======================================================================= station scene
const SCENE_CY = 452;
const K = 7.4; // px per metre on the station

/** Panel transform: physics (x, y-up, metres) in a frame rotated by `rot` -> screen. */
function stationPanel(cx, rot, k = K) {
  return {
    cx,
    k,
    rot,
    s(pt) {
      const [x, y] = PH.rot2(pt, rot);
      return [cx + x * k, SCENE_CY - y * k];
    },
  };
}

function drawStation(pp, L, alpha = 1) {
  const { k } = pp;
  const R = P.R;
  ctx.save();
  ctx.globalAlpha = alpha;
  const [cx, cy] = pp.s([0, 0]);
  const ring = (r0, r1, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r1 * k, 0, 2 * Math.PI);
    ctx.arc(cx, cy, r0 * k, 0, 2 * Math.PI, true);
    ctx.fill();
  };
  const seg = (a, r0, r1) => {
    const [x0, y0] = pp.s([r0 * Math.cos(a), r0 * Math.sin(a)]);
    const [x1, y1] = pp.s([r1 * Math.cos(a), r1 * Math.sin(a)]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  // cabin air: dims the stars inside the ring
  ctx.fillStyle = 'rgba(12,6,30,0.6)';
  ctx.beginPath();
  ctx.arc(cx, cy, R * k, 0, 2 * Math.PI);
  ctx.fill();
  // spokes: grey truss with a gold foil stripe
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    ctx.strokeStyle = COL.ink;
    ctx.lineWidth = 2.2 * k;
    seg(a, 2.5, R);
    ctx.strokeStyle = COL.frame;
    ctx.lineWidth = 1.6 * k;
    seg(a, 2.5, R);
    ctx.strokeStyle = COL.foil;
    ctx.lineWidth = 0.5 * k;
    seg(a, 3.2, R - 0.6);
  }
  ctx.lineCap = 'butt';
  // hull: outline, grey frame, light floor, gold foil skin
  ring(R - 0.25, R + 3.25, COL.ink);
  ring(R, R + 3, COL.frame);
  ring(R, R + 0.6, COL.hull);
  ring(R + 2.4, R + 3, COL.foil);
  // panel seams (they make the spin visible)
  ctx.strokeStyle = COL.ink;
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) seg((i / 24) * 2 * Math.PI, R + 0.6, R + 3);
  // portholes, some lit
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) / 24) * 2 * Math.PI;
    const [x, y] = pp.s([(R + 1.5) * Math.cos(a), (R + 1.5) * Math.sin(a)]);
    const lit = (i * 7) % 5 < 2;
    dot(x, y, 0.62 * k, COL.ink);
    dot(x, y, 0.45 * k, lit ? COL.msg : COL.window);
  }
  // blinking beacons on the rim
  for (const a of [0, Math.PI]) {
    const [x, y] = pp.s([(R + 3.4) * Math.cos(a), (R + 3.4) * Math.sin(a)]);
    dot(x, y, 0.45 * k, (S.t + (a ? 0.5 : 0)) % 1 < 0.5 ? COL.red : COL.frame);
  }
  // hub: gold foil drum
  dot(cx, cy, 3.2 * k, COL.ink);
  dot(cx, cy, 3 * k, COL.foil);
  dot(cx, cy, 2 * k, COL.foilDk);
  dot(cx, cy, 1.2 * k, COL.frame);
  dot(cx - 0.35 * k, cy - 0.35 * k, 0.35 * k, COL.hull);
  if (L.target.via) {
    ctx.strokeStyle = COL.magenta;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, L.target.via * k, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

/**
 * Chibi astronaut standing on the floor at angle `spot.ang` (crew frame), or
 * floating at the hub with `up` as head direction. Drawn larger than life,
 * but scaled so the hands sit exactly at the physics hand height (P.hand
 * above the floor, or the hub centre), where throws start and end.
 * `accent` colours the belt, gloves and antenna; `seed` offsets the blink.
 * `hold`: cup the hands around a ball at the hand point. `reach`: a
 * screen point (the ball) the hands stretch toward when it comes close.
 */
const CREW_S = 2.8; //            metres per figure unit
const HAND_Y = P.hand / CREW_S; // hand height in figure units

function drawCrew(pp, spot, accent, up = [0, 1], seed = 0, { hold = false, reach = null } = {}) {
  const s = CREW_S;
  let F;
  let u;
  if (spot.at === 'hub') {
    u = up;
    F = [-u[0] * P.hand, -u[1] * P.hand]; // hands at the hub centre
  } else {
    const a = spot.ang;
    F = [P.R * Math.cos(a), P.R * Math.sin(a)];
    u = [-Math.cos(a), -Math.sin(a)];
  }
  const [fx, fy] = pp.s(F);
  const [ux, uy] = pp.s([F[0] + u[0], F[1] + u[1]]);
  const rot = Math.atan2(uy - fy, ux - fx) + Math.PI / 2;
  const m = s * pp.k;

  // hand positions in figure units
  const shoulder = [[-0.25, -0.66], [0.25, -0.66]];
  let hands = hold
    ? [[-0.13, -HAND_Y], [0.13, -HAND_Y]]
    : [[-0.5, -0.5], [0.5, -0.5]]; // open arms, ready to catch
  if (reach) {
    const dx = reach[0] - fx;
    const dy = reach[1] - fy;
    const c = Math.cos(-rot);
    const sn = Math.sin(-rot);
    const bx = (c * dx - sn * dy) / m;
    const by = (sn * dx + c * dy) / m;
    const d = Math.hypot(bx, by + HAND_Y);
    const w = Math.min(1, Math.max(0, 1 - (d - 0.25) / 1.1));
    hands = hands.map(([hx, hy], i) => {
      let x = hx + ((bx + (i ? 0.13 : -0.13)) - hx) * w;
      let y = hy + (by - hy) * w;
      const [sx, sy] = shoulder[i];
      const l = Math.hypot(x - sx, y - sy);
      if (l > 0.85) {
        x = sx + ((x - sx) * 0.85) / l;
        y = sy + ((y - sy) * 0.85) / l;
      }
      return [x, y];
    });
  }

  ctx.save();
  ctx.translate(fx, fy);
  ctx.rotate(rot);
  ctx.scale(m, m); // local units: one figure unit, y up = negative
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const lw = 0.08;
  const blob = (draw, fill) => {
    ctx.beginPath();
    draw();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = COL.ink;
    ctx.lineWidth = lw;
    ctx.stroke();
  };
  const rr = (x, y, w, h, r) => () => ctx.roundRect(x, y, w, h, r);
  const circ = (x, y, r) => () => ctx.arc(x, y, r, 0, 2 * Math.PI);
  const limb = (x0, y0, x1, y1) => {
    for (const [w, c] of [[0.3, COL.ink], [0.17, COL.white]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  };
  // boots, suit, belt, chest plate
  blob(rr(-0.32, -0.16, 0.27, 0.16, 0.07), COL.frame);
  blob(rr(0.05, -0.16, 0.27, 0.16, 0.07), COL.frame);
  blob(rr(-0.3, -0.8, 0.6, 0.66, 0.15), COL.white);
  ctx.fillStyle = accent;
  ctx.fillRect(-0.27, -0.42, 0.54, 0.08);
  ctx.fillStyle = COL.hull;
  ctx.fillRect(-0.09, -0.72, 0.18, 0.13);
  // antenna
  ctx.strokeStyle = COL.ink;
  ctx.lineWidth = 0.05;
  ctx.beginPath();
  ctx.moveTo(0.22, -1.55);
  ctx.lineTo(0.33, -1.8);
  ctx.stroke();
  blob(circ(0.33, -1.82, 0.07), (S.t + seed) % 1.2 < 0.6 ? accent : COL.white);
  // big round helmet, dark visor, glowing eyes that blink
  blob(circ(0, -1.12, 0.5), COL.white);
  blob(rr(-0.35, -1.34, 0.7, 0.44, 0.19), COL.window);
  const blink = (S.t * 0.8 + seed) % 3.3 < 0.12;
  ctx.fillStyle = COL.hud;
  for (const ex of [-0.13, 0.13]) {
    if (blink) ctx.fillRect(ex - 0.065, -1.13, 0.13, 0.035);
    else {
      ctx.beginPath();
      ctx.arc(ex, -1.12, 0.06, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(0.19, -1.25, 0.07, 0.04, -0.5, 0, 2 * Math.PI);
  ctx.fill();
  // arms and gloves in front
  hands.forEach(([hx, hy], i) => limb(...shoulder[i], hx, hy));
  hands.forEach(([hx, hy]) => blob(circ(hx, hy, 0.1), accent));
  ctx.restore();
}

function drawStationScene(which, alpha = 1, kMul = 1) {
  const L = level();
  const crew = which === 'crew';
  const th = S.shot && S.mode !== 'aim' && S.mode !== 'charge' ? S.shot : null;
  const frameRot = crew ? 0 : S.theta;
  const pp = stationPanel(PW / 2, frameRot, K * kMul);
  const setup = PH.stationSetup(L);
  const { omega, p0, ref } = setup;

  drawStation(pp, L, alpha);
  if (alpha < 1) return;

  // naive line: straight at the target
  if (crew && L.target.at !== 'self') {
    polyline([pp.s(p0), pp.s(setup.target)], COL.faint, 1.5, [4, 8]);
  }

  // inertial view: where the target has been carried during the flight
  if (!crew && th && L.target.at === 'rim') {
    const a0 = L.target.ang + th.theta0;
    const rc = (P.R - P.hand) * pp.k;
    const [cx, cy] = pp.s([0, 0]);
    ctx.strokeStyle = 'rgba(245,244,239,0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, rc, -(a0 + omega * S.tau), -a0);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // the ball in flight (drawn before the crew so it lands in their gloves)
  const self = L.target.at === 'self';
  let ballS = null;
  if (th) {
    const t = Math.min(S.tau, th.tEnd);
    const pts = [];
    const pos = (tt) =>
      crew ? PH.ballRotating(th, tt) : PH.rot2(PH.ballInertial(th, tt), th.theta0 - frameRot);
    for (let i = 0; i <= 80; i++) pts.push(pp.s(pos((t * i) / 80)));
    polyline(pts, COL.ball, 2.5);
    ballS = pp.s(pos(t));
    drawBall(...ballS, 6);
  }
  const holding = !th && ['aim', 'charge', 'intro', 'title'].includes(S.mode);
  if (holding) drawBall(...pp.s(p0), 6); // ball in hand

  // crew: the catcher reaches for the ball as it arrives
  const late = th && (S.mode === 'result' || S.tau > 0.5 * th.tEnd);
  if (!self) drawCrew(pp, L.target, COL.hud, [-ref[0], -ref[1]], 1.7, { reach: late ? ballS : null });
  drawCrew(pp, L.thrower, COL.flame, ref, 0, { hold: holding, reach: self && late ? ballS : null });
  if (ballS) landing(...ballS, th.outcome === 'catch');

  // ghosts of earlier throws (crew view only)
  if (crew) {
    for (const g of S.ghosts) {
      if (g === th) continue; // the live throw is drawn on its own
      const pts = [];
      for (let i = 0; i <= 60; i++) pts.push(pp.s(PH.ballRotating(g, (g.tEnd * i) / 60)));
      polyline(pts, g.outcome === 'catch' ? 'rgba(51,255,102,0.4)' : 'rgba(255,235,89,0.25)', 2);
    }
  }

  // aim / wind-up
  if (S.mode === 'aim' || S.mode === 'charge' || S.mode === 'intro' || S.mode === 'title') {
    const dir = PH.rot2(ref, S.aim);
    const v = S.mode === 'charge' ? windToSpeed(S.wind) : 8;
    const lenM = v * 0.8;
    const a0 = pp.s(p0);
    if (crew) {
      // sweep arc and last-attempt tick
      const r = 7;
      const [hx, hy] = a0;
      const base = Math.atan2(ref[1], ref[0]);
      ctx.strokeStyle = COL.faint;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hx, hy, r * pp.k, -(base + P.aimSpan), -(base - P.aimSpan));
      ctx.stroke();
      if (S.last) {
        const d = PH.rot2(ref, S.last.aim);
        const t0 = pp.s([p0[0] + d[0] * (r - 1), p0[1] + d[1] * (r - 1)]);
        const t1 = pp.s([p0[0] + d[0] * (r + 1), p0[1] + d[1] * (r + 1)]);
        polyline([t0, t1], COL.hud, 3);
      }
      if (S.coach) {
        const d = PH.rot2(ref, S.coach.offset);
        const L2 = S.coach.speed * 0.8;
        arrow(...a0, ...pp.s([p0[0] + d[0] * L2, p0[1] + d[1] * L2]), COL.coach, 2, [6, 5]);
      }
      arrow(...a0, ...pp.s([p0[0] + dir[0] * lenM, p0[1] + dir[1] * lenM]), COL.flame, 4);
    } else {
      // outside view: the floor's velocity plus the throw = the real launch velocity
      const fv = [-omega * p0[1], omega * p0[0]];
      const fl = [fv[0] * 0.8, fv[1] * 0.8];
      if (Math.hypot(...fv) > 0.01) {
        arrow(...a0, ...pp.s([p0[0] + fl[0], p0[1] + fl[1]]), COL.hud, 3);
      }
      arrow(...a0, ...pp.s([p0[0] + dir[0] * lenM, p0[1] + dir[1] * lenM]), 'rgba(255,128,26,0.6)', 2, [5, 5]);
      if (S.mode === 'charge') {
        const tot = [dir[0] * lenM + fl[0], dir[1] * lenM + fl[1]];
        arrow(...a0, ...pp.s([p0[0] + tot[0], p0[1] + tot[1]]), COL.ball, 3);
      }
    }
  }

}

/** Result cue at the ball: a green ring and sparkles on a catch, a red ring on a miss. */
function landing(x, y, caught) {
  if (S.mode !== 'result') return;
  ctx.strokeStyle = caught ? COL.good : COL.bad;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, 2 * Math.PI);
  ctx.stroke();
  if (caught) catchBurst(x, y);
}

// ======================================================================= Earth scene
let earthCache = null;

function earthView(L) {
  if (earthCache && earthCache.L === L) return earthCache;
  const f = (L.view.lat * Math.PI) / 180;
  const l = (L.view.lon * Math.PI) / 180;
  const c = PH.geo(L.view.lat, L.view.lon);
  const e = [-Math.sin(l), Math.cos(l), 0];
  const n = [-Math.sin(f) * Math.cos(l), -Math.sin(f) * Math.sin(l), Math.cos(f)];
  const setup = PH.earthSetup(L);
  // great circle site -> target (the "straight" line)
  const gc = [];
  for (let i = 0; i <= 60; i++) {
    const t = i / 60;
    const s = Math.sin((1 - t) * setup.psi) / Math.sin(setup.psi);
    const q = Math.sin(t * setup.psi) / Math.sin(setup.psi);
    gc.push([0, 1, 2].map((j) => (setup.site[j] * s + setup.target[j] * q) * P.RE));
  }
  earthCache = { L, c, e, n, setup, gc };
  return earthCache;
}

function earthPanel(cx, ev, spin, kMul = 1) {
  const sc = ((PW - 60) / ev.L.view.span) * kMul;
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return {
    sc,
    cx,
    /** Earth-fixed point (m) -> screen; spin rotates it into the inertial view. */
    s(r, ground = true) {
      const q = ground && spin ? PH.rotZ(r, spin) : r;
      return [cx + dot3(q, ev.e) * sc, SCENE_CY - dot3(q, ev.n) * sc];
    },
    front(r, ground = true) {
      const q = ground && spin ? PH.rotZ(r, spin) : r;
      return dot3(q, ev.c) > 0;
    },
  };
}

// Pixel-art Earth like Lunar Lander's: oceans, made-up continents, ice caps,
// cloud speckle, a night side and an atmosphere rim, rendered per pixel into
// a low-res buffer (4 virtual px per pixel) and drawn nearest-neighbour.
// Continents are fixed to the Earth, so they turn in the space view. The
// launch site and target always sit on land.
const EPAL = {
  ocean: [51, 115, 230],
  oceanDk: [38, 89, 191],
  land: [64, 179, 89],
  landDk: [46, 135, 66],
  ice: [235, 242, 255],
  nOcean: [15, 38, 102],
  nLand: [43, 38, 61],
  atmo: [115, 191, 255],
};
const GLOBE_PX = 4;
const globeBufs = {};

function landNoise(x, y, z) {
  return (
    Math.sin(2.1 * x + 1.3 * y - 0.7 * z + 0.4) +
    0.8 * Math.sin(-1.2 * x + 2.7 * y + 1.9 * z + 2.1) +
    0.6 * Math.sin(3.3 * x - 0.4 * y + 2.6 * z + 4.2) +
    0.45 * Math.sin(-2.8 * x - 3.1 * y + 0.9 * z + 1.0) +
    0.35 * Math.sin(5.1 * x + 2.2 * y - 4.0 * z + 3.3)
  );
}

function globeImage(key, ev, spin, rb) {
  const b = globeBufs[key];
  if (b && b.L === ev.L && b.spin === spin && b.rb === rb) return b;
  const N = 2 * rb + 4;
  const cv = b?.cv || document.createElement('canvas');
  cv.width = N;
  cv.height = N;
  const g = cv.getContext('2d');
  const img = g.createImageData(N, N);
  const { e, n, c, setup } = ev;
  const cs = Math.cos(spin);
  const sn = Math.sin(spin);
  const anchors = [setup.site, setup.target];
  const sun = [0.45, 0.35, 0.82];
  const put = (o, col) => {
    img.data[o] = col[0];
    img.data[o + 1] = col[1];
    img.data[o + 2] = col[2];
    img.data[o + 3] = 255;
  };
  const rim = (1 + 1.6 / rb) ** 2;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const X = (i + 0.5 - N / 2) / rb;
      const Y = -(j + 0.5 - N / 2) / rb;
      const d = X * X + Y * Y;
      const o = 4 * (j * N + i);
      if (d > 1) {
        if (d < rim) put(o, EPAL.atmo);
        continue;
      }
      const Z = Math.sqrt(1 - d);
      // view -> inertial -> Earth-fixed (undo the spin)
      const q0 = X * e[0] + Y * n[0] + Z * c[0];
      const q1 = X * e[1] + Y * n[1] + Z * c[1];
      const q2 = X * e[2] + Y * n[2] + Z * c[2];
      const x = cs * q0 + sn * q1;
      const y = -sn * q0 + cs * q1;
      const z = q2;
      let h = landNoise(x, y, z);
      for (const a of anchors) {
        const dd = (x - a[0]) ** 2 + (y - a[1]) ** 2 + (z - a[2]) ** 2;
        h += 1.3 * Math.max(0, 1 - dd / 0.06);
      }
      const land = h > 0.9;
      const ice = Math.abs(z) > 0.975 || (Math.abs(z) > 0.95 && (i + j) % 2 === 0);
      const cloud = Math.sin(6 * x + 4 * y - 3 * z + 1) + Math.sin(-5 * x + 7 * y + 2 * z + 2) + Math.sin(3 * x - 6 * y + 8 * z) > 2.15 && (i + j) % 2 === 0;
      const lit = X * sun[0] + Y * sun[1] + Z * sun[2];
      const night = lit < -0.3 || (lit < -0.12 && (i + j) % 2 === 0);
      const edge = d > 0.85;
      let col;
      if (night) col = land ? EPAL.nLand : EPAL.nOcean;
      else if (ice || cloud) col = EPAL.ice;
      else if (land) col = edge ? EPAL.landDk : EPAL.land;
      else col = edge ? EPAL.oceanDk : EPAL.ocean;
      put(o, col);
    }
  }
  g.putImageData(img, 0, 0);
  globeBufs[key] = { L: ev.L, spin, rb, cv, N };
  return globeBufs[key];
}

function drawGlobe(ep, ev, key, spin, alpha = 1) {
  const Rpx = P.RE * ep.sc;
  const rb = Math.max(6, Math.round(Rpx / GLOBE_PX));
  const gi = globeImage(key, ev, spin, rb);
  const scale = Rpx / rb;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(gi.cv, ep.cx - (gi.N / 2) * scale, SCENE_CY - (gi.N / 2) * scale, gi.N * scale, gi.N * scale);
  ctx.imageSmoothingEnabled = true;
  // poles
  for (const z of [1, -1]) {
    const r = [0, 0, z * P.RE];
    if (ep.front(r)) {
      const [x, y] = ep.s(r);
      sparkle(x, y, 5, COL.magenta);
      text(z > 0 ? 'N' : 'S', x + 10, y - 8, { px: 18, color: COL.magenta });
    }
  }
  ctx.restore();
}

/**
 * Tiny rocket. On the pad it stands on (x, y); in flight (`fly`) it is
 * centred on (x, y) with its nose along `ang` (screen radians). `flame` 0..1.
 */
function drawRocket(x, y, { ang = -Math.PI / 2, flame = 0, fly = false } = {}) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang + Math.PI / 2);
  ctx.scale(1.4, 1.4);
  if (fly) ctx.translate(0, 18);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COL.ink;
  ctx.lineWidth = 2;
  if (flame > 0) {
    const f = 6 + 10 * flame + 3 * Math.random();
    ctx.fillStyle = COL.flame;
    ctx.beginPath();
    ctx.moveTo(-4, -4);
    ctx.lineTo(0, -4 + f);
    ctx.lineTo(4, -4);
    ctx.fill();
    ctx.fillStyle = COL.msg;
    ctx.fillRect(-1.5, -4, 3, f * 0.6);
  }
  ctx.fillStyle = COL.red; // fins
  ctx.beginPath();
  ctx.moveTo(-5, -14);
  ctx.lineTo(-10, -3);
  ctx.lineTo(10, -3);
  ctx.lineTo(5, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = COL.white; // body + nose
  ctx.beginPath();
  ctx.moveTo(-5, -5);
  ctx.lineTo(-5, -22);
  ctx.quadraticCurveTo(0, -34, 5, -22);
  ctx.lineTo(5, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  dot(0, -18, 2.6, COL.window);
  dot(0, -18, 1.6, COL.hud);
  ctx.restore();
}

/** Empty launch pad, once the rocket has gone. */
function drawPad(x, y) {
  ctx.fillStyle = COL.frame;
  ctx.strokeStyle = COL.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x - 11, y - 4, 22, 7, 2);
  ctx.fill();
  ctx.stroke();
  dot(x, y - 6, 2.5, S.t % 1 < 0.5 ? COL.red : COL.frame);
}

/** Target: pulsing green beacon ring with a little flag. */
function drawTarget(x, y, r) {
  const pulse = 0.5 + 0.5 * Math.sin(S.t * 4);
  ctx.strokeStyle = COL.ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = COL.good;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.strokeStyle = `rgba(51,255,102,${0.5 * (1 - pulse)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r + 4 + 10 * pulse, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = COL.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 22);
  ctx.stroke();
  ctx.fillStyle = COL.magenta;
  ctx.beginPath();
  ctx.moveTo(x, y - 22);
  ctx.lineTo(x + 12, y - 18);
  ctx.lineTo(x, y - 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  dot(x, y, 3, S.t % 1 < 0.5 ? COL.good : COL.white);
}

function drawEarthScene(which, alpha = 1, kMul = 1) {
  const L = level();
  const ev = earthView(L);
  const ground = which === 'crew';
  const shot = S.shot && S.mode !== 'aim' && S.mode !== 'charge' ? S.shot : null;
  const spin = ground ? 0 : P.omegaE * (shot ? S.tau : 0);
  const cx = PW / 2;
  const ep = earthPanel(cx, ev, spin, kMul);
  const { setup } = ev;
  const RE = P.RE;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 84, PW, 700);
  ctx.clip();
  drawGlobe(ep, ev, which, spin, alpha);
  if (alpha < 1) {
    ctx.restore();
    return;
  }

  // straight line to the target, then the target zone and site
  polyline(ev.gc.map((r) => ep.s(r)), 'rgba(255,255,255,0.55)', 2, [4, 8]);
  const tgt = ep.s(setup.target.map((v) => v * RE));
  drawTarget(tgt[0], tgt[1], Math.max(7, L.catch * ep.sc));
  const site3 = setup.site.map((v) => v * RE);
  const [sx, sy] = ep.s(site3);
  if (shot) drawPad(sx, sy);

  const { e: east, n: north } = PH.eastNorth(setup.site);
  const azDir = (az) => [0, 1, 2].map((i) => Math.cos(az) * north[i] + Math.sin(az) * east[i]);
  const tip = (az, len) => {
    const d = azDir(az);
    return [0, 1, 2].map((i) => site3[i] + d[i] * len);
  };

  // aim
  if (S.mode === 'aim' || S.mode === 'charge' || S.mode === 'intro' || S.mode === 'title') {
    const base = 1.1e6;
    const len = S.mode === 'charge' ? base * (0.6 + 0.8 * S.wind) : base;
    if (ground) {
      // sweep fan and last-attempt tick
      const fan = [];
      for (let i = 0; i <= 20; i++) fan.push(ep.s(tip(setup.az0 - P.earthAimSpan + (2 * P.earthAimSpan * i) / 20, base * 0.75)));
      polyline(fan, COL.faint, 2);
      if (S.last) polyline([ep.s(tip(setup.az0 + S.last.aim, base * 0.65)), ep.s(tip(setup.az0 + S.last.aim, base * 0.85))], COL.hud, 3);
      if (S.coach) arrow(sx, sy, ...ep.s(tip(setup.az0 + S.coach.dAz, base * (0.6 + 0.8 * ((S.coach.k - P.kMin) / (P.kMax - P.kMin))))), COL.coach, 2, [6, 5]);
      arrow(sx, sy, ...ep.s(tip(setup.az0 + S.aim, len)), COL.flame, 4);
    } else {
      // ground velocity of the launch site (eastward), in the inertial view
      const vg = P.omegaE * RE * Math.cos((L.site.lat * Math.PI) / 180);
      const ge = [0, 1, 2].map((i) => site3[i] + east[i] * vg * 1500);
      arrow(sx, sy, ...ep.s(ge), COL.hud, 4);
    }
    drawRocket(sx, sy, { flame: S.mode === 'charge' ? S.wind : 0 });
  }

  // trajectory
  if (shot) {
    const fl = shot.real;
    const pts = [];
    let cur = null;
    for (let i = 0; i < fl.samples.length; i++) {
      const sm = fl.samples[i];
      let r = sm.r;
      let t = sm.t;
      if (t > S.tau) {
        // interpolate to the current time
        const a = fl.samples[i - 1];
        const f = (S.tau - a.t) / (t - a.t);
        r = [0, 1, 2].map((j) => a.r[j] + (sm.r[j] - a.r[j]) * f);
        t = S.tau;
      }
      const q = ground ? PH.toEarthFixed(r, t) : r;
      cur = ep.s(q, false);
      pts.push(cur);
      if (sm.t > S.tau) break;
    }
    if (S.mode === 'result' && ground) {
      // the same shot over a non-rotating Earth
      polyline(shot.still.samples.map((sm) => ep.s(sm.r, false)), 'rgba(255,255,255,0.6)', 2, [6, 6]);
      const mid = shot.still.samples[Math.floor(shot.still.samples.length / 2)].r;
      const [mx, my] = ep.s(mid, false);
      text('if Earth did not spin', mx, my - 14, { px: 14, align: 'center', color: COL.white });
    }
    polyline(pts, COL.ink, 6);
    polyline(pts, COL.ball, 3);
    if (cur) {
      // nose along the path: direction from the last clearly different point
      let ang = -Math.PI / 2;
      for (let i = pts.length - 2; i >= 0; i--) {
        const dx = cur[0] - pts[i][0];
        const dy = cur[1] - pts[i][1];
        if (dx * dx + dy * dy > 4) {
          ang = Math.atan2(dy, dx);
          break;
        }
      }
      landing(cur[0], cur[1], shot.outcome === 'catch');
      // short engine burn after lift-off, then a coast
      drawRocket(cur[0], cur[1], { ang, fly: true, flame: S.tau < 0.08 * fl.tImp ? 1 : 0 });
    }
  }
  ctx.restore();
}

// ======================================================================= HUD
function fmtAim(rad, earth) {
  const d = (rad * 180) / Math.PI;
  if (Math.abs(d) < 0.05) return '0.0° (straight at it)';
  // station: + = left; Earth azimuth: + = right
  const left = earth ? d < 0 : d > 0;
  return `${Math.abs(d).toFixed(1)}° ${left ? 'LEFT' : 'RIGHT'}`;
}

/** Title, frame and level facts at the top of a panel (panel-local coordinates). */
function drawPanelHeader(which) {
  const L = level();
  const earth = L.kind === 'earth';
  const crew = which === 'crew';
  const title = crew ? (earth ? 'GROUND VIEW' : 'CREW VIEW') : earth ? 'SPACE VIEW' : 'OUTSIDE VIEW';
  text(title, 24, 40, { px: 24, color: COL.msg });
  text(crew ? 'rotating frame' : 'inertial frame', 24, 68, { px: 16, color: COL.hudDim });
  if (crew) {
    text(`${S.li + 1}/${LEVELS.length}  ${L.name}`, PW - 24, 40, { px: 20, align: 'right', color: COL.magenta });
    let facts;
    if (earth) {
      const ev = earthView(L);
      const vg = P.omegaE * P.RE * Math.cos((L.site.lat * Math.PI) / 180);
      facts = `${Math.round((ev.setup.psi * P.RE) / 1e3).toLocaleString('en-US')} km · site ${vg.toFixed(0)} m/s east`;
    } else {
      const w = PH.spinRate(L.g);
      facts = `${L.g.toFixed(1)} g · ${((w * 60) / (2 * Math.PI)).toFixed(1)} rpm · floor ${(w * (P.R - P.hand)).toFixed(1)} m/s`;
    }
    text(facts, PW - 24, 68, { px: 16, align: 'right', color: COL.hud });
  } else if (S.shot && (S.mode === 'flight' || S.mode === 'result')) {
    let clock;
    if (earth) {
      const m = Math.floor(S.tau / 60);
      const s = Math.floor(S.tau % 60);
      const turned = ((P.omegaE * S.tau * 180) / Math.PI).toFixed(1);
      clock = `T+${m}:${String(s).padStart(2, '0')} ×${Math.round(S.warp)} · Earth turned ${turned}°`;
    } else {
      const turned = (PH.spinRate(L.g) * S.tau * 180) / Math.PI;
      clock = `t ${S.tau.toFixed(1)} s${S.warp > 1.05 ? ` ×${S.warp.toFixed(1)}` : ''} · turned ${turned.toFixed(0)}°`;
    }
    text(clock, PW - 24, 68, { px: 16, align: 'right', color: COL.hud });
  }
}

function stripBackground() {
  ctx.fillStyle = COL.msgBg;
  ctx.fillRect(0, 0, PW, STRIP);
  ctx.strokeStyle = COL.magentaDim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(PW, 0);
  ctx.stroke();
}

/** Wind-up meter and aim/speed readout (strip-local coordinates). */
function drawMeter() {
  const L = level();
  const earth = L.kind === 'earth';
  stripBackground();
  const bx = 24;
  const bw = PW - 48;
  const y0 = 18;
  ctx.fillStyle = COL.window;
  ctx.fillRect(bx, y0, bw, 18);
  const w = S.mode === 'charge' ? S.wind : S.last && S.mode !== 'aim' ? S.last.wind : 0;
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, COL.flame);
  grad.addColorStop(1, COL.msg);
  ctx.fillStyle = grad;
  ctx.globalAlpha = S.mode === 'charge' ? 1 : 0.45;
  ctx.fillRect(bx, y0, bw * w, 18);
  ctx.globalAlpha = 1;
  for (let x = bx + 20; x < bx + bw; x += 20) { // pixel segments
    ctx.fillStyle = COL.msgBg;
    ctx.fillRect(x - 1.5, y0, 3, 18);
  }
  ctx.strokeStyle = COL.frame;
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, y0, bw, 18);
  if (earth) {
    const x1 = bx + bw * ((1 - P.kMin) / (P.kMax - P.kMin));
    polyline([[x1, y0 - 6], [x1, y0 + 24]], COL.white, 2);
    text('no-spin solution', x1, y0 + 42, { px: 13, align: 'center', color: COL.hudDim });
  }
  if (S.last) {
    const x2 = bx + bw * S.last.wind;
    polyline([[x2, y0 - 4], [x2, y0 + 22]], COL.hud, 3);
  }
  if (S.coach) {
    const cw = earth ? (S.coach.k - P.kMin) / (P.kMax - P.kMin) : (S.coach.speed - P.vMin) / (P.vMax - P.vMin);
    polyline([[bx + bw * cw, y0 - 4], [bx + bw * cw, y0 + 22]], COL.coach, 3, [4, 3]);
  }
  const shown = S.mode === 'charge' || S.last;
  const speed = windToSpeed(S.mode === 'charge' ? S.wind : S.last ? S.last.wind : 0);
  const spTxt = !shown ? '' : earth ? `${((speed * earthView(L).setup.v0) / 1e3).toFixed(2)} km/s` : `${speed.toFixed(1)} m/s`;
  text(`AIM ${fmtAim(S.aim, earth)}`, bx, 96, { px: 18, color: COL.hud });
  text(shown ? spTxt : earth ? 'HOLD TO POWER UP' : 'HOLD TO WIND UP', bx + bw, 96, { px: 18, align: 'right', color: shown ? COL.hud : COL.msg });
}

/** Throws, best, level progress and the hint (strip-local coordinates). */
function drawScore() {
  const L = level();
  stripBackground();
  text(`TRIES ${S.throws}`, 24, 36, { px: 20, color: COL.hud });
  font(20);
  const tw = ctx.measureText(`TRIES ${S.throws}`).width;
  text(S.best === null ? 'BEST —' : `BEST ${S.best}`, 24 + tw + 24, 36, { px: 16, color: COL.hudDim });
  for (let i = 0; i < LEVELS.length; i++) {
    const x = PW - 32 - (LEVELS.length - 1 - i) * 26;
    const done = i < S.li || (i === S.li && S.mode === 'result' && S.shot?.outcome === 'catch') || S.mode === 'done';
    ctx.strokeStyle = i === S.li ? COL.magenta : COL.frame;
    ctx.fillStyle = COL.good;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (LEVELS[i].kind === 'earth') ctx.arc(x, 28, 8, 0, 2 * Math.PI);
    else ctx.rect(x - 8, 20, 16, 16);
    if (done) ctx.fill();
    ctx.stroke();
  }
  if (S.misses >= 2 && (S.mode === 'aim' || S.mode === 'charge')) {
    wrap(`HINT: ${L.hint}`, PW - 48, 15)
      .slice(0, 2)
      .forEach((l, i) => text(l, 24, 68 + 24 * i, { px: 15, color: COL.ball }));
  }
}

function messageBox(lines, { y = LAY.H / 2, w = 1000, px = 22, title = null, edge = COL.magenta, titleCore = COL.magenta, titleHalo = COL.halo } = {}) {
  const W = LAY.W;
  w = Math.min(w, W - 32);
  const body = lines.flatMap((l) => (l === '' ? [''] : wrap(l, w - 60, px)));
  const lh = px * 1.45 * LAY.FS;
  const th = title ? 64 * LAY.FS : 0;
  const h = th + body.length * lh + 44;
  const x = (W - w) / 2;
  const top = Math.max(8, y - h / 2);
  box(x, top, w, h, edge);
  if (title) neon(title, W / 2, top + 52 * LAY.FS, 38, titleCore, titleHalo);
  body.forEach((l, i) => text(l, W / 2, top + th + 26 + (i + 0.75) * lh, { px, align: 'center', color: COL.msg }));
}

/** Result over the meter and score strips, so both views stay visible. */
function resultBar(r) {
  const core = r.edge === COL.good ? COL.good : COL.bad;
  const halo = r.edge === COL.good ? 'rgb(20,110,50)' : 'rgb(120,20,20)';
  const [, y0] = LAY.meter;
  if (!LAY.portrait) {
    box(10, y0 + 6, LAY.W - 20, STRIP - 14, r.edge);
    neon(r.title, 40, y0 + 66, 34, core, halo, 'left');
    const body = r.lines.flatMap((l) => wrap(l, LAY.W - 440, 17)).slice(0, 3);
    const top = y0 + 54 - ((body.length - 1) * 24) / 2;
    body.forEach((l, i) => text(l, 250, top + i * 24 + 6, { px: 17, color: i === 0 ? COL.msg : COL.hud }));
    text('PRESS ▸', LAY.W - 40, y0 + 66, { px: 16, align: 'right', color: COL.magenta });
  } else {
    box(10, y0 + 6, PW - 20, 2 * STRIP - 14, r.edge);
    neon(r.title, 30, y0 + 58, 30, core, halo, 'left');
    text('PRESS ▸', PW - 30, y0 + 52, { px: 16, align: 'right', color: COL.magenta });
    const body = r.lines.flatMap((l) => wrap(l, PW - 60, 16)).slice(0, 4);
    body.forEach((l, i) => text(l, 30, y0 + 100 + i * 28, { px: 16, color: i === 0 ? COL.msg : COL.hud }));
  }
}

function resultLines() {
  const L = level();
  const sh = S.shot;
  if (sh.outcome === 'catch') {
    const last = S.li === LEVELS.length - 1;
    return { title: L.kind === 'earth' ? 'HIT!' : 'CAUGHT!', edge: COL.good, lines: [last ? 'That was the last one.' : 'Press for the next level.'] };
  }
  let what;
  if (L.kind === 'earth') {
    const side = Math.abs(sh.cross) < 20e3 ? '' : `${Math.round(Math.abs(sh.cross) / 1e3)} km ${sh.cross > 0 ? 'LEFT' : 'RIGHT'}`;
    const lng = Math.abs(sh.along) < 20e3 ? '' : `${Math.round(Math.abs(sh.along) / 1e3)} km ${sh.along > 0 ? 'LONG' : 'SHORT'}`;
    what = `Missed by ${Math.round(sh.miss / 1e3)} km: ${[side, lng].filter(Boolean).join(', ')}.`;
  } else if (sh.outcome === 'floor') {
    what = 'Into the floor. Throw toward the hub side.';
  } else if (sh.outcome === 'gate') {
    what = `Missed the hub ring by ${(sh.gateMiss - L.target.via).toFixed(1)} m.`;
  } else if (L.target.at === 'hub') {
    what = `Passed ${sh.miss.toFixed(1)} m to the ${sh.side.toUpperCase()} of the hub.`;
  } else if (L.target.at === 'self') {
    what = `Came down ${sh.miss.toFixed(1)} m to your ${sh.side.toUpperCase()}.`;
  } else {
    what = `Landed ${sh.miss.toFixed(1)} m to the ${sh.side.toUpperCase()} of your crewmate.`;
  }
  const lines = [what];
  if (S.misses >= 2) lines.push(L.hint);
  if (S.coach && S.misses === COACH_AFTER) lines.push('Coach: the dashed green arrow shows one throw that works.');
  return { title: 'MISS', edge: COL.bad, lines };
}

// ======================================================================= render
function inPanel(which, draw) {
  const [ox, oy] = LAY[which];
  ctx.save();
  ctx.translate(ox, oy);
  draw();
  ctx.restore();
}

function smoothstep(t) {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
}

function render() {
  LAY = computeLayout();
  const view = makeView(size, { x0: 0, x1: LAY.W, y0: 0, y1: LAY.H }, false);
  view.applyScreen(ctx);
  ctx.fillStyle = COL.bg;
  ctx.fillRect(0, 0, size.width, size.height);
  view.apply(ctx);
  drawBackground();

  const zoom = S.mode === 'zoom';
  const e = zoom ? smoothstep(S.modeT / ZOOM_T) : 1;
  for (const which of ['crew', 'outside']) {
    inPanel(which, () => {
      if (zoom) {
        // the station shrinks away while Earth (seen from above the pole) grows in
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 84, PW, 700);
        ctx.clip();
        const pp = stationPanel(PW / 2, which === 'crew' ? 0 : S.theta, K * Math.pow(0.02, e));
        drawStation(pp, LEVELS[S.li - 1], 1 - e);
        ctx.restore();
        drawEarthScene(which, Math.min(1, e * 1.4), 0.15 + 0.85 * e);
      } else if (isEarth()) drawEarthScene(which);
      else drawStationScene(which);
      drawPanelHeader(which);
    });
  }
  ctx.strokeStyle = COL.magentaDim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (LAY.portrait) {
    ctx.moveTo(0, PH_);
    ctx.lineTo(PW, PH_);
  } else {
    ctx.moveTo(PW, 0);
    ctx.lineTo(PW, PH_);
  }
  ctx.stroke();
  inPanel('meter', drawMeter);
  inPanel('score', drawScore);

  const near = LAY.portrait ? 'Top' : 'Left';
  const far = LAY.portrait ? 'Bottom' : 'Right';
  if (zoom) {
    messageBox(['Seen from above the North Pole, Earth turns counterclockwise, like the station.', 'Same physics, bigger wheel: now you launch rockets.'], {
      y: LAY.portrait ? PH_ : 210,
      w: 1100,
      px: 21,
    });
  } else if (S.mode === 'title') {
    messageBox(
      [
        'Play catch on a spinning space station, then fire across a spinning Earth.',
        `${near}: what you see, turning with the station. ${far}: the view from outside, where every throw flies straight.`,
        '',
        'The arrow sweeps on its own. HOLD to freeze the aim and wind up, RELEASE to throw.',
        '',
        '> PRESS TO START <',
      ],
      { title: 'CORIOLIS CATCH', w: 1160, px: 21 },
    );
  } else if (S.mode === 'intro') {
    const L = level();
    messageBox([L.intro, '', '> PRESS TO PLAY <'], { title: `${S.li + 1}. ${L.name}`, w: 1000, px: 22 });
  } else if (S.mode === 'result') {
    resultBar(resultLines());
  } else if (S.mode === 'done') {
    messageBox(
      [
        `All ${LEVELS.length} targets in ${S.throws} tries.${S.fullRun ? ` Best: ${S.best}.` : ''}`,
        'The ball and the rocket never curved. You did.',
        '',
        '> PRESS TO PLAY AGAIN <',
      ],
      { title: 'MISSION COMPLETE', edge: COL.good, titleCore: COL.good, titleHalo: 'rgb(20,110,50)', w: 1000, px: 22 },
    );
  }
}

// ?level=N jumps straight to level N (for practice; no best score is kept).
const params = new URLSearchParams(location.search);
const startAt = Number(params.get('level'));
if (Number.isInteger(startAt) && startAt >= 1 && startAt <= LEVELS.length) {
  S.fullRun = false;
  startLevel(startAt - 1);
}
if (params.has('debug')) window.coriolis = { S, PH, LEVELS, release };

startLoop({ dt: P.dt, update, render });
