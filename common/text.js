// MATLAB-style text() for canvas: multi-line text anchored at a world point,
// Horizontal/VerticalAlignment, optional BackgroundColor/EdgeColor box with
// Margin. Drawn in CSS pixels on top of the world so it stays crisp.
//
// Sizes follow MATLAB units: `size` in points, `margin` in pixels, `edgeWidth`
// in points. `pt` is how many world units one point spans on the original
// figure (per game, chosen so text covers the same share of the axes as in
// MATLAB). Text never renders below `minPx` CSS pixels; when clamped, margin
// and border grow by the same factor so boxes keep their proportions.

export const FONT_FAMILY = '"Courier New", Courier, monospace';

export function drawText(ctx, view, text, x, y, o = {}) {
  const {
    size = 10,
    pt = 0.25,
    minPx = 8,
    align = 'left', // 'left' | 'center' | 'right'
    valign = 'middle', // 'top' | 'middle' | 'bottom'
    color = '#fff',
    bg = null,
    edge = null,
    edgeWidth = 0.5,
    margin = 3,
    bold = true,
  } = o;
  const lines = Array.isArray(text) ? text : String(text).split('\n');
  const nominal = size * pt * view.scale;
  const px = Math.max(minPx, nominal);
  const grow = px / nominal;
  const unitPx = pt * view.scale * grow; // CSS px per point (after clamping)

  view.applyScreen(ctx);
  ctx.font = `${bold ? 'bold ' : ''}${px}px ${FONT_FAMILY}`;
  const lh = px * 1.15;
  const widths = lines.map((l) => ctx.measureText(l).width);
  const tw = Math.max(0, ...widths);
  const th = lh * lines.length;
  let [sx, sy] = view.toScreen(x, y);
  if (align === 'center') sx -= tw / 2;
  else if (align === 'right') sx -= tw;
  if (valign === 'middle') sy -= th / 2;
  else if (valign === 'bottom') sy -= th;

  if (bg || edge) {
    const m = margin * 0.75 * unitPx; // MATLAB margin is in pixels (= 0.75 pt)
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(sx - m, sy - m, tw + 2 * m, th + 2 * m);
    }
    if (edge) {
      ctx.lineWidth = Math.max(1, edgeWidth * unitPx);
      ctx.strokeStyle = edge;
      ctx.strokeRect(sx - m, sy - m, tw + 2 * m, th + 2 * m);
    }
  }
  ctx.fillStyle = color;
  ctx.textBaseline = 'top';
  lines.forEach((l, i) => {
    let lx = sx;
    if (align === 'center') lx += (tw - widths[i]) / 2;
    else if (align === 'right') lx += tw - widths[i];
    ctx.fillText(l, lx, sy + i * lh + px * 0.08);
  });
}
