// Shared rendering for the two reaction-wheel games (rw-detumble, rw-tracking).
//
// The MATLAB originals build a small 3-D satellite out of patches inside
// hgtransforms and view it in a 2-D axes (orthographic, looking down -z,
// y up). Here the same model is transformed with makehgtform-style matrices
// and drawn with canvas paths. MATLAB's SortMethod 'childorder' draws
// objects in creation order; within each extruded prism only faces turned
// toward the viewer are drawn (back-face culling), which gives the same
// picture for these convex parts.

import { MatlabTwister } from '../common/random.js';

// ---------------------------------------------------------------- palettes
/** Hex-string palette (rw-detumble: sscanf(...,'%2x') reshaped 3xN). */
export function paletteFromHex(hex) {
  const b = hex.match(/../g).map((h) => parseInt(h, 16) / 255);
  return Array.from({ length: b.length / 3 }, (_, i) => b.slice(3 * i, 3 * i + 3));
}

/** Character palette (rw-tracking: (double(str)-32)/94 reshaped 3xN). */
export function paletteFromChars(str) {
  const v = [...str].map((ch) => (ch.charCodeAt(0) - 32) / 94);
  return Array.from({ length: v.length / 3 }, (_, i) => v.slice(3 * i, 3 * i + 3));
}

export const rgb = (c, a = 1) =>
  a === 1
    ? `rgb(${c.map((v) => Math.round(Math.min(1, v) * 255)).join(',')})`
    : `rgba(${c.map((v) => Math.round(Math.min(1, v) * 255)).join(',')},${a})`;

// ---------------------------------------------------------------- makehgtform
// 3x4 affine matrices [r00 r01 r02 t0; r10 r11 r12 t1; r20 r21 r22 t2], row-major.
const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
export const translate = (x, y, z) => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
export const scale = (sx, sy = sx, sz = sx) => [sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0];
export const xrotate = (a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0];
};
export const zrotate = (a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0];
};

export function mul(A, B) {
  const C = new Array(12);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 4; c++) {
      let v = A[4 * r] * B[c] + A[4 * r + 1] * B[4 + c] + A[4 * r + 2] * B[8 + c];
      if (c === 3) v += A[4 * r + 3];
      C[4 * r + c] = v;
    }
  }
  return C;
}

/** makehgtform('a',..,'b',..) == compose(A, B, ...) (left to right, applied right first). */
export const compose = (...ms) => ms.reduce(mul, I());

export const apply = (M, x, y, z) => [
  M[0] * x + M[1] * y + M[2] * z + M[3],
  M[4] * x + M[5] * y + M[6] * z + M[7],
  M[8] * x + M[9] * y + M[10] * z + M[11],
];

/** z of a local normal after M (inverse-transpose of the linear part, sign only). */
function normalZ(M, n) {
  // cofactor row 3 of the 3x3 linear part = (inverse-transpose * det) third row
  const [a, b, c, , d, e, f, , g, h, i] = M;
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  const c20 = b * f - c * e;
  const c21 = -(a * f - c * d);
  const c22 = a * e - b * d;
  return Math.sign(det) * (c20 * n[0] + c21 * n[1] + c22 * n[2]);
}

// ---------------------------------------------------------------- model
const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));

/**
 * Extruded polygon (prism() / Z() in the originals): caps at z1 (colour
 * .45c), sides shaded by their outward x-normal (c*(.6 + .25 nx)), cap at
 * z2 (c). Edges in colour k, 0.75 pt.
 */
function prism(xs, ys, z1, z2, colorIndex) {
  const n = xs.length;
  let area = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += xs[i] * ys[j] - xs[j] * ys[i];
  }
  const sa = Math.sign(area);
  const faces = [];
  const bottom = xs.map((x, i) => [x, ys[i], z1]);
  const top = xs.map((x, i) => [x, ys[i], z2]);
  faces.push({ pts: bottom, normal: [0, 0, -1], shade: 'dark' });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const dx = xs[j] - xs[i];
    const dy = ys[j] - ys[i];
    const len = Math.max(Math.hypot(dx, dy), Number.EPSILON);
    const nx = (sa * dy) / len;
    const ny = (-sa * dx) / len;
    faces.push({
      pts: [[xs[i], ys[i], z1], [xs[j], ys[j], z1], [xs[j], ys[j], z2], [xs[i], ys[i], z2]],
      normal: [nx, ny, 0],
      shade: 0.6 + 0.25 * nx,
    });
  }
  faces.push({ pts: top, normal: [0, 0, 1], shade: 1 });
  return { kind: 'prism', faces, color: colorIndex };
}

