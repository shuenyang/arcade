// Control Room checks: orientation math, content references (including
// hatches that line up in space), and a walkthrough that escapes the sleep
// bay and visits every room. Add walkthrough steps for every new puzzle, so a
// content change can never make the game unwinnable.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { CONTENT } from '../control-room/content/index.js';
import { createWorld, validateContent, holds } from '../control-room/engine/world.js';
import { FACES, faceRotation, isValid, rightOf, roll, turn } from '../control-room/engine/orient.js';
import * as keypad from '../control-room/puzzles/keypad/logic.js';

// every valid orientation: 6 fronts x 4 ups
const ALL = FACES.flatMap((front) => FACES.map((up) => ({ front, up }))).filter(isValid);

test('orientation: 24 orientations, right = up x front', () => {
  assert.equal(ALL.length, 24);
  assert.equal(rightOf({ front: '+x', up: '+z' }), '+y', 'facing fore, head zenith: starboard is on the right');
});

test('orientation: four turns or four rolls come back; opposite moves undo', () => {
  for (const o of ALL) {
    for (const dir of ['left', 'right', 'up', 'down']) {
      let p = o;
      for (let i = 0; i < 4; i++) p = turn(p, dir);
      assert.deepEqual(p, o, `4 x ${dir}`);
    }
    let p = o;
    for (let i = 0; i < 4; i++) p = roll(p, 'cw');
    assert.deepEqual(p, o, '4 x roll');
    assert.deepEqual(turn(turn(o, 'left'), 'right'), o);
    assert.deepEqual(turn(turn(o, 'up'), 'down'), o);
    assert.deepEqual(roll(roll(o, 'cw'), 'ccw'), o);
    for (const d of ['left', 'right', 'up', 'down']) assert.ok(isValid(turn(o, d)));
  }
});

test('orientation: a clockwise roll turns the image 90 degrees clockwise', () => {
  const o = { front: '+y', up: '+z' };
  assert.equal(faceRotation(o), 0);
  assert.equal(faceRotation(roll(o, 'cw')), 90);
  assert.equal(faceRotation(roll(roll(o, 'cw'), 'cw')), 180);
  assert.equal(faceRotation(roll(o, 'ccw')), 270);
  // looking up from fore or down from fore shows the ceiling/floor art upright
  assert.equal(faceRotation(turn({ front: '+x', up: '+z' }, 'up')), 0);
  assert.equal(faceRotation(turn({ front: '+x', up: '+z' }, 'down')), 0);
});

test('content has no broken references and hatches line up', () => {
  assert.deepEqual(validateContent(CONTENT), []);
});

test('validateContent catches mistakes', () => {
  const face = (hotspots = []) => ({ placeholder: '', hotspots });
  const broken = {
    start: { room: 'a', front: '+x', up: '+z' },
    items: {},
    zooms: {},
    rooms: {
      a: {
        faces: {
          '+x': face([{ id: 'h', label: 'Hatch', rect: [0, 0, 10, 10], onClick: [{ enter: 'b' }] }]),
          '-x': face([{ id: 'x', label: 'X', rect: [95, 0, 10, 10], onClick: [{ give: 'ghost' }] }]),
          '+y': face(), '-y': face(), '+z': face(),
        },
      },
      b: { faces: { '+x': face(), '-x': face(), '+y': face(), '-y': face(), '+z': face(), '-z': face() } },
      island: { faces: { '+x': face(), '-x': face(), '+y': face(), '-y': face(), '+z': face(), '-z': face() } },
    },
  };
  const errors = validateContent(broken).join('\n');
  assert.match(errors, /a: missing face -z/);
  assert.match(errors, /rect must be/);
  assert.match(errors, /unknown item "ghost"/);
  assert.match(errors, /hatch to b has no hatch back on b\/-x/);
  assert.match(errors, /island: no hatch leads here/);
});

test('conditions', () => {
  const state = { flags: new Set(['a']), inventory: ['badge'] };
  assert.ok(holds('a', state));
  assert.ok(holds('!b', state));
  assert.ok(holds('has:badge', state));
  assert.ok(holds(['a', '!b', 'has:badge'], state));
  assert.ok(!holds(['a', 'b'], state));
});

test('keypad check', () => {
  assert.ok(keypad.check({ code: '2207' }, '2207'));
  assert.ok(!keypad.check({ code: '2207' }, '2208'));
  assert.ok(!keypad.check({ code: '2207' }, 2207));
});

test('the console shows the hatch code', () => {
  const code = CONTENT.zooms.keypad.puzzle.code;
  assert.ok(CONTENT.zooms.console.screen.lines.some((l) => l.includes(code)));
});

