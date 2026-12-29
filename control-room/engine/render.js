// Scene renderer (browser only): draws the current view as DOM.
//
// The square scene holds a rotating layer (the face image or placeholder, a
// terminal panel, and the hotspots) so a rolled view turns the art and its
// hotspots together. On top, unrotated: the puzzle panel, the turn arrows,
// the roll buttons, the back button and a "where am I" label. The message
// line and the inventory sit under the scene.
//
// Keys: arrows turn 90 degrees, R rolls clockwise (Shift+R the other way),
// Esc or Backspace leaves a close-up.

import { PUZZLE_UI } from '../puzzles/ui.js';
import { CANONICAL_UP, FACE_NAMES, opposite, rightOf } from './orient.js';

// Placeholder perspective: one-point view down the room. The far wall (the
// face you look at) sits inset by FAR % of the view; the four surfaces
// around it recede toward it. Depth rings are spaced as 1/z.
const FAR = 14;
const RINGS = [0.3, 0.55, 0.78];

const FADE_MS = 140;

const ICONS = {
  left: 'M15 5 8 12l7 7',
  right: 'M9 5l7 7-7 7',
  up: 'M5 15l7-7 7 7',
  down: 'M5 9l7 7 7-7',
  back: 'M10 6 4 12l6 6M4 12h16',
  cw: 'M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5',
  ccw: 'M4 12a8 8 0 1 0 2.34-5.66M4 4v5h5',
};

export function createRenderer({ scene, message, inventory }, { world, content, debug = false, onChange = () => {} }) {
  scene.innerHTML = `
    <div class="cr-view">
      <div class="cr-backdrop"></div>
      <div class="cr-hotspots"></div>
    </div>
    <div class="cr-puzzle"></div>
    <p class="cr-where" aria-live="polite"></p>
    ${button('cr-nav cr-left', 'Turn left', 'left')}
    ${button('cr-nav cr-right', 'Turn right', 'right')}
    ${button('cr-nav cr-up', 'Look up', 'up')}
    ${button('cr-nav cr-down', 'Look down', 'down')}
    ${button('cr-tool cr-back', 'Step back (Esc)', 'back')}
    <div class="cr-roll">
      ${button('cr-tool', 'Roll counter-clockwise (Shift+R)', 'ccw', 'data-roll="ccw"')}
      ${button('cr-tool', 'Roll clockwise (R)', 'cw', 'data-roll="cw"')}
    </div>`;
  const $ = (s) => scene.querySelector(s);
  const layer = $('.cr-view');
  const backdrop = $('.cr-backdrop');
  const hotspots = $('.cr-hotspots');
  const puzzleLayer = $('.cr-puzzle');
  const where = $('.cr-where');
  const navs = { left: $('.cr-left'), right: $('.cr-right'), up: $('.cr-up'), down: $('.cr-down') };
  const navBack = $('.cr-back');
  const rollBox = $('.cr-roll');
  scene.classList.toggle('cr-debug', debug);

  let puzzle = null; // { viewId, ui }
  let shownView = null;
  let angle = 0; // displayed rotation, unwrapped so a roll always turns the short way

  function say(lines) {
    if (lines.length) message.textContent = lines.join(' ');
  }

  /** Run a world action, then show its messages, redraw and save. */
  function act(fn) {
    const before = world.view().id;
    const lines = fn();
    if (world.view().id !== before && !lines.length) message.textContent = '';
    say(lines);
    render();
    onChange();
  }

  function drawBackdrop(v) {
    backdrop.replaceChildren();
    if (v.image) {
      const img = document.createElement('img');
      img.src = v.image;
      img.alt = v.placeholder ?? v.title;
      backdrop.appendChild(img);
    } else {
      if (v.kind === 'face') backdrop.insertAdjacentHTML('beforeend', perspective(v.face));
      const ph = document.createElement('div');
      ph.className = v.kind === 'face' ? 'cr-placeholder cr-ph-face' : 'cr-placeholder';
      ph.innerHTML = `<p class="cr-ph-kind"></p><p class="cr-ph-title"></p><p class="cr-ph-desc"></p>`;
      ph.querySelector('.cr-ph-kind').textContent = v.kind === 'face' ? `Facing ${FACE_NAMES[v.face]}` : 'Close-up';
      ph.querySelector('.cr-ph-title').textContent = v.title;
      ph.querySelector('.cr-ph-desc').textContent = v.placeholder ?? '';
      backdrop.appendChild(ph);
    }
    if (v.screen) {
      const pre = document.createElement('pre');
      pre.className = 'cr-screen';
      place(pre, v.screen.rect);
      pre.textContent = v.screen.lines.join('\n');
      backdrop.appendChild(pre);
    }
    if (debug) {
      const tag = document.createElement('p');
      tag.className = 'cr-debug-tag';
      tag.textContent = v.id;
      backdrop.appendChild(tag);
    }
  }

  function drawHotspots(v) {
    hotspots.replaceChildren();
    for (const h of v.hotspots) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cr-hotspot';
      b.setAttribute('aria-label', h.label);
      if (!v.image || debug) b.dataset.label = h.label; // outlined and labelled until there is art
      place(b, h.rect);
      b.addEventListener('click', () => act(() => world.click(h.id)));
      hotspots.appendChild(b);
    }
  }

  function syncPuzzle(v) {
    if (puzzle && (puzzle.viewId !== v.id || !v.puzzle)) {
      puzzle.ui.unmount();
      puzzle = null;
    }
    if (!puzzle && v.puzzle) {
      const submit = (answer) => {
        const { ok, said } = world.submit(answer);
        if (ok) act(() => said);
        return ok;
      };
      puzzle = { viewId: v.id, ui: PUZZLE_UI[v.puzzle.type].mount(puzzleLayer, v.puzzle, { submit }) };
    }
  }

  function drawInventory() {
    inventory.replaceChildren();
    const items = world.inventory;
    const slots = Math.max(6, items.length);
    for (let i = 0; i < slots; i++) {
      const id = items[i];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cr-slot';
      if (id) {
        b.textContent = content.items[id].name;
        b.setAttribute('aria-pressed', String(world.selected === id));
        b.addEventListener('click', () => act(() => world.select(id)));
      } else {
        b.disabled = true;
        b.setAttribute('aria-label', 'Empty slot');
      }
      inventory.appendChild(b);
    }
    scene.classList.toggle('cr-holding', world.selected !== null);
  }

  function setAngle(target, animate) {
    const delta = ((((target - angle) % 360) + 540) % 360) - 180;
    angle = animate ? angle + delta : target;
    layer.classList.toggle('cr-instant', !animate);
    layer.style.transform = `rotate(${angle}deg)`;
  }

  function draw(sameView) {
    const v = world.view();
    if (!sameView) {
      drawBackdrop(v);
      drawHotspots(v);
    } else drawHotspots(v); // flags may have changed what is visible
    setAngle(v.rotation, sameView);
    syncPuzzle(v);
    const face = v.kind === 'face';
    for (const n of Object.values(navs)) n.hidden = !face;
    rollBox.hidden = !face;
    navBack.hidden = face;
    where.textContent = face
      ? `${v.roomName} · facing ${FACE_NAMES[v.face]} · head toward ${FACE_NAMES[v.up]}`
      : `${v.roomName} · close-up`;
    drawInventory();
  }

  function render() {
    const id = world.view().id;
    const same = id === shownView;
    if (shownView === null || same || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shownView = id;
      draw(same);
      return;
    }
    shownView = id;
    scene.classList.add('cr-fading');
    setTimeout(() => {
      draw(false);
      scene.classList.remove('cr-fading');
    }, FADE_MS);
  }

  for (const [dir, el] of Object.entries(navs)) el.addEventListener('click', () => act(() => world.turn(dir)));
  navBack.addEventListener('click', () => act(() => world.back()));
  rollBox.addEventListener('click', (e) => {
    const b = e.target.closest('[data-roll]');
    if (b) act(() => world.roll(b.dataset.roll));
  });

  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (puzzle?.ui.onKey?.(e)) {
      e.preventDefault();
      return;
    }
    const turns = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
    let fn = null;
    if (turns[e.key]) fn = () => world.turn(turns[e.key]);
    else if (e.key === 'r' || e.key === 'R') fn = () => world.roll(e.shiftKey ? 'ccw' : 'cw');
    else if (e.key === 'Escape' || e.key === 'Backspace') fn = () => world.back();
    if (fn) {
      e.preventDefault();
      act(fn);
    }
  });

  render();
  return { render, say };
}

