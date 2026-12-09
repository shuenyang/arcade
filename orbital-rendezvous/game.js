// Orbital Rendezvous: game flow, scoring and rendering.
//
// Mirrors initState / updateState / renderFrame from
// matlab/Orbital Rendezvous.txt. The view is the original 200x150 axes
// (YDir reverse, so world y here is the image row, growing downward); the
// physics stays y-up and is mapped by px()/rD() below, which exaggerate
// radial offsets from the target orbit 3x so small orbit changes are visible.

import { startLoop } from '../common/loop.js';
import { createInput } from '../common/input.js';
import { fitCanvas, makeView } from '../common/canvas.js';
import { getBest, submitBest } from '../common/storage.js';
import { mulberry32, freshSeed } from '../common/random.js';
import { sprintf } from '../common/matlab.js';
import { drawText } from '../common/text.js';
import { PARAMS as P, RESULT, initialState, step, elements } from './physics.js';

// ---------------------------------------------------------------- canvas & palette
const W = 200;
const H = 150;
const CX = 125; // planet centre [px]
const CY = 76;

// 1 paper 2 ink 3 grey 4 panel 5 grid 6 window 7 white 8 chaser 9 prograde
// 10 retrograde 11 ocean 12 ocean-dk 13 land 14 atmosphere 15 target orbit
// 16 plume 17 predicted orbit
const PAL = [
  [1, 0.97, 0.9], [0.2, 0.2, 0.28], [0.55, 0.55, 0.6], [0.25, 0.5, 0.95], [0.82, 0.89, 0.97],
  [1, 0.9, 0.4], [1, 1, 1], [0.95, 0.38, 0.32], [0.1, 0.45, 0.9], [0.97, 0.55, 0.1],
  [0.47, 0.8, 0.76], [0.3, 0.62, 0.6], [0.98, 0.84, 0.5], [0.96, 0.6, 0.7], [0.2, 0.28, 0.55],
  [1, 0.8, 0.15], [0.97, 0.62, 0.57],
];
const col = (i) => `rgb(${PAL[i - 1].map((v) => Math.round(v * 255)).join(',')})`;

/** Radius [R0] -> drawn radius [px]: target orbit at 40 px, offsets x3. */
const rD = (r) => 40 * (1 + 3 * (r - 1));

/** Physics position (y-up, R0 units) -> axes point {x: col, y: row}. */
function px(x, y) {
  const r = Math.hypot(x, y);
  const d = rD(r);
  return { x: CX + (d * x) / r, y: CY - (d * y) / r };
}

// ---------------------------------------------------------------- background (initState)
function buildBackground() {
  const img = new ImageData(W, H);
  const Pr = rD(P.Rp);
  for (let r = 1; r <= H; r++) {
    for (let c = 1; c <= W; c++) {
      let b = 1;
      if ((c % 10 === 0 && r % 2 === 0) || (r % 10 === 0 && c % 2 === 0)) b = 5; // graph paper
      const X = c - CX;
      const Y = CY - r;
      const RR = Math.hypot(X, Y);
      const TH = Math.atan2(Y, X);
      if (RR <= Pr) {
        b = 11;
        if (Math.sin(3 * TH + 2 * Math.cos(2 * TH)) * Math.cos(RR / 4) > 0.4) b = 13; // continents
        if (Math.hypot(X + 5, Y - 5) > Pr) b = 12; //                               night side
      }
      const o = 4 * ((r - 1) * W + (c - 1));
      const rgb = PAL[b - 1];
      img.data[o] = Math.round(rgb[0] * 255);
      img.data[o + 1] = Math.round(rgb[1] * 255);
      img.data[o + 2] = Math.round(rgb[2] * 255);
      img.data[o + 3] = 255;
    }
  }
  return img;
}

// Space station, small crew capsule, burn marker ('.' = transparent)
const SPR_STATION = ['44.......44', '44..222..44', '44332623344', '44..222..44', '44.......44'];
const SPR_CHASER = ['..2..', '.282.', '28682', '.222.', '.3.3.'];
const SPR_MARK = ['2.2', '.2.', '2.2'];

