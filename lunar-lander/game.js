// Lunar Lander - Tap to Burn: game flow, scoring and rendering.
//
// Mirrors initState / updateState / renderFrame / drawScene from
// matlab/Lunar Lander - Tap to Burn.txt. The 160x120 pixel frame is composed
// on every 30 Hz tick (as the original did inside update) and drawn
// nearest-neighbour; HUD text is drawn on top at screen resolution.
// Matrices are stored column-major with MATLAB's 1-based (row, col) helpers,
// so the scenery generated from rng(7) is identical to the original.

import { startLoop } from '../common/loop.js';
import { createInput } from '../common/input.js';
import { fitCanvas, makeView } from '../common/canvas.js';
import { getBest, submitBest } from '../common/storage.js';
import { MatlabTwister } from '../common/random.js';
import { mround, mod, sprintf } from '../common/matlab.js';
import { PARAMS as P, initialState, step, outcome, telemetry } from './physics.js';

// ---------------------------------------------------------------- canvas & palette
const W = 160;
const H = 120;
const G = 104; // landing-surface row
const at = (r, c) => r - 1 + (c - 1) * H; // MATLAB (row, col) -> linear index

// 1 space 2 hull 3 frame 4 foil 5 foil-dk 6 window 7 white 8 flame-o
// 9 flame-y 10 red 11 regolith 12 regolith-dk 13 ocean 14 land 15 dim star
// 16-18 nebula (dark->bright) 19 atmosphere 20 ridge 21 ridge-hi
// 22 night ocean 23 cloud/ice 24 pad-dark 25 green beacon
const PAL = [
  [0, 0, 0], [0.78, 0.78, 0.82], [0.42, 0.42, 0.48], [0.96, 0.76, 0.22], [0.66, 0.48, 0.1],
  [0.08, 0.1, 0.25], [1, 1, 1], [1, 0.5, 0.1], [1, 0.92, 0.35], [0.9, 0.15, 0.1],
  [0.55, 0.55, 0.52], [0.35, 0.35, 0.33], [0.2, 0.45, 0.9], [0.25, 0.7, 0.35], [0.45, 0.45, 0.5],
  [0.07, 0.03, 0.15], [0.14, 0.05, 0.26], [0.24, 0.08, 0.38], [0.45, 0.75, 1], [0.17, 0.15, 0.24],
  [0.26, 0.23, 0.34], [0.06, 0.15, 0.4], [0.92, 0.95, 1], [0.15, 0.15, 0.15], [0.2, 1, 0.4],
].map((c) => c.map((v) => Math.round(v * 255)));

