// Escape-room world: pure game logic, no DOM, so tests can play the game.
//
// State: the room you are in, your orientation { front, up } (see orient.js),
// the close-up you are looking at (or none), a set of flags (things that
// happened), the inventory and the selected item. Every action returns the
// lines to show as messages. See content/index.js for the data format.

import { PUZZLES } from '../puzzles/logic.js';
import { FACES, FACE_NAMES, faceRotation, isValid, opposite, roll, turn } from './orient.js';

/** True if `cond` (flag, '!flag', 'has:item', or an array of these) holds. */
export function holds(cond, state) {
  if (cond == null) return true;
  const list = Array.isArray(cond) ? cond : [cond];
  return list.every((c) => {
    const neg = c.startsWith('!');
    const key = neg ? c.slice(1) : c;
    const v = key.startsWith('has:') ? state.inventory.includes(key.slice(4)) : state.flags.has(key);
    return neg ? !v : v;
  });
}

const cap = (s) => s[0].toUpperCase() + s.slice(1);

export function createWorld(content, saved = null) {
  const { start } = content;
  const state = { room: start.room, front: start.front, up: start.up, zoom: null, flags: new Set(), inventory: [], selected: null };

  if (saved && saved.v === 2 && content.rooms[saved.room] && isValid(saved)) {
    Object.assign(state, { room: saved.room, front: saved.front, up: saved.up });
    if (content.zooms[saved.zoom]?.room === saved.room) state.zoom = saved.zoom;
    state.flags = new Set(saved.flags ?? []);
    state.inventory = (saved.inventory ?? []).filter((i) => content.items[i]);
  }

  function resolve(base, extra) {
    const variant = (base.variants ?? []).find((x) => holds(x.when, state)) ?? {};
    const { when: _ignored, ...override } = variant;
    const puzzle = base.puzzle && !state.flags.has(base.puzzle.solved) ? base.puzzle : null;
    return { ...extra, ...base, ...override, puzzle, hotspots: (base.hotspots ?? []).filter((h) => holds(h.when, state)) };
  }

  /** What the player sees now: a face of the room, or a close-up. */
  function view() {
    const room = content.rooms[state.room];
    if (state.zoom) {
      return resolve(content.zooms[state.zoom], { id: state.zoom, kind: 'zoom', roomName: room.name, rotation: 0 });
    }
    return resolve(room.faces[state.front], {
      id: `${state.room}/${state.front}`,
      kind: 'face',
      roomName: room.name,
      face: state.front,
      up: state.up,
      rotation: faceRotation(state),
      title: `${room.name} · ${cap(FACE_NAMES[state.front])}`,
    });
  }

  function run(effects = [], said = []) {
    for (const e of effects) {
      if (e.say) said.push(e.say);
      if (e.give && !state.inventory.includes(e.give)) {
        state.inventory.push(e.give);
        state.flags.add('got:' + e.give);
      }
      if (e.take) {
        state.inventory = state.inventory.filter((i) => i !== e.take);
        if (state.selected === e.take) state.selected = null;
      }
      if (e.set) state.flags.add(e.set);
      if (e.clear) state.flags.delete(e.clear);
      if (e.zoom) state.zoom = e.zoom;
      if (e.back) state.zoom = content.zooms[state.zoom]?.parent ?? null;
      if (e.enter) {
        // through a hatch: same orientation, new room
        state.room = e.enter;
        state.zoom = null;
      }
    }
    return said;
  }

  return {
    view,
    get room() {
      return state.room;
    },
    get orientation() {
      return { front: state.front, up: state.up };
    },
    get inventory() {
      return [...state.inventory];
    },
    get selected() {
      return state.selected;
    },
    has: (flag) => state.flags.has(flag),

    /** dir: 'left' | 'right' | 'up' | 'down'. Faces only. */
    turn(dir) {
      if (!state.zoom) Object.assign(state, turn(state, dir));
      return [];
    },

    /** dir: 'cw' | 'ccw'. Faces only. */
    roll(dir) {
      if (!state.zoom) Object.assign(state, roll(state, dir));
      return [];
    },

    /** Leave a close-up: back to its parent close-up if it has one, else to the room. */
    back() {
      state.zoom = state.zoom ? (content.zooms[state.zoom].parent ?? null) : null;
      return [];
    },

    /** Development jump: { room?, zoom? }. */
    jump({ room, zoom } = {}) {
      if (content.rooms[room]) {
        state.room = room;
        state.zoom = null;
      }
      if (content.zooms[zoom]) {
        state.room = content.zooms[zoom].room;
        state.zoom = zoom;
      }
      return [];
    },

    /**
     * Click a hotspot. With an item selected, the hotspot's onUse for that
     * item runs; if it has none, the item is put away and onClick runs.
     */
    click(hotspotId) {
      const h = view().hotspots.find((x) => x.id === hotspotId);
      if (!h) return [];
      const item = state.selected;
      if (item) {
        state.selected = null;
        if (h.onUse?.[item]) return run(h.onUse[item]);
      }
      return run(h.onClick);
    },

    /** Select an item (or put it away if already selected). */
    select(itemId) {
      if (!state.inventory.includes(itemId)) return [];
      if (state.selected === itemId) {
        state.selected = null;
        return [];
      }
      state.selected = itemId;
      return [content.items[itemId].description];
    },

    /** Answer the current close-up's puzzle. Returns { ok, said }. */
    submit(answer) {
      const p = view().puzzle;
      if (!p) return { ok: false, said: [] };
      if (!PUZZLES[p.type].check(p, answer)) return { ok: false, said: [] };
      state.flags.add(p.solved);
      return { ok: true, said: run(p.onSolve) };
    },

    serialize() {
      return { v: 2, room: state.room, front: state.front, up: state.up, zoom: state.zoom, flags: [...state.flags], inventory: [...state.inventory] };
    },
  };
}