// ---------------------------------------------------------------- setup
const canvas = document.getElementById('game');
const { ctx, size } = fitCanvas(canvas);
const input = createInput(canvas);
const bg = document.createElement('canvas');
bg.width = W;
bg.height = H;
bg.getContext('2d').putImageData(buildBackground(), 0, 0);

const BEST_KEY = 'orbital-rendezvous.bestDv'; // least delta-v used on a successful rendezvous [m/s]
const rng = mulberry32(freshSeed());
const newGame = () => initialState({ r: rng() });

const S = {
  st: 0, //         0 title, 1 flight, 2 result
  phys: newGame(),
  plumeLen: 4, //   cosmetic flicker, re-drawn each tick as in the original render
  best: getBest(BEST_KEY),
  msg: '',
};

const TITLE_MSG = 'ORBITAL-RENDEZVOUS\nTAP = START BURN, TAP = CUT\n'
  + 'BURNS ALTERNATE: RETRO, PRO, RETRO ...\nREACH STATION: <200 km, <50 m/s\nTAP TO START';

// ---------------------------------------------------------------- update (updateState)
function update(dt) {
  const pressed = input.consumePress();
  if (S.st === 0) {
    if (pressed) S.st = 1;
  } else if (S.st === 1) {
    S.phys = step(S.phys, { pressed }, dt);
    if (S.phys.done) {
      S.st = 2;
      const used = S.phys.dvU * P.V0 * 1e3;
      if (S.phys.res === RESULT.win) S.best = submitBest(BEST_KEY, used, (a, b) => a < b);
      const best = S.best === null ? '--' : sprintf('%.0f m/s', S.best);
      S.msg = sprintf('%s\ndV USED %.0f m/s  TIME %.1f ORBITS\nBEST RENDEZVOUS dV %s\nTAP TO RETRY',
        S.phys.res, used, S.phys.t / (2 * Math.PI), best);
    }
  } else if (pressed) {
    S.phys = newGame();
    S.st = 1;
  }
  S.plumeLen = 4 + 3 * Math.random();
}

// ---------------------------------------------------------------- render (renderFrame)
// World units per point: the original's 200-px-wide axes filled the same
// figure as the lander's 160 px, so one point spans 0.25 * 200/160 px.
const PT = 0.3125;
const MPX = 0.75 * PT; // one MATLAB screen pixel in world units

function line(view, pts, color, widthPt, style = '-') {
  view.apply(ctx);
  ctx.strokeStyle = color;
  ctx.lineWidth = widthPt * PT;
  ctx.lineCap = style === ':' ? 'round' : 'butt';
  ctx.setLineDash(style === '--' ? [6 * MPX, 4 * MPX] : style === ':' ? [0.01, 3 * MPX] : []);
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.stroke();
  ctx.setLineDash([]);
}

