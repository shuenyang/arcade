// Single-Wheel Target Tracking: game flow, scoring and rendering.
//
// Mirrors I / U / R from matlab/Single-Wheel Target Tracking.txt. Same
// 200 x 150 y-up axes and satellite model as rw-detumble (shared scene.js),
// viewed 18 deg from the orbit normal (y squashed by cos 18 deg); Earth is
// drawn at 1 px = 10 km below the satellite.

import { startLoop } from '../common/loop.js';
import { createInput } from '../common/input.js';
import { fitCanvas, makeView } from '../common/canvas.js';
import { getBest, submitBest } from '../common/storage.js';
import { mulberry32, freshSeed } from '../common/random.js';
import { sprintf } from '../common/matlab.js';
import { drawText } from '../common/text.js';
import { deferQuickRelease } from '../rw-detumble/physics.js';
import {
  paletteFromChars, rgb, compose, translate, scale, xrotate, zrotate,
  satelliteModel, drawSatellite, poly, polyline, buildScenery,
} from '../rw-detumble/scene.js';
import { PARAMS as P, initialState, step, momentum } from './physics.js';

const PAL = paletteFromChars(String.raw`)'&%$$kf\QKF>2,dK70.-q^<zvkysbOHB.68DF5^O:kf\sK3~d5WgBQ4+`);
const C = (i) => rgb(PAL[i - 1]);
const W = 200;
const H = 150;
const PT = 0.3125;
const V = Math.cos((18 * Math.PI) / 180); // view tilt: cosd(18)
const EARTH_Y = -580.67; //                 Earth centre: 102 - 717.8*cosd(18)
const R2D = 180 / Math.PI;

// Scenery from rng(5): stars, then B(a,50,[15 45],.55), B(a,25,[8 22],.55), B(a,45,[15 50],.22)
const SCENERY = buildScenery(
  [{ n: 50, size: [15, 45], asp: 0.55 }, { n: 25, size: [8, 22], asp: 0.55 }, { n: 45, size: [15, 50], asp: 0.22 }],
  { lonSpan: 66, latSpan: 24 },
);
const MODEL = satelliteModel();

// ---------------------------------------------------------------- setup
const canvas = document.getElementById('game');
const { ctx, size } = fitCanvas(canvas);
const input = createInput(canvas);
const rng = mulberry32(freshSeed());
const BEST_KEY = 'rw-tracking.bestTime'; // fastest lock [s game time]

const S = {
  st: 0, //          0 title, 1 flight, 2 result
  phys: initialState({ rand: rng }),
  pending: false, // deferred quick-tap release
  hist: [], //       graph samples [t, w, Wr] every 0.6 s game time (S.Y)
  best: getBest(BEST_KEY),
};

// ---------------------------------------------------------------- update (U)
function update(dt) {
  const pressed = input.consumePress();
  const released = input.consumeRelease();
  if (S.st !== 1) {
    if (pressed) {
      if (S.st === 2) {
        S.phys = initialState({ rand: rng });
        S.hist = [];
        S.pending = false;
      }
      S.st = 1;
    }
    return;
  }
  const ev = deferQuickRelease(pressed, released, input.isDown, S.pending);
  S.pending = ev.pending;
  S.phys = step(S.phys, { pressed: ev.pressed, released: ev.released }, dt);
  const ph = S.phys;
  const last = S.hist.length ? S.hist[S.hist.length - 1][0] : NaN;
  if (!(last > ph.t - 0.6)) {
    S.hist.push([ph.t, ph.w, ph.Wr]);
    if (S.hist.length > 150) S.hist.shift();
  }
  if (ph.done) {
    S.st = 2;
    if (ph.win) S.best = submitBest(BEST_KEY, ph.t, (a, b) => a < b);
  }
}