/**
 * SVG of the room seen from inside, looking at `face`, drawn in the face's
 * canonical frame (so it rotates with the view). The four surrounding
 * surfaces are labelled with the faces they are.
 */
function perspective(face) {
  const o = { front: face, up: CANONICAL_UP[face] };
  const right = rightOf(o);
  const names = { top: o.up, bottom: opposite(o.up), left: opposite(right), right };
  const a = FAR, b = 100 - FAR;
  const lerp = (t, p, q) => p + (q - p) * t;
  const ring = (t) => {
    const lo = lerp(t, 0, a), hi = lerp(t, 100, b);
    return `<rect x="${lo}" y="${lo}" width="${hi - lo}" height="${hi - lo}"/>`;
  };
  const rails = [25, 50, 75]
    .map((p) => {
      const q = lerp(p / 100, a, b);
      return `<line x1="${p}" y1="0" x2="${q}" y2="${a}"/><line x1="${p}" y1="100" x2="${q}" y2="${b}"/><line x1="0" y1="${p}" x2="${a}" y2="${q}"/><line x1="100" y1="${p}" x2="${b}" y2="${q}"/>`;
    })
    .join('');
  const label = (x, y, rot, f) =>
    `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" text-anchor="middle" dominant-baseline="middle">${FACE_NAMES[f]}</text>`;
  return `<svg class="cr-persp" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <polygon class="s-top" points="0,0 100,0 ${b},${a} ${a},${a}"/>
    <polygon class="s-bottom" points="0,100 100,100 ${b},${b} ${a},${b}"/>
    <polygon class="s-left" points="0,0 ${a},${a} ${a},${b} 0,100"/>
    <polygon class="s-right" points="100,0 ${b},${a} ${b},${b} 100,100"/>
    <polygon class="s-light" points="38,0 62,0 ${lerp(0.62, a, b)},${a} ${lerp(0.38, a, b)},${a}"/>
    <rect class="s-far" x="${a}" y="${a}" width="${b - a}" height="${b - a}"/>
    <g class="s-lines">${RINGS.map(ring).join('')}${rails}</g>
    <g class="s-labels">${label(30, a / 2, 0, names.top)}${label(70, 100 - a / 2, 0, names.bottom)}${label(a / 2, 70, -90, names.left)}${label(100 - a / 2, 30, 90, names.right)}</g>
  </svg>`;
}

function button(cls, label, icon, attrs = '') {
  return `<button type="button" class="${cls}" aria-label="${label}" title="${label}" ${attrs}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[icon]}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
}

function place(el, [x, y, w, h]) {
  Object.assign(el.style, { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` });
}
