// Fixed-timestep game loop: an accumulator over requestAnimationFrame.
//
// update(dt) is called with a constant dt (the MATLAB harness ran at 30 fps,
// so games pass dt = 1/30). render() is called once per animation frame.
// Elapsed wall time per frame is clamped to maxFrame so a stall (debugger,
// slow device) never dumps a huge burst of ticks. When the tab is hidden the
// loop stops; on return the clock restarts, so physics does not jump.

export function startLoop({ dt, update, render, maxFrame = 0.25 }) {
  let acc = 0;
  let last = null;
  let rafId = 0;
  let running = false;

  function frame(nowMs) {
    if (!running) return;
    const now = nowMs / 1000;
    if (last !== null) {
      acc += Math.min(now - last, maxFrame);
      while (acc >= dt) {
        update(dt);
        acc -= dt;
      }
    }
    last = now;
    render();
    rafId = requestAnimationFrame(frame);
  }

  function resume() {
    if (running) return;
    running = true;
    last = null; // restart the clock: no catch-up for time spent hidden
    acc = 0;
    rafId = requestAnimationFrame(frame);
  }

  function pause() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  function onVisibility() {
    if (document.hidden) pause();
    else resume();
  }

  document.addEventListener('visibilitychange', onVisibility);
  if (!document.hidden) resume();

  return {
    pause,
    resume,
    stop() {
      pause();
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
