// Small helpers that reproduce MATLAB semantics where JS differs.

/** MATLAB round(): halves round away from zero (Math.round rounds them up). */
export function mround(x) {
  return Math.sign(x) * Math.round(Math.abs(x));
}

/** MATLAB mod(a, n) for n > 0: result has the sign of n. */
export function mod(a, n) {
  return ((a % n) + n) % n;
}

/**
 * Minimal sprintf for the numeric fields used in the HUDs:
 * %d, %f/%.Nf/%W.Nf, %+W.Nf, %s and %%.
 */
export function sprintf(fmt, ...args) {
  let i = 0;
  return fmt.replace(/%([+-]?)(\d*)(?:\.(\d+))?([dfs%])/g, (_m, flag, width, prec, conv) => {
    if (conv === '%') return '%';
    const a = args[i++];
    let s;
    if (conv === 's') s = String(a);
    else if (conv === 'd') s = String(mround(a));
    else s = Number(a).toFixed(prec === undefined ? 6 : Number(prec));
    if (flag === '+' && conv !== 's' && !s.startsWith('-')) s = '+' + s;
    const w = width ? Number(width) : 0;
    return flag === '-' ? s.padEnd(w) : s.padStart(w);
  });
}
