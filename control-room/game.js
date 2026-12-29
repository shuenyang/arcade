// Control Room: entry point. Loads the content, restores saved progress and
// starts the scene renderer.
//
// URL options (for development):
//   ?debug          outline every hotspot and show view ids, even over art
//   ?room=<id>      jump to a room (e.g. ?room=bridge)
//   ?zoom=<id>      jump to a close-up (e.g. ?zoom=keypad)

import { CONTENT } from './content/index.js';
import { createWorld, validateContent } from './engine/world.js';
import { loadSave, writeSave, clearSave } from './engine/save.js';
import { createRenderer } from './engine/render.js';

const params = new URLSearchParams(location.search);

const problems = validateContent(CONTENT);
if (problems.length) console.error('Control Room content problems:\n' + problems.join('\n'));

const world = createWorld(CONTENT, loadSave());
world.jump({ room: params.get('room'), zoom: params.get('zoom') });

createRenderer(
  {
    scene: document.getElementById('scene'),
    message: document.getElementById('message'),
    inventory: document.getElementById('inventory'),
  },
  { world, content: CONTENT, debug: params.has('debug'), onChange: () => writeSave(world.serialize()) },
);

// Restart asks once more before wiping progress.
const restart = document.getElementById('restart');
let armed = 0;
restart.addEventListener('click', () => {
  if (armed) {
    clearSave();
    location.replace(location.pathname);
    return;
  }
  restart.textContent = 'Click again to restart';
  armed = setTimeout(() => {
    armed = 0;
    restart.textContent = 'Restart';
  }, 3000);
});

// ---- game window: help overlay and full screen ----------------------------------------
const win = document.getElementById('window');
const help = document.getElementById('help');
const helpBtn = document.getElementById('help-btn');
const fsBtn = document.getElementById('fullscreen');

function setHelp(open) {
  help.hidden = !open;
  helpBtn.setAttribute('aria-expanded', String(open));
  if (open) document.getElementById('help-close').focus();
}
helpBtn.addEventListener('click', () => setHelp(help.hidden));
document.getElementById('help-close').addEventListener('click', () => setHelp(false));
help.addEventListener('click', (e) => {
  if (e.target === help) setHelp(false);
});

// First visit: show the help once.
try {
  if (!localStorage.getItem('cr-help-seen')) {
    setHelp(true);
    localStorage.setItem('cr-help-seen', '1');
  }
} catch {
  /* storage blocked: just don't auto-open */
}

const fsElement = () => document.fullscreenElement ?? document.webkitFullscreenElement ?? null;
const isFull = () => fsElement() === win || win.classList.contains('cr-max');
function syncFull() {
  fsBtn.setAttribute('aria-pressed', String(isFull()));
  fsBtn.title = isFull() ? 'Leave full screen (F)' : 'Full screen (F)';
}
function toggleFull() {
  if (fsElement()) {
    (document.exitFullscreen ?? document.webkitExitFullscreen).call(document);
  } else if (win.classList.contains('cr-max')) {
    win.classList.remove('cr-max');
    syncFull();
  } else {
    const request = win.requestFullscreen ?? win.webkitRequestFullscreen;
    const fallback = () => {
      win.classList.add('cr-max');
      syncFull();
    };
    // No element full screen (iPhone Safari): fill the browser window instead.
    if (!request) fallback();
    else Promise.resolve(request.call(win)).catch(fallback);
  }
}
fsBtn.addEventListener('click', toggleFull);
document.addEventListener('fullscreenchange', syncFull);
document.addEventListener('webkitfullscreenchange', syncFull);

// Window keys run before the scene's: H and F anywhere; while help is open it takes the keys.
window.addEventListener(
  'keydown',
  (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === 'h' || k === '?') setHelp(help.hidden);
    else if (k === 'f') toggleFull();
    else if (!help.hidden && k === 'escape') setHelp(false);
    else if (help.hidden) return; // let the scene handle it
    else if (k === 'tab' || k === 'enter' || k === ' ') return; // keep the help card usable
    e.preventDefault();
    e.stopImmediatePropagation();
  },
  { capture: true },
);
