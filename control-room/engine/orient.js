// Orientation in microgravity: pure math, no DOM.
//
// Every room is a box with six faces, named by station body axis:
//   +x fore   -x aft   +y starboard   -y port   +z zenith   -z nadir
// The player's orientation is { front, up }: the face looked at, and the
// direction that is "up" on screen. Screen right = up x front (facing fore
// with zenith up, right is starboard).
//
// Each face image is drawn once, with a canonical up (walls: zenith, so
// lights on the ceiling stay a "local vertical" like on the ISS). When the
// player's up differs, the image is shown rotated: faceRotation() gives the
// clockwise angle.

export const FACES = ['+x', '-x', '+y', '-y', '+z', '-z'];

export const FACE_NAMES = { '+x': 'fore', '-x': 'aft', '+y': 'starboard', '-y': 'port', '+z': 'zenith', '-z': 'nadir' };

/** The up direction each face image is drawn with. */
export const CANONICAL_UP = { '+x': '+z', '-x': '+z', '+y': '+z', '-y': '+z', '+z': '-x', '-z': '+x' };

const V = { '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0], '-y': [0, -1, 0], '+z': [0, 0, 1], '-z': [0, 0, -1] };

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const face = (v) => FACES.find((f) => V[f].every((c, i) => c === v[i]));

export const opposite = (f) => (f[0] === '+' ? '-' : '+') + f[1];

export function isValid(o) {
  return !!o && FACES.includes(o.front) && FACES.includes(o.up) && o.front[1] !== o.up[1];
}

export function rightOf({ front, up }) {
  return face(cross(V[up], V[front]));
}

/** Turn 90 degrees: dir is 'left' | 'right' | 'up' | 'down' (relative to the screen). */
export function turn(o, dir) {
  const right = rightOf(o);
  if (dir === 'right') return { front: right, up: o.up };
  if (dir === 'left') return { front: opposite(right), up: o.up };
  if (dir === 'up') return { front: o.up, up: opposite(o.front) };
  if (dir === 'down') return { front: opposite(o.up), up: o.front };
  return { ...o };
}

/** Roll 90 degrees about the line of sight: 'cw' turns the image clockwise on screen. */
export function roll(o, dir) {
  const cw = face(cross(V[o.front], V[o.up]));
  return { front: o.front, up: dir === 'cw' ? cw : opposite(cw) };
}

/** Clockwise screen rotation (0, 90, 180 or 270 degrees) of the current face's image. */
export function faceRotation(o) {
  const cu = CANONICAL_UP[o.front];
  if (cu === o.up) return 0;
  if (cu === rightOf(o)) return 90;
  if (cu === opposite(o.up)) return 180;
  return 270;
}
