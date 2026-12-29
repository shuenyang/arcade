// Puzzle answer checks: pure, no DOM, so the world and the tests can use them.
// Each puzzle type exports check(params, answer) -> boolean, where `params` is
// the puzzle block from content/rooms.js. The matching interface lives in
// puzzles/ui.js. Control-system puzzles will add a plant.js (the pure model)
// next to their check.

import * as keypad from './keypad/logic.js';

export const PUZZLES = {
  keypad,
};