/**
 * Check the content for broken references. Returns a list of problems
 * (empty when everything is fine). Run by the tests and, in the browser,
 * on every load (problems are logged to the console).
 */
export function validateContent(content) {
  const errors = [];
  const { rooms, zooms, items, start } = content;
  if (!rooms[start.room]) errors.push(`start room "${start.room}" does not exist`);
  if (!isValid(start)) errors.push('start orientation is not valid');

  const checkHotspots = (where, hotspots = []) => {
    const ids = new Set();
    for (const h of hotspots) {
      const at = `${where}/${h.id}`;
      if (!h.label) errors.push(`${at}: missing label (needed for screen readers)`);
      const [x, y, w, hh] = h.rect ?? [];
      if (![x, y, w, hh].every(Number.isFinite) || x < 0 || y < 0 || w <= 0 || hh <= 0 || x + w > 100 || y + hh > 100) {
        errors.push(`${at}: rect must be [x, y, w, h] inside 0..100`);
      }
      checkEffects(at, h.onClick);
      for (const [item, effects] of Object.entries(h.onUse ?? {})) {
        if (!items[item]) errors.push(`${at}: onUse unknown item "${item}"`);
        checkEffects(at, effects);
      }
      if (ids.has(h.id) && !h.when) errors.push(`${at}: duplicate hotspot id`);
      ids.add(h.id);
    }
  };
  const checkEffects = (where, effects = []) => {
    for (const e of effects) {
      if (e.zoom && !zooms[e.zoom]) errors.push(`${where}: zoom -> unknown close-up "${e.zoom}"`);
      if (e.enter && !rooms[e.enter]) errors.push(`${where}: enter -> unknown room "${e.enter}"`);
      if (e.go) errors.push(`${where}: "go" is no longer used; use zoom, enter or back`);
      for (const k of ['give', 'take']) if (e[k] && !items[e[k]]) errors.push(`${where}: ${k} unknown item "${e[k]}"`);
    }
  };
  const enters = (hotspots = []) => hotspots.flatMap((h) => (h.onClick ?? []).filter((e) => e.enter).map((e) => e.enter));

  for (const [id, room] of Object.entries(rooms)) {
    for (const f of FACES) {
      if (!room.faces?.[f]) {
        errors.push(`${id}: missing face ${f}`);
        continue;
      }
      checkHotspots(`${id}/${f}`, room.faces[f].hotspots);
      // hatches must match in space: a hatch on face f into room B needs a hatch back on B's opposite face
      for (const to of enters(room.faces[f].hotspots)) {
        const back = rooms[to]?.faces?.[opposite(f)];
        if (back && !enters(back.hotspots).includes(id)) errors.push(`${id}/${f}: hatch to ${to} has no hatch back on ${to}/${opposite(f)}`);
      }
    }
  }

  for (const [id, z] of Object.entries(zooms)) {
    if (!rooms[z.room]) errors.push(`close-up ${id}: room "${z.room}" does not exist`);
    if (z.parent && zooms[z.parent]?.room !== z.room) errors.push(`close-up ${id}: parent "${z.parent}" is not a close-up in the same room`);
    checkHotspots(id, z.hotspots);
    if (z.puzzle) {
      if (!PUZZLES[z.puzzle.type]) errors.push(`${id}: unknown puzzle type "${z.puzzle.type}"`);
      if (!z.puzzle.solved) errors.push(`${id}: puzzle needs a "solved" flag`);
      checkEffects(`${id}/puzzle`, z.puzzle.onSolve);
    }
  }

  // every room reachable from the start through hatches (ignoring locks)
  const seen = new Set();
  const queue = rooms[start.room] ? [start.room] : [];
  while (queue.length) {
    const id = queue.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    for (const f of FACES) for (const to of enters(rooms[id].faces?.[f]?.hotspots)) if (!seen.has(to)) queue.push(to);
  }
  for (const id of Object.keys(rooms)) if (!seen.has(id)) errors.push(`${id}: no hatch leads here from the start`);

  return errors;
}
