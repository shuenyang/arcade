// Puzzle interfaces (browser only). Each type exports
//   mount(container, params, { submit }) -> { unmount, onKey? }
// where submit(answer) returns true when the answer was right. onKey(e)
// returns true when the puzzle handled the key, so the scene skips it.

import * as keypad from './keypad/ui.js';

export const PUZZLE_UI = {
  keypad,
};