function ring(view, r, color, widthPt, style) {
  view.apply(ctx);
  ctx.strokeStyle = color;
  ctx.lineWidth = widthPt * PT;
  ctx.lineCap = style === ':' ? 'round' : 'butt';
  ctx.setLineDash(style === '--' ? [6 * MPX, 4 * MPX] : style === ':' ? [0.01, 3 * MPX] : []);
  ctx.beginPath();
  ctx.arc(CX, CY, r, 0, 2 * Math.PI);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Pixel sprite centred on axes point p (place() in the original). */
function sprite(view, rows, p) {
  view.apply(ctx);
  const za = rows.length;
  const zb = rows[0].length;
  const x0 = p.x - (zb - 1) / 2 - 0.5;
  const y0 = p.y - (za - 1) / 2 - 0.5;
  rows.forEach((row, i) => {
    for (let j = 0; j < zb; j++) {
      if (row[j] === '.') continue;
      ctx.fillStyle = col(row.charCodeAt(j) - 48);
      ctx.fillRect(x0 + j, y0 + i, 1.02, 1.02); // slight overlap hides seams
    }
  });
}

function render() {
  const view = makeView(size, { x0: 0.5, x1: W + 0.5, y0: 0.5, y1: H + 0.5 }, false);
  const text = (str, x, y, o) => drawText(ctx, view, str, x, y, { pt: PT, ...o });
  view.applyScreen(ctx);
  ctx.fillStyle = col(1);
  ctx.fillRect(0, 0, size.width, size.height);
  view.apply(ctx);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(bg, 0.5, 0.5, W, H);

  ring(view, rD(P.Rp), col(2), 1.5, '-'); //  planet outline
  ring(view, rD(P.Ra), col(3), 1, '--'); //   atmosphere interface
  ring(view, 40, col(15), 1.5, ':'); //       target orbit

  const ph = S.phys;
  const [rx, ry, vx, vy] = ph.s;
  const el = elements(ph);

  // Predicted orbit, Ap/Pe
  if (el.bound) {
    const pts = [];
    for (let i = 0; i < 600; i++) {
      const q = (2 * Math.PI * i) / 599; // linspace(0, 2*pi, 600)
      const dd = rD((el.hh * el.hh) / (1 + el.e * Math.cos(q - el.om)));
      pts.push([CX + dd * Math.cos(q), CY - dd * Math.sin(q)]);
    }
    line(view, pts, col(17), 2);
  }

  // Burn arrow, last-burn marker, plume, station, chaser
  const pc = px(rx, ry);
  const vn = Math.hypot(vx, vy);
  const vh = [vx / vn, vy / vn];
  const dn = ph.on ? ph.d : ph.nx; //                 burn direction shown
  const cl = dn > 0 ? 9 : 10;
  const seg = (L, sgn) => L.map((l) => [pc.x + sgn * l * vh[0], pc.y - sgn * l * vh[1]]);
  line(view, seg([4, 13], dn), col(cl), 2.5, ph.on ? '-' : ':');
  if (ph.bp) sprite(view, SPR_MARK, px(ph.bp[0], ph.bp[1]));
  if (ph.u !== 0) line(view, seg([2, S.plumeLen], -ph.d), col(16), 4); // exhaust opposite thrust
  sprite(view, SPR_STATION, px(Math.cos(ph.ph), Math.sin(ph.ph)));
  sprite(view, SPR_CHASER, pc);

  // Title
  text('ORBITAL RENDEZVOUS', W / 2, 1.5, {
    size: 18, align: 'center', valign: 'top', color: col(10), bg: col(5), edge: col(10), edgeWidth: 1.5, margin: 4,
  });

  if (el.bound && el.e > 2e-3) {
    const rp = rD(el.pa) - 6;
    const ra = rD(el.aa) + 6;
    const c = Math.cos(el.om);
    const s = Math.sin(el.om);
    text('Pe', CX + rp * c, CY - rp * s, { size: 11, align: 'center', color: col(8) });
    text('Ap', CX - ra * c, CY + ra * s, { size: 11, align: 'center', color: col(8) });
  }

  // Hint bar: red (8) retrograde, blue (9) prograde
  const lab = dn > 0
    ? ['PROGRADE >>', 'SPEED UP: RAISE ORBIT, LOSE PHASE']
    : ['RETROGRADE <<', 'SLOW DOWN: LOWER ORBIT, GAIN PHASE'];
  const first = ph.on ? `BURNING ${lab[0]} - TAP TO CUT` : `TAP TO BURN ${lab[0]}`;
  text([first, lab[1]], 100, 148, { size: 14, align: 'center', valign: 'bottom', color: col(dn < 0 ? 8 : 9) });

  // HUD
  const hud = sprintf(
    'AHEAD %8.1f deg\nGAIN  %8.1f deg/rev\nRANGE %8.0f km\nREL V %8.1f m/s\nPERI  %8.0f km\nDV    %8.0f m/s\nORBIT %8.2f',
    el.lead, el.gain, ph.dR * P.R0, ph.dV * P.V0 * 1e3, el.pa * P.R0 - 6378, (P.DVb - ph.dvU) * P.V0 * 1e3, ph.t / (2 * Math.PI),
  );
  text(hud, 3, 3, { size: 11, valign: 'top', color: col(2), bg: col(1), edge: col(2), margin: 3 });

  // Message box (title / result)
  if (S.st !== 1) {
    text(S.st === 0 ? TITLE_MSG : S.msg, 44, 92, {
      size: 11, align: 'center', color: col(2), bg: col(1), edge: col(2), margin: 5,
    });
  }
}

startLoop({ dt: P.dt, update, render });