const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(',')})`;
const HUD_COLOR = [0.35, 1, 1];
const HUD_RED = [0.35 + 0.65, 1 - 0.75, 1 - 0.75];
const MSG = { fg: css([1, 0.92, 0.35]), bg: css([0.06, 0.02, 0.14]), edge: css([0.8, 0.3, 1]) };
const TITLE_CORE = css([0.8, 0.3, 1]);
const TITLE_HALO = css([0.8 - 0.35, 0.3 - 0.2, 1 - 0.25]);

// ---------------------------------------------------------------- scenery (initState)
function buildScenery() {
  const rng = new MatlabTwister(7); // rng(7): fixed scenery every run
  const N = W * H;
  const B = new Uint8Array(N).fill(1);
  const xx = (i) => Math.floor(i / H) + 1; // column of linear index i
  const yy = (i) => (i % H) + 1; //           row of linear index i

  // Purple nebula: layered sines + dither, brighter toward the core
  let R = rng.randMatrix(H, W);
  for (let i = 0; i < N; i++) {
    const x = xx(i), y = yy(i);
    const n = Math.sin(x / 11 + y / 7) + 0.7 * Math.sin(x / 6.5 - y / 9) + 0.5 * Math.sin((x - y) / 4.3) + 0.6 * R[i];
    if (n > 1.1) B[i] = 16;
    if (n > 1.6) B[i] = 17;
    if (n > 2.0) B[i] = 18;
  }
  R = rng.randMatrix(H, W); // horizon glow
  for (let i = 0; i < N; i++) if (yy(i) > G - 34 && R[i] < (yy(i) - G + 34) / 40) B[i] = 16;
  R = rng.randMatrix(H, W); // stars
  for (let i = 0; i < N; i++) if (R[i] < 0.01) B[i] = 15;
  R = rng.randMatrix(H, W);
  for (let i = 0; i < N; i++) if (R[i] < 0.004) B[i] = 7;
  for (const [px, py] of [[24, 30], [52, 12], [112, 44], [148, 70], [8, 60]]) { // four-point sparkles
    for (let d = -1; d <= 1; d++) {
      B[at(py + d, px)] = 15;
      B[at(py, px + d)] = 15;
    }
    B[at(py, px)] = 7;
  }

  // Earth: atmosphere rim, oceans/continents, clouds, ice cap, night side
  const d2 = (i) => (xx(i) - 132) ** 2 + (yy(i) - 22) ** 2;
  const e = (i) => d2(i) <= 49;
  for (let i = 0; i < N; i++) if (d2(i) <= 66 && !e(i)) B[i] = 19;
  for (let i = 0; i < N; i++) if (e(i)) B[i] = 13;
  R = rng.randMatrix(H, W);
  for (let i = 0; i < N; i++) if (e(i) && R[i] < 0.35) B[i] = 14;
  R = rng.randMatrix(H, W);
  for (let i = 0; i < N; i++) if (e(i) && R[i] < 0.12) B[i] = 23;
  for (let i = 0; i < N; i++) if (e(i) && yy(i) < 17) B[i] = 23;
  const nt = (i) => e(i) && xx(i) - 132 + 0.4 * (yy(i) - 22) > 2;
  for (let i = 0; i < N; i++) if (nt(i) && B[i] === 13) B[i] = 22;
  for (let i = 0; i < N; i++) if (nt(i) && B[i] !== 22) B[i] = 20;

  // Distant ridge, then foreground regolith with a flat zone under the lander
  for (let c = 1; c <= W; c++) {
    const top = Math.abs(c - 80) > 14 ? G - mround(2 + 2 * Math.sin(c / 6) + Math.sin(c / 2.3)) : G;
    const rr = G - 14 - mround(4 * Math.sin(c / 13) + 2.5 * Math.sin(c / 5.3) + 1.5 * Math.sin(c / 2.1));
    for (let r = rr; r <= top; r++) B[at(r, c)] = 20;
    B[at(rr, c)] = 21;
    for (let r = top + 1; r <= H; r++) B[at(r, c)] = 11;
  }
  R = rng.randMatrix(H, W); // regolith texture
  for (let i = 0; i < N; i++) if (B[i] === 11 && R[i] < 0.25) B[i] = 12;
  for (let k = 0; k < 7; k++) { // craters
    const cx = rng.randi(W);
    const cy = G + 4 + rng.randi(12);
    const r = 1 + rng.randi(3);
    for (let i = 0; i < N; i++) {
      if ((xx(i) - cx) ** 2 + 4 * (yy(i) - cy) ** 2 <= r * r && yy(i) > G + 1) B[i] = 12;
    }
  }
  for (let c = 68; c <= 92; c++) { // hazard-stripe pad
    B[at(G + 1, c)] = 9 + 15 * (mod(c, 4) < 2);
    B[at(G + 2, c)] = 3;
  }

  // Twinkle set (column-major order, as find()) + random phases
  const tw = [];
  for (let i = 0; i < N; i++) if (B[i] === 7 || B[i] === 15) tw.push(i);
  const ph = tw.map(() => 6.3 * rng.rand());
  return { B, tw, ph };
}

// Generic legacy-style lander: crew cabin on a foil-wrapped descent stage
const SPRITE = [
  '......333......',
  '.....32223.....',
  '....3262623....',
  '....3222223....',
  '...333333333...',
  '...454545454...',
  '...544444445...',
  '...454545454...',
  '...333333333...',
  '..3...333...3..',
  '.3...........3.',
  '3.............3',
  '77...........77',
];

// ---------------------------------------------------------------- frame composition (drawScene)
const randi = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1)); // cosmetic only

function drawScene(scene, s) {
  const C = scene.frame;
  C.set(scene.B);
  const { t } = s;
  const ph = s.phys;
  scene.tw.forEach((i, k) => { C[i] = 15 - 8 * (Math.sin(3 * t + scene.ph[k]) > 0.3); }); // twinkle
  C[at(G, 67)] = 20 - 10 * (mod(t, 1) < 0.5); // blinking pad beacons
  C[at(G, 93)] = 20 + 5 * (mod(t, 1) >= 0.5);

  const f = ph.F / P.F0; // fuel gauge under HUD
  const gaugeEnd = 3 + mround(40 * f);
  for (let r = 23; r <= 24; r++) {
    for (let c = 4; c <= 43; c++) C[at(r, c)] = 20;
    for (let c = 4; c <= gaugeEnd; c++) C[at(r, c)] = 25 - 15 * (f < 0.25);
  }

  let y = ph.y;
  let T = ph.T;
  if (s.st === 0) { // attract mode: hover + burn
    y = 0.82 * P.Y0 + 25 * Math.sin(2 * t);
    T = 0.8 * P.Tmx;
  }
  const yb = G - mround((Math.min(y, P.Y0) / P.Y0) * (G - 25)); // sprite bottom row

  if (ph.crash) { // debris
    for (let k = 0; k < 50; k++) C[at(G - randi(1, 10), 80 + randi(-12, 12))] = randi(8, 10);
    return;
  }
  SPRITE.forEach((line, r) => {
    for (let c = 0; c < line.length; c++) {
      if (line[c] !== '.') C[at(yb - 12 + r, 73 + c)] = line.charCodeAt(c) - 48;
    }
  });
  const L = mround((T / P.Tmx) * (5 + 2 * Math.random())); // flame length [px]
  for (let k = 1; k <= L; k++) {
    const q = yb - 2 + k;
    const w = Math.max(0, 1 - Math.floor(k / 3));
    if (q <= G) {
      for (let c = 80 - w; c <= 80 + w; c++) C[at(q, c)] = 9 - (k > 2) + 2 * (k > 5);
      C[at(q, 80)] = 7 + 2 * (k > 2);
    }
  }
  if (T > 0.2 * P.Tmx && y < 20) { // plume kicks up regolith
    const n = mround(14 * (1 - y / 20));
    for (let k = 0; k < n; k++) {
      C[at(G - randi(1, 2), 80 + (Math.random() > 0.5 ? 1 : -1) * randi(5, 24))] = 11;
    }
  }
}

function frameToImage(C, img) {
  const d = img.data;
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const rgb = PAL[C[r + c * H] - 1];
      const o = 4 * (r * W + c);
      d[o] = rgb[0];
      d[o + 1] = rgb[1];
      d[o + 2] = rgb[2];
      d[o + 3] = 255;
    }
  }
}

// ---------------------------------------------------------------- setup
const canvas = document.getElementById('game');
const { ctx, size } = fitCanvas(canvas);
const input = createInput(canvas);
const off = document.createElement('canvas');
off.width = W;
off.height = H;
const offCtx = off.getContext('2d');
const img = offCtx.createImageData(W, H);

const BEST_KEY = 'lunar-lander.best';
const TITLE_TXT = 'TAP = ENGINE ON / OFF\nLAND SOFT, SAVE FUEL\n> TAP TO START <';
const scene = { ...buildScenery(), frame: new Uint8Array(W * H) };
const S = {
  st: 0, //                       0 title, 1 flight, 2 landed/crashed
  t: 0, //                        animation clock [s]
  phys: initialState(),
  txt: TITLE_TXT,
  best: getBest(BEST_KEY, 0),
};

// ---------------------------------------------------------------- update (updateState)
function update(dt) {
  const pressed = input.consumePress();
  S.t += dt;
  if (S.st === 0) {
    if (pressed) { S.st = 1; S.txt = ''; }
  } else if (S.st === 1) {
    S.phys = step(S.phys, { pressed }, dt);
    if (S.phys.done) {
      S.st = 2;
      const { rating, score } = outcome(S.phys);
      S.best = submitBest(BEST_KEY, score);
      S.txt = sprintf('%s\n%.2f m/s  FUEL %.0f kg\nSCORE %d   BEST %d\n> TAP TO RETRY <',
        rating, S.phys.vt, S.phys.F, score, S.best);
    }
  } else if (pressed) { // retry
    S.phys = initialState();
    S.st = 1;
    S.txt = '';
  }
  drawScene(scene, S);
  frameToImage(scene.frame, img);
  offCtx.putImageData(img, 0, 0);
}

// ---------------------------------------------------------------- render (renderFrame)
// MATLAB font sizes are in points relative to the figure; FONT maps a point
// size to world pixels so the HUD fits above the fuel gauge as in the original.
const FONT = 0.25;
const MIN_FONT_PX = 8;

function textBlock(view, lines, x, y, pt, { align = 'left', valign = 'top', color, box } = {}) {
  const px = Math.max(MIN_FONT_PX, pt * FONT * view.scale);
  ctx.font = `bold ${px}px "Courier New", Courier, monospace`;
  const lh = px * 1.15;
  const widths = lines.map((l) => ctx.measureText(l).width);
  const tw = Math.max(...widths);
  const th = lh * lines.length;
  let [sx, sy] = view.toScreen(x, y);
  if (align === 'center') sx -= tw / 2;
  if (valign === 'middle') sy -= th / 2;
  if (box) {
    const m = px * 0.5;
    ctx.fillStyle = box.bg;
    ctx.fillRect(sx - m, sy - m, tw + 2 * m, th + 2 * m);
    ctx.lineWidth = Math.max(1, px * 0.12);
    ctx.strokeStyle = box.edge;
    ctx.strokeRect(sx - m, sy - m, tw + 2 * m, th + 2 * m);
  }
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => {
    const lx = align === 'center' ? sx + (tw - widths[i]) / 2 : sx;
    ctx.fillText(l, lx, sy + i * lh + px * 0.08);
  });
}

function render() {
  const view = makeView(size, { x0: 0.5, x1: W + 0.5, y0: 0.5, y1: H + 0.5 }, false);
  view.applyScreen(ctx);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size.width, size.height);

  view.apply(ctx);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0.5, 0.5, W, H);
  view.applyScreen(ctx);

  // Title: dim-purple halo (4 offset copies) under a bright neon core
  for (const [dx, dy] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4], [0, 0]]) {
    const halo = dx !== 0 || dy !== 0;
    textBlock(view, ['LUNARLANDER'], 80 + dx, 1.5 + dy, 18, { align: 'center', color: halo ? TITLE_HALO : TITLE_CORE });
  }

  // HUD: rocket equation + burn-now cue
  const ph = S.phys;
  const tl = telemetry(ph);
  const hud = sprintf('ALT %6.1f m\nV/S %6.1f m/s\nFUEL%6.1f kg\ndV  %6.1f m/s\nT/W %6.2f\nENG %s',
    ph.y, ph.v, ph.F, tl.dV, tl.tw, ph.eng ? 'ON' : 'OFF');
  const burn = S.st === 1 && tl.burnNow; // red = burn now
  textBlock(view, hud.split('\n'), 4, 4, 10, { color: css(burn ? HUD_RED : HUD_COLOR) });

  if (S.txt) {
    textBlock(view, S.txt.split('\n'), 80, 62, 13, { align: 'center', valign: 'middle', color: MSG.fg, box: MSG });
  }
}

drawScene(scene, S);
frameToImage(scene.frame, img);
offCtx.putImageData(img, 0, 0);
startLoop({ dt: P.dt, update, render });
