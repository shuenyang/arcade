// Single-Wheel Detumble: game flow, scoring and rendering.
//
// Mirrors initState / updateState / renderFrame from
// matlab/Single-Wheel Detumble.txt. The axes are 200 x 150 with y up
// (YDir normal), so world and physics share the same orientation.

import { startLoop } from '../common/loop.js';
import { createInput } from '../common/input.js';
import { fitCanvas, makeView } from '../common/canvas.js';
import { getBest, submitBest } from '../common/storage.js';
import { mulberry32, freshSeed, gaussian } from '../common/random.js';
import { sprintf } from '../common/matlab.js';
import { drawText } from '../common/text.js';
import { PARAMS as P, initialState, step, deferQuickRelease, momentum } from './physics.js';
import {
  paletteFromHex, rgb, compose, translate, scale, xrotate, zrotate, apply,
  satelliteModel, drawSatellite, poly, polyline, buildScenery,
} from './scene.js';

const PAL = paletteFromHex(
  '1a120f0d0a0accbda3857566523021b8753d2b2624dba84cf5e8ccf2e0b2806e5c263b40616638a88047ccbda3e07533ffb83894c25cffffff',
);
const C = (i) => rgb(PAL[i - 1]);
const W = 200;
const H = 150;
const PT = 0.3125; // world units per point (same figure scale as the other ports)

// Scenery from rng(5): stars, then continents blobs(40,[15 45],.55), blobs(20,[8 22],.55), blobs(35,[15 50],.22)
const SCENERY = buildScenery(
  [{ n: 40, size: [15, 45], asp: 0.55 }, { n: 20, size: [8, 22], asp: 0.55 }, { n: 35, size: [15, 50], asp: 0.22 }],
  { lonSpan: 40, latSpan: 16 },
);
const CONTINENTS = SCENERY.blobSets.map((set) =>
  set.map((blob) => blob.map(([o, l]) => [Math.cos(l) * Math.sin(o), Math.cos(l) * Math.cos(o), Math.sin(l)])),
);
const MODEL = satelliteModel();

// ---------------------------------------------------------------- setup
const canvas = document.getElementById('game');
const { ctx, size } = fitCanvas(canvas);
const input = createInput(canvas);
const rng = mulberry32(freshSeed());
const BEST_KEY = 'rw-detumble.bestTime'; // fastest detumble [s game time]

const S = {
  st: 0, //            0 title, 1 flight, 2 result
  phys: initialState({ rand: rng }),
  lk: 0, //            retry lockout [s]
  pending: false, //   deferred quick-tap release
  hist: [], //         graph samples [t, wm, Wr] every 0.4 s game time (S.G)
  best: getBest(BEST_KEY),
};

function newGame() {
  S.phys = initialState({ rand: rng });
  S.hist = [];
  S.pending = false;
}

// ---------------------------------------------------------------- update (updateState)
function update(dt) {
  const pressed = input.consumePress();
  const released = input.consumeRelease();
  if (S.st === 2) {
    S.lk -= dt;
    if (pressed && S.lk <= 0) {
      newGame();
      S.st = 1;
    }
    return;
  }
  if (S.st === 0) { // attract: tumble at 5x
    S.phys = { ...S.phys, be: S.phys.be + S.phys.w * dt * 5 };
    if (pressed) S.st = 1;
    return;
  }
  const ev = deferQuickRelease(pressed, released, input.isDown, S.pending);
  S.pending = ev.pending;
  S.phys = step(S.phys, { pressed: ev.pressed, released: ev.released, noise: gaussian(rng) }, dt);
  const ph = S.phys;
  const last = S.hist.length ? S.hist[S.hist.length - 1][0] : NaN;
  if (!(last > ph.t - 0.4)) {
    S.hist.push([ph.t, ph.wm, ph.Wr]);
    if (S.hist.length > 150) S.hist.shift();
  }
  if (ph.done) {
    S.st = 2;
    S.lk = ph.lk;
    if (ph.win) S.best = submitBest(BEST_KEY, ph.t, (a, b) => a < b);
  }
}

