// The whole game as data. The engine (engine/world.js) knows nothing about
// the story; it only follows what these files say.
//
// ROOMS (content/rooms/*.js) are boxes with six FACES, named by station body
// axis: +x fore, -x aft, +y starboard, -y port, +z zenith, -z nadir. Every
// room must define all six. A face has:
//   placeholder   what the finished art should show (rendered as text until
//                 there is an image, so it doubles as the art brief)
//   image         optional, e.g. 'assets/rooms/sleep_+y.webp' (square, drawn
//                 with zenith up for walls; see CANONICAL_UP in engine/orient.js)
//   hotspots      clickable rectangles: { id, label, rect: [x, y, w, h] in % of
//                 the (unrotated) image, when?, onClick?, onUse?: { item: effects } }
//   variants      optional [{ when, image?, placeholder? }]
//
// CLOSE-UPS (a room's `zooms`) are single views of one object: { room, title,
// placeholder, image?, screen?: { rect, lines }, hotspots, puzzle?, parent? }.
// They show upright, whatever the player's roll. With `parent` (another close-up
// in the same room), stepping back returns to that close-up instead of the room.
//
// CONDITIONS (`when`): 'flag', '!flag', 'has:item', or an array of these.
// Picking up an item also sets the flag 'got:<item>'.
//
// EFFECTS: { say }, { give }, { take }, { set }, { clear },
//   { zoom: 'closeUpId' }, { back: true } (leave the close-up),
//   { enter: 'roomId' } (go through a hatch; you keep facing the same way).
// A hatch on face f into room B must be matched by a hatch on B's opposite
// face back into this room; validateContent() checks it.

import { ITEMS } from './items.js';
import sleep from './rooms/sleep.js';
import node from './rooms/node.js';
import archive from './rooms/archive.js';
import lab from './rooms/lab.js';
import control from './rooms/control.js';
import avionics from './rooms/avionics.js';
import sim from './rooms/sim.js';
import bridge from './rooms/bridge.js';

// play order (story bible): 1 sleep bay ... 8 bridge
const ROOMS = [sleep, node, archive, lab, control, avionics, sim, bridge];

export const CONTENT = {
  start: { room: 'sleep', front: '+y', up: '+z' },
  items: ITEMS,
  rooms: Object.fromEntries(ROOMS.map((r) => [r.id, r])),
  zooms: Object.assign({}, ...ROOMS.map((r) => r.zooms ?? {})),
};