const flat = (xs, ys, z, color) => ({ kind: 'flat', pts: xs.map((x, i) => [x, ys[i], z]), color });
const segs = (lines, color, width) => ({ kind: 'lines', lines, color, width });
const box = (x1, x2, y1, y2, z1, z2, c) => prism([x1, x2, x2, x1], [y1, y1, y2, y2], z1, z2, c);

/** The satellite, in creation order, in body coordinates (both games share it). */
export function satelliteModel() {
  const th = linspace(0, Math.PI, 13);
  const parts = [];
  parts.push(prism(th.map((t) => 6.5 * Math.cos(t)), th.map((t) => 6 + 3.5 * Math.sin(t)), -3, 3, 9)); // dish housing
  parts.push(flat(th.map((t) => 1.2 * Math.cos(2 * t)), th.map((t) => 7.5 + 1.2 * Math.sin(2 * t)), 3.05, 4)); // dish
  for (const s of [-1, 1]) { // wings
    parts.push(segs([[[s * 7, 0, 0], [s * 12, 0, 0]]], 4, 2.5)); //                      boom
    parts.push(box(s * 12, s * 22, -4.5, 4.5, -0.6, 0.6, 5)); //                          panel
    parts.push(segs([14.5, 17, 19.5].map((x) => [[s * x, -4.5, 0.65], [s * x, 4.5, 0.65]]), 6, 0.75)); // cell lines
    parts.push(segs([[[s * 12, 0, 0.65], [s * 22, 0, 0.65]]], 6, 0.75));
  }
  parts.push(box(-7, 7, -5.5, 6, -5, 5, 3)); //                                           bus
  parts.push(box(-7, 7, -8, -5.5, -5, 5, 4)); //                                          bus band
  parts.push(flat([-5.5, 5.5, 5.5, -5.5], [-6.5, -6.5, 4.5, 4.5], 5.05, 8)); //          front panel
  parts.push(box(-3, 3, -13, -8, -3, 3, 7)); //                                           engine block
  parts.push(segs([-10, -11.8].map((y) => [[-3.03, y, 3.03], [3.03, y, 3.03]]), 9, 1));
  const c = linspace(0, 2 * Math.PI, 30);
  parts.push({ kind: 'ring', pts: c.map((a) => [2.2 * Math.cos(a), -13.05, 2.2 * Math.sin(a)]), fill: 1, edge: 9, width: 1 }); // nozzle
  return { parts, wheelRing: c };
}