// ---------------------------------------------------------------- render (renderFrame)
function render() {
  const view = makeView(size, { x0: 0, x1: W, y0: 0, y1: H }, true);
  const text = (str, x, y, o) => drawText(ctx, view, str, x, y, { pt: PT, ...o });
  const ph = S.phys;
  const nt = P.nOrb * ph.t;
  const fly = S.st === 1;

  view.applyScreen(ctx);
  ctx.fillStyle = C(1);
  ctx.fillRect(0, 0, size.width, size.height);
  view.apply(ctx);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip(); // axes clipping

  // Stars (S.Ts): slow inertial drift at orbital rate
  const Ts = compose(translate(80, 80, 50), scale(1, 0.9511, 1), zrotate(nt));
  for (const s of SCENERY.stars) {
    const [x, y] = apply(Ts, s.r * Math.cos(s.a), s.r * Math.sin(s.a), 0);
    ctx.fillStyle = C(s.bright ? 10 : 11);
    ctx.beginPath();
    ctx.arc(x, y, (s.bright ? 7 : 5) * PT * 0.2, 0, 2 * Math.PI);
    ctx.fill();
  }

  // Earth limb and continents (S.E)
  for (const [r, c] of [[639.4, 16], [637.8, 12]]) {
    ctx.beginPath();
    ctx.arc(100, -615.8, r, 0, 2 * Math.PI);
    ctx.fillStyle = C(c);
    ctx.fill();
  }
  const E = compose(translate(100, -615.8, 0), xrotate(Math.PI / 10), zrotate(nt), scale(637.8));
  CONTINENTS.forEach((set, i) => {
    for (const blob of set) {
      poly(ctx, blob.map((p) => apply(E, ...p)), { fill: C(13 + i), alpha: i === 2 ? 0.8 : 1 });
    }
  });

  // Satellite (S.T) and reaction wheel (S.Tw)
  const T = compose(translate(80, 80, 50), scale(1, 0.9511, 1), zrotate(ph.be + Math.PI / 2), xrotate(-Math.PI / 10), scale(2.4));
  drawSatellite(ctx, MODEL, T, compose(translate(0, -1, 5.1), zrotate(ph.wv)), PAL, PT);

  // Hint arc around the wheel (S.hA / S.hP), in body coordinates
  const dirn = ph.on ? ph.d : ph.nx;
  const hint = C(17 + (dirn > 0));
  if (fly) {
    const arc = [];
    for (let i = 0; i < 40; i++) {
      const a = Math.PI / 2 + Math.PI * dirn * ((1.4 * i) / 39 - 0.7);
      arc.push(apply(T, 4.4 * Math.cos(a), 4.4 * Math.sin(a) - 1, 5.3));
    }
    polyline(ctx, arc, hint, 3 * PT, ph.on ? '-' : ':', PT);
    const e = Math.PI / 2 + Math.PI * dirn * 0.7;
    const r = [Math.cos(e), Math.sin(e)];
    const tip = [4.4 * Math.cos(e), 4.4 * Math.sin(e) - 1];
    const head = [
      [tip[0] - 2.2 * dirn * r[1], tip[1] + 2.2 * dirn * r[0]],
      [tip[0] - 0.9 * r[0], tip[1] - 0.9 * r[1]],
      [tip[0] + 0.9 * r[0], tip[1] + 0.9 * r[1]],
    ];
    poly(ctx, head.map(([x, y]) => apply(T, x, y, 5.3)), { fill: hint });
  }
  ctx.restore();

  // Momentum graph: body, wheel, total H (S.hG)
  view.apply(ctx);
  polyline(ctx, [[136, 97], [196, 97]], C(11), 0.5 * PT);
  polyline(ctx, [[136, 130], [196, 130]], C(11), 0.5 * PT, ':', PT);
  polyline(ctx, [[136, 64], [196, 64]], C(11), 0.5 * PT, ':', PT);
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  [17, 6, 18].forEach((c, row) => {
    const pts = S.hist.map(([t, wm, Wr]) => {
      const x = 196 - ph.t + t;
      const b = 5 * wm;
      const w = 3e-3 * (wm + Wr);
      const v = [b, w, b + w][row];
      return [x < 136 ? NaN : x, 97 + 33 * clamp(v / 1.885)];
    });
    polyline(ctx, pts, C(c), 1.5 * PT);
  });
  const mom = momentum(ph);
  const labels = [
    sprintf('GYRO %+6.2f deg/s', ph.wm * 57.296),
    sprintf('WHEEL %+6.0f rpm', ph.Wr * 9.549),
    sprintf('TOTAL H %+.3f Nms', mom.total),
  ];
  [17, 6, 18].forEach((c, i) => text(labels[i], 196, 67.5 - 4.5 * (i + 1), { size: 9, align: 'right', valign: 'top', color: C(c) }));
  text('BODY + WHEEL = TOTAL H', 166, 137.5, { size: 9, align: 'center', valign: 'top', color: C(9) });

  // Title (shadow + face)
  const name = 'SINGLE-WHEEL DETUMBLE';
  text(name, 100.6, 144.4, { size: 18, align: 'center', color: C(16) });
  text(name, 100, 145, { size: 18, align: 'center', color: C(19) });

  // HUD
  const bs = S.best === null ? '--' : sprintf('%.1f s', S.best);
  text(sprintf('TIME   %5.1f s\nBEST   %s\nGOAL  < 0.5 deg/s\nLIMIT  6000 rpm\nTIME x%.1f', ph.t, bs, ph.k), 3, 137, {
    size: 10, valign: 'top', color: C(9),
  });

  if (fly) {
    // Bottom hint (S.hB)
    const L = ['HOLD: ', 'ACCELERATING, RELEASE TO STOP: '];
    text(`${L[ph.on]}WHEEL ${dirn > 0 ? 'CCW' : 'CW'} -> SATELLITE TURNS ${dirn > 0 ? 'CW' : 'CCW'}`, 100, 2, {
      size: 12, align: 'center', valign: 'bottom', color: hint,
    });
    // Hold-to-win bar (S.hLo / S.hLb / S.hLt)
    if (ph.hd > 0) {
      const f = Math.max(0, 1 - ph.hd / P.holdGoal);
      view.apply(ctx);
      poly(ctx, [[70, 12], [130, 12], [130, 16], [70, 16]], { fill: C(1), edge: C(9), width: 0.5 * PT });
      poly(ctx, [[70, 12], [70 + 60 * f, 12], [70 + 60 * f, 16], [70, 16]], { fill: C(18) });
      text(sprintf('HOLD %.1f s', 2 * f), 100, 17, { size: 9, align: 'center', valign: 'bottom', color: C(18) });
    }
  } else {
    // Message box (S.hM)
    const c = C(9 + (7 + 2 * ph.win) * (S.st > 1));
    const msg = S.st === 0
      ? 'HOLD TO SPIN THE WHEEL\nSTOP THE TUMBLE: UNDER 0.5 deg/s FOR 2 s\nTAP TO START'
      : sprintf('%s IN %.1f s\nBEST %s\n%s', ph.win ? 'DETUMBLED' : 'WHEEL SATURATED', ph.t, bs, S.lk > 0 ? '-' : 'TAP TO RETRY');
    text(msg, 100, 82, { size: 13, align: 'center', color: c, bg: C(1), edge: c, margin: 5, edgeWidth: 2 });
  }
}

startLoop({ dt: P.dt, update, render });
