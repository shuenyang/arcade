// Best-score persistence in localStorage. Every access is wrapped in
// try/catch: storage can be disabled (private mode, blocked cookies), and the
// game must still work, just without remembering the best score.

const PREFIX = 'arcade.';

export function getBest(key, fallback = null) {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    if (raw === null) return fallback;
    const v = Number(raw);
    return Number.isFinite(v) ? v : fallback;
  } catch {
    return fallback;
  }
}

export function setBest(key, value) {
  try {
    localStorage.setItem(PREFIX + key, String(value));
  } catch {
    /* storage unavailable: ignore */
  }
}

/**
 * Store `value` if it beats the stored best. `better(a, b)` says whether a
 * beats b (default: higher is better). Returns the resulting best.
 */
export function submitBest(key, value, better = (a, b) => a > b) {
  const best = getBest(key);
  if (best === null || better(value, best)) {
    setBest(key, value);
    return value;
  }
  return best;
}