// ---------------------------------------------------------------- drawing
function pathPts(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

/**
 * Draw the satellite. M = body transform (S.T.Matrix), Mw = wheel transform
 * relative to the body (S.Tw.Matrix). pal = palette (1-based indices), pt =
 * world units per point (line widths). ctx must already be in world units.
 */
export function drawSatellite(ctx, model, M, Mw, pal, pt) {
  const P = (i) => pal[i - 1];
  const k = rgb(P(2));
  ctx.lineJoin = 'round';
  for (const part of model.parts) {
    if (part.kind === 'prism') {
      const c = P(part.color);
      for (const f of part.faces) {
        if (normalZ(M, f.normal) < -1e-9) continue; // back face
        const col = f.shade === 'dark' ? c.map((v) => 0.45 * v) : c.map((v) => v * f.shade);
        pathPts(ctx, f.pts.map((p) => apply(M, ...p)));
        ctx.fillStyle = rgb(col);
        ctx.fill();
        ctx.strokeStyle = k;
        ctx.lineWidth = 0.75 * pt;
        ctx.stroke();
      }
    } else if (part.kind === 'flat') {
      pathPts(ctx, part.pts.map((p) => apply(M, ...p)));
      ctx.fillStyle = rgb(P(part.color));
      ctx.fill();
      ctx.strokeStyle = k;
      ctx.lineWidth = 0.75 * pt;
      ctx.stroke();
    } else if (part.kind === 'lines') {
      ctx.strokeStyle = rgb(P(part.color));
      ctx.lineWidth = part.width * pt;
      for (const [a, b] of part.lines) {
        const [ax, ay] = apply(M, ...a);
        const [bx, by] = apply(M, ...b);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    } else if (part.kind === 'ring') {
      pathPts(ctx, part.pts.map((p) => apply(M, ...p)));
      ctx.fillStyle = rgb(P(part.fill));
      ctx.fill();
      ctx.strokeStyle = rgb(P(part.edge));
      ctx.lineWidth = part.width * pt;
      ctx.stroke();
    }
  }
  // Reaction wheel (S.Tw): disc + spoke, spinning with the wheel angle
  const W = mul(M, Mw);
  pathPts(ctx, model.wheelRing.map((a) => apply(W, 3.2 * Math.cos(a), 3.2 * Math.sin(a), 0)));
  ctx.fillStyle = rgb(P(7));
  ctx.fill();
  ctx.strokeStyle = rgb(P(6));
  ctx.lineWidth = 1 * pt;
  ctx.stroke();
  const [ax, ay] = apply(W, -2.8, 0, 0);
  const [bx, by] = apply(W, 2.8, 0, 0);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.strokeStyle = rgb(P(9));
  ctx.lineWidth = 2 * pt;
  ctx.stroke();
}

/** Filled polygon in world coordinates. */
export function poly(ctx, pts, { fill = null, edge = null, width = 0, alpha = 1 } = {}) {
  pathPts(ctx, pts);
  if (fill) {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  if (edge) {
    ctx.strokeStyle = edge;
    ctx.lineWidth = width;
    ctx.stroke();
  }
}

/** Open polyline; NaN points break the line (as in MATLAB). */
export function polyline(ctx, pts, color, width, style = '-', pt = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = style === ':' ? 'round' : 'butt';
  ctx.setLineDash(style === ':' ? [0.01, 3 * 0.75 * pt] : style === '--' ? [6 * 0.75 * pt, 4 * 0.75 * pt] : []);
  ctx.beginPath();
  let pen = false;
  for (const [x, y] of pts) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      pen = false;
      continue;
    }
    if (pen) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
    pen = true;
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

// ---------------------------------------------------------------- scenery (rng(5))
/**
 * Stars and continent blobs from rng(5), drawn in the originals' order:
 * stars a = 2*pi*rand(1,90), r = 12+140*sqrt(rand(1,90)), bright = rand(1,90) > .6,
 * then one blob set per spec {n, size: [lo hi], asp}, each blob using five
 * draws (size, two shape phases, latitude, longitude). Blob outlines are
 * returned as [lon, lat] pairs on the unit sphere, as in the tracking entry.
 * lonSpan/latSpan: 40/16 deg (detumble) or 66/24 deg (tracking).
 */
export function buildScenery(specs, { lonSpan, latSpan }) {
  const rng = new MatlabTwister(5);
  const a = Array.from({ length: 90 }, () => 2 * Math.PI * rng.rand());
  const r = Array.from({ length: 90 }, () => 12 + 140 * Math.sqrt(rng.rand()));
  const bright = Array.from({ length: 90 }, () => rng.rand() > 0.6);
  const stars = a.map((ai, i) => ({ a: ai, r: r[i], bright: bright[i] }));

  const t = linspace(0, 2 * Math.PI, 25);
  const deg = (x) => (Math.PI / 180) * x;
  const blobSets = specs.map(({ n, size, asp }) => {
    const blobs = [];
    for (let i = 0; i < n; i++) {
      const sz = size[0] + (size[1] - size[0]) * rng.rand();
      const p1 = 6 * rng.rand();
      const p2 = 6 * rng.rand();
      const b = deg(latSpan * rng.rand() - 17);
      const o = deg(lonSpan * rng.rand() - 12);
      blobs.push(
        t.map((ti) => {
          const rr = sz * (1 + 0.3 * Math.sin(3 * ti + p1) + 0.2 * Math.sin(5 * ti + p2));
          return [o + (rr * Math.cos(ti)) / 637.8 / Math.cos(b), Math.max(-0.3, b + (asp * rr * Math.sin(ti)) / 637.8)];
        }),
      );
    }
    return blobs;
  });
  return { stars, blobSets };
}
