// Small builders for room content, so each room file reads like a list of
// what is on each wall.

/** A hatch in the middle of a face that leads into another room (rect: the kit gate as rendered). */
export function hatch(to, label, extra = {}) {
  return { id: `hatch-${to}`, label, rect: [29, 27, 42, 47], onClick: [{ enter: to }], ...extra };
}

/** Something you can click that only answers with a line of text. */
export function thing(id, label, rect, say) {
  return { id, label, rect, onClick: [{ say }] };
}

/** A placeholder for a puzzle that is not built yet. */
export function station(id, label, rect, what) {
  return thing(id, label, rect, `${what} (Puzzle comes later.)`);
}
