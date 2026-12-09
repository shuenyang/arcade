// One-button input: Space / Enter on the keyboard, or a pointer press
// (mouse, touch, pen) on the canvas.
//
// - consumePress(): edge. True if at least one press happened since the last
//   call (the MATLAB harness delivered one `pressed` boolean per frame, so
//   several taps inside one tick collapse into one, as in the original).
// - consumeRelease(): edge. True if the button was released since last call.
// - isDown: level. True while any key or pointer is held.
// Key auto-repeat is ignored; Space's default (page scroll) is prevented.

const KEYS = new Set(['Space', 'Enter', 'NumpadEnter']);

export function createInput(canvas) {
  const keysDown = new Set();
  const pointersDown = new Set();
  let pressed = false;
  let released = false;

  const isDown = () => keysDown.size > 0 || pointersDown.size > 0;

  function press() {
    pressed = true;
  }
  function release() {
    if (!isDown()) released = true;
  }

  function onKeyDown(e) {
    if (!KEYS.has(e.code)) return;
    e.preventDefault();
    if (e.repeat || keysDown.has(e.code)) return;
    keysDown.add(e.code);
    press();
  }
  function onKeyUp(e) {
    if (!KEYS.has(e.code)) return;
    e.preventDefault();
    keysDown.delete(e.code);
    release();
  }
  function onPointerDown(e) {
    if (e.button !== undefined && e.button > 0) return; // primary button only
    e.preventDefault();
    pointersDown.add(e.pointerId);
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* not all pointers can be captured */
    }
    press();
  }
  function onPointerUp(e) {
    if (!pointersDown.delete(e.pointerId)) return;
    release();
  }
  function onBlur() {
    // Losing focus while holding would otherwise leave the button stuck down.
    if (!isDown()) return;
    keysDown.clear();
    pointersDown.clear();
    released = true;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    get isDown() {
      return isDown();
    },
    consumePress() {
      const p = pressed;
      pressed = false;
      return p;
    },
    consumeRelease() {
      const r = released;
      released = false;
      return r;
    },
  };
}
