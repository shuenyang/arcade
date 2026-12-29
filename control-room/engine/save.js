// Progress saving in localStorage. Every access is wrapped in try/catch:
// storage can be disabled (private mode, blocked cookies) and the game must
// still work, just without remembering progress.

const KEY = 'arcade.control-room.save';

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeSave(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage unavailable: ignore */
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