/** Turn until facing `face` (searching turns), then return the world. */
function face(w, target) {
  const seen = new Set();
  const queue = [[]];
  const start = w.orientation;
  while (queue.length) {
    const path = queue.shift();
    let o = start;
    for (const d of path) o = turn(o, d);
    const key = o.front + o.up;
    if (seen.has(key)) continue;
    seen.add(key);
    if (o.front === target) {
      for (const d of path) w.turn(d);
      return w;
    }
    for (const d of ['left', 'right', 'up', 'down']) queue.push([...path, d]);
  }
  throw new Error('cannot face ' + target);
}

test('a close-up inside a close-up steps back to its parent', () => {
  const w = createWorld(CONTENT, null);
  w.jump({ zoom: 'pod' });
  w.click('display');
  assert.equal(w.view().id, 'pod-display');
  assert.ok(CONTENT.zooms['pod-display'].screen.lines.some((l) => l.includes('NO LIFE SIGNS')));
  w.back();
  assert.equal(w.view().id, 'pod');
  w.back();
  assert.equal(w.view().kind, 'face');
});

test('walkthrough: escape the sleep bay', () => {
  const w = createWorld(CONTENT);
  assert.equal(w.view().id, 'sleep/+y');

  // badge from the pod
  w.click('pod');
  assert.equal(w.view().id, 'pod');
  w.click('badge');
  assert.deepEqual(w.inventory, ['badge']);
  w.back();
  assert.equal(w.view().id, 'sleep/+y');

  // the locker needs the badge
  face(w, '+x');
  w.click('locker');
  assert.ok(!w.has('locker-open'));
  w.select('badge');
  w.click('locker');
  assert.ok(w.has('locker-open'));
  w.click('locker-open');
  w.click('note');
  assert.ok(w.inventory.includes('note'));
  w.back();

  // keypad opens the hatch, then through to the node facing the same way
  face(w, '-y');
  w.click('keypad');
  assert.equal(w.submit('0000').ok, false);
  assert.ok(w.submit('2207').ok);
  assert.equal(w.view().id, 'sleep/-y', 'solving leaves the close-up');
  assert.ok(!w.view().hotspots.some((h) => h.id === 'keypad'), 'the keypad is gone once the hatch is open');
  w.click('hatch-node');
  assert.equal(w.room, 'node');
  assert.equal(w.orientation.front, '-y', 'you keep facing the way you floated');
});

test('the archive stays sealed until the game is won', () => {
  const w = createWorld(CONTENT, { v: 2, room: 'node', front: '-y', up: '+z', zoom: null, flags: ['hatch-open'], inventory: [] });
  assert.ok(!w.view().hotspots.some((h) => h.id === 'hatch-archive'));
  w.click('archive-sealed');
  assert.equal(w.room, 'node');
  const won = createWorld(CONTENT, { v: 2, room: 'node', front: '-y', up: '+z', zoom: null, flags: ['hatch-open', 'game-won'], inventory: [] });
  assert.equal(won.view().image, 'assets/rooms/node_-y_open.webp');
  won.click('hatch-archive');
  assert.equal(won.room, 'archive');
});

test('walkthrough: every room can be visited once the game is won', () => {
  const w = createWorld(CONTENT, { v: 2, room: 'node', front: '+x', up: '+z', zoom: null, flags: ['hatch-open', 'game-won'], inventory: [] });
  const visited = new Set(['node']);
  // depth-first through hatches, coming back the way we went
  const go = (room) => {
    for (const f of FACES) {
      const h = CONTENT.rooms[room].faces[f].hotspots.find((x) => x.onClick?.some((e) => e.enter) && (!x.when || holds(x.when, { flags: new Set(['hatch-open', 'game-won']), inventory: [] })));
      if (!h) continue;
      const to = h.onClick.find((e) => e.enter).enter;
      if (visited.has(to)) continue;
      face(w, f);
      w.click(h.id);
      assert.equal(w.room, to);
      visited.add(to);
      go(to);
      face(w, f[0] === '+' ? '-' + f[1] : '+' + f[1]);
      const backHatch = w.view().hotspots.find((x) => x.onClick?.some((e) => e.enter === room));
      assert.ok(backHatch, `${to} has a hatch back to ${room}`);
      w.click(backHatch.id);
      assert.equal(w.room, room);
    }
  };
  go('node');
  assert.deepEqual([...visited].sort(), Object.keys(CONTENT.rooms).sort());
});

test('saves restore the same state; old or broken saves start fresh', () => {
  const a = createWorld(CONTENT);
  a.click('pod');
  a.click('badge');
  a.roll('cw');
  const b = createWorld(CONTENT, JSON.parse(JSON.stringify(a.serialize())));
  assert.equal(b.view().id, 'pod');
  assert.deepEqual(b.inventory, ['badge']);
  assert.ok(b.has('got:badge'));

  for (const bad of [{ v: 1, view: 'pod' }, { v: 2, room: 'gone', front: '+x', up: '+z' }, { v: 2, room: 'node', front: '+x', up: '-x' }]) {
    const c = createWorld(CONTENT, bad);
    assert.equal(c.view().id, 'sleep/+y');
  }
});
