// Keypad interface: a digit display and a 3 x 4 button grid. Digits, Enter
// and Backspace work from the keyboard too.

import { length } from './logic.js';

export function mount(container, params, { submit }) {
  const n = length(params);
  let entry = '';

  const panel = document.createElement('div');
  panel.className = 'cr-keypad';
  panel.innerHTML = `
    <output class="cr-keypad-display" aria-live="polite"></output>
    <div class="cr-keypad-grid">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button type="button" data-key="${d}">${d}</button>`).join('')}
      <button type="button" data-key="clear" aria-label="Clear">C</button>
      <button type="button" data-key="0">0</button>
      <button type="button" data-key="enter" aria-label="Enter">OK</button>
    </div>`;
  const display = panel.querySelector('.cr-keypad-display');
  container.appendChild(panel);

  function show(text = null) {
    display.textContent = text ?? entry.padEnd(n, '_').split('').join(' ');
  }

  function press(key) {
    if (key === 'clear') entry = '';
    else if (key === 'enter') {
      if (entry.length < n) return;
      if (submit(entry)) return; // solved: the scene moves on
      entry = '';
      show('DENIED');
      panel.classList.remove('cr-shake');
      void panel.offsetWidth; // restart the animation
      panel.classList.add('cr-shake');
      return;
    } else if (entry.length < n) entry += key;
    show();
  }

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-key]');
    if (b) press(b.dataset.key);
  });

  show();
  panel.querySelector('button').focus({ preventScroll: true });

  return {
    unmount: () => panel.remove(),
    onKey(e) {
      if (/^[0-9]$/.test(e.key)) press(e.key);
      else if (e.key === 'Enter') press('enter');
      else if (e.key === 'Backspace') {
        entry = entry.slice(0, -1);
        show();
      } else return false;
      return true;
    },
  };
}
