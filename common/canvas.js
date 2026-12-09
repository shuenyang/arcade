// HiDPI canvas setup and a world -> screen transform.
//
// fitCanvas() keeps the canvas backing store at (CSS size x devicePixelRatio)
// as the container resizes. makeView() maps a world rectangle (in MATLAB axes
// units, e.g. XLim/YLim) onto the canvas, letterboxed with uniform scale.
// With yUp = true, world y grows upward and the flip happens here only; with
// yUp = false the world is y-down like a MATLAB axes with YDir = 'reverse'.

export function fitCanvas(canvas, onResize) {
  const ctx = canvas.getContext('2d');
  const size = { width: 1, height: 1, dpr: 1 };

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    size.width = Math.max(1, rect.width);
    size.height = Math.max(1, rect.height);
    size.dpr = dpr;
    const w = Math.round(size.width * dpr);
    const h = Math.round(size.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (onResize) onResize(size);
  }

  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize); // catches DPR changes (zoom)
  resize();
  return { ctx, size };
}

/**
 * @param size   {width, height, dpr} in CSS pixels (from fitCanvas)
 * @param world  {x0, x1, y0, y1} visible world rectangle
 * @param yUp    true: y0 at the bottom; false: y0 at the top
 */
export function makeView(size, world, yUp = true) {
  const ww = world.x1 - world.x0;
  const wh = world.y1 - world.y0;
  const scale = Math.min(size.width / ww, size.height / wh); // CSS px per unit
  const ox = (size.width - ww * scale) / 2;
  const oy = (size.height - wh * scale) / 2;
  const sy = yUp ? -scale : scale;
  const y0 = yUp ? oy + wh * scale : oy;

  return {
    scale,
    dpr: size.dpr,
    /** World point -> CSS pixel. */
    toScreen(x, y) {
      return [ox + (x - world.x0) * scale, y0 + (y - world.y0) * sy];
    },
    /** Set ctx so subsequent drawing is in world units (device pixels baked in). */
    apply(ctx) {
      const d = size.dpr;
      ctx.setTransform(d * scale, 0, 0, d * sy, d * (ox - world.x0 * scale), d * (y0 - world.y0 * sy));
    },
    /** Set ctx to CSS pixels (for crisp text overlays). */
    applyScreen(ctx) {
      ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    },
  };
}