// ---------------------------------------------------------------- render (R)
function render() {
  const view = makeView(size, { x0: 0, x1: W, y0: 0, y1: H }, true);
  const text = (str, x, y, o) => drawText(ctx, view, str, x, y, { pt: PT, ...o });
  const ph = S.phys;
  const nt = P.nOrb * ph.t;
  const fly = S.st === 1;
  const locked = Math.abs(ph.er) < P.lockTol;

  view.applyScreen(ctx);
  ctx.fillStyle = C(1);
  ctx.fillRect(0, 0, size.width, size.height);
  view.apply(ctx);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();

  // Stars rotate at orbital rate in this local-vertical frame
  for (const s of SCENERY.stars) {
    const a = s.a + nt;
    ctx.fillStyle = C(s.bright ? 10 : 11);
    ctx.beginPath();
    ctx.arc(100 + s.r * Math.cos(a), 102 + s.r * Math.sin(a) * V, (s.bright ? 7 : 5) * PT * 0.2, 0, 2 * Math.PI);
    ctx.fill();
  }

  // Earth: rim, disc, continents scrolling under the orbit
  for (const [c, r] of [[16, 639.4], [12, 637.8]]) {
    ctx.beginPath();
    ctx.arc(100, EARTH_Y, r, 0, 2 * Math.PI);
    ctx.fillStyle = C(c);
    ctx.fill();
  }
  SCENERY.blobSets.forEach((set, i) => {
    for (const blob of set) {
      const pts = blob.map(([lon, lat]) => [
        100 + 637.8 * Math.cos(lat) * Math.sin(lon - nt),
        637.8 * (Math.cos(lat) * Math.cos(lon - nt) * V - Math.sin(lat) * 0.309) + EARTH_Y,
      ]);
      poly(ctx, pts, { fill: C(13 + i), alpha: i === 2 ? 0.8 : 1 });
    }
  });

  // Ground station marker (S.X): circle + cross, when above the horizon
  if (ph.el > 0) {
    const x = 100 + ph.p[0] / 10;
    const y = 102 + (ph.p[1] / 10) * V;
    ctx.strokeStyle = C(17);
    ctx.lineWidth = 2.5 * PT;
    ctx.beginPath();
    ctx.arc(x, y, 8 * PT, 0, 2 * Math.PI);
    ctx.moveTo(x - 13 * PT, y);
    ctx.lineTo(x + 13 * PT, y);
    ctx.moveTo(x, y - 13 * PT);
    ctx.lineTo(x, y + 13 * PT);
    ctx.stroke();
  }

  // Boresight to the Earth limb (S.Bs): green when within 3 deg
  const u = [Math.cos(ph.be), Math.sin(ph.be)];
  const b = 717.8 * u[1];
  const D = b * b - 108448;
  let L = -b - Math.sqrt(D);
  if (!(D > 0 && L > 0)) L = 160;
  polyline(ctx, [[100 + 18.9 * u[0], 102 + 18.9 * u[1] * V], [100 + L * u[0], 102 + L * u[1] * V]],
    C(locked ? 18 : 9), 1.5 * PT, '--', PT);

  // Satellite and wheel
  const T = compose(translate(100, 102, 50), scale(1, V, 1), zrotate(ph.be + Math.PI / 2), xrotate(-Math.PI / 10), scale(1.35));
  drawSatellite(ctx, MODEL, T, compose(translate(0, -1, 5.1), zrotate(ph.wv)), PAL, PT);

  // Turn-direction arc around the satellite (S.A / S.P)
  const dirn = ph.on ? ph.d : ph.nx;
  const hint = C(17 + (dirn > 0));
  const sweep = 1.2 * Math.PI * dirn * fly;
  if (Math.abs(sweep) > 0.05) {
    const a0 = Math.PI / 2 - 0.6 * Math.PI * dirn;
    const arc = Array.from({ length: 40 }, (_, i) => {
      const a = a0 + (sweep * i) / 39;
      return [100 + 8 * Math.cos(a), 102 + 8 * Math.sin(a) * V];
    });
    polyline(ctx, arc, hint, 2.5 * PT, ph.on ? '-' : ':', PT);
    const e = a0 + sweep;
    const t = [-Math.sin(e) * Math.sign(sweep), Math.cos(e) * V * Math.sign(sweep)];
    const r = [Math.cos(e), Math.sin(e) * V];
    const tn = Math.hypot(...t);
    const rn = Math.hypot(...r);
    const [ex, ey] = arc[39];
    poly(ctx, [
      [ex + 8 * 0.4 * t[0] / tn, ey + 8 * 0.4 * t[1] / tn],
      [ex + 8 * 0.2 * r[0] / rn, ey + 8 * 0.2 * r[1] / rn],
      [ex - 8 * 0.2 * r[0] / rn, ey - 8 * 0.2 * r[1] / rn],
    ], { fill: hint });
  }
  ctx.restore();

  // Title
  const name = 'SINGLE-WHEEL TARGET TRACKING';
  text(name, 100.6, 144.4, { size: 18, align: 'center', color: C(16) });
  text(name, 100, 145, { size: 18, align: 'center', color: '#fff' });

  // HUD
  text(sprintf('ERR  %6.1f deg\nRATE %6.2f deg/s\nTGT  %6.2f deg/s\nWHEEL %5.0f rpm\nELEV %6.1f deg\nTIME x10',
    ph.er * R2D, (ph.w + P.nOrb) * R2D, ph.ar * R2D, (ph.Wr * 30) / Math.PI, ph.el), 3, 137, {
    size: 10, valign: 'top', color: C(9),
  });
  text('BODY + WHEEL = TOTAL H', 171, 137.5, { size: 8, align: 'center', valign: 'top', color: C(9) });

  // Momentum graph (S.G)
  view.apply(ctx);
  polyline(ctx, [[146, 122], [196, 122]], C(11), 0.5 * PT);
  polyline(ctx, [[146, 132], [196, 132]], C(11), 0.5 * PT, ':', PT);
  polyline(ctx, [[146, 112], [196, 112]], C(11), 0.5 * PT, ':', PT);
  const clamp = (v) => Math.max(-1, Math.min(1, v));
  [3, 6, 18].forEach((c, row) => {
    const pts = S.hist.map(([t, w, Wr]) => {
      const x = 196 - (ph.t - t) / 1.8;
      const bb = 5 * w;
      const ww = 1.5e-3 * (w + Wr);
      return [x < 146 ? NaN : x, 122 + 10 * clamp([bb, ww, bb + ww][row] / 0.3 / Math.PI)];
    });
    polyline(ctx, pts, C(c), 1.5 * PT);
  });
  const mom = momentum(ph);
  [
    [3, sprintf('BODY %+6.2f deg/s', ph.w * R2D)],
    [6, sprintf('WHEEL %+6.0f rpm', (ph.Wr * 30) / Math.PI)],
    [18, sprintf('TOTAL H %+.3f Nms', mom.total)],
  ].forEach(([c, s], i) => text(s, 196, 114.5 - 3.5 * (i + 1), { size: 8, align: 'right', valign: 'top', color: C(c) }));

  if (fly) {
    text(`${ph.on ? 'ACCELERATING, RELEASE TO STOP: ' : 'HOLD: '}WHEEL ${dirn > 0 ? 'CCW' : 'CW'} -> SATELLITE TURNS ${dirn > 0 ? 'CW' : 'CCW'}`,
      100, 2, { size: 12, align: 'center', valign: 'bottom', color: hint });
    if (ph.lk > 0) { // lock progress bar
      const f = Math.max(0, 1 - ph.lk / P.lockTime);
      view.apply(ctx);
      poly(ctx, [[70, 12], [130, 12], [130, 16], [70, 16]], { fill: C(1), edge: C(9), width: 1 * PT });
      poly(ctx, [[70, 12], [70 + 60 * f, 12], [70 + 60 * f, 16], [70, 16]], { fill: C(18) });
      text(sprintf('HOLD %.1f s', 3 * f), 100, 17, { size: 9, align: 'center', valign: 'bottom', color: C(18) });
    }
  } else {
    const c = C(9 + (S.st > 1) * (7 + 2 * ph.win));
    const bs = S.best === null ? '--' : sprintf('%.1f s', S.best);
    const msg = S.st === 0
      ? 'HOLD TO SPIN THE WHEEL\nPOINT AT THE STATION FOR 3 s\nTAP TO START'
      : sprintf('%s IN %.1f s\nBEST LOCK %s\nTAP TO RETRY', ph.win ? 'TARGET LOCKED' : 'WHEEL SATURATED', ph.t, bs);
    text(msg, 100, 46, { size: 13, align: 'center', color: c, bg: C(1), edge: c, margin: 5, edgeWidth: 2 });
  }
}

startLoop({ dt: P.dt, update, render });
