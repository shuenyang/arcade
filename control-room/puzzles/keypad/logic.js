// Keypad: the answer is a digit string that must equal params.code.

export function check(params, answer) {
  return typeof answer === 'string' && answer === String(params.code);
}

export function length(params) {
  return String(params.code).length;
}
