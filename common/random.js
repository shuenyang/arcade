// Seeded random number generators.
//
// - mulberry32: small, fast PRNG for gameplay randomness (initial conditions,
//   noise). Deterministic for a given seed, so tests can replay it.
// - MatlabTwister: MT19937 with MATLAB's `rand` double construction, so
//   `rng(seed); rand(...)` sequences from the original entries (used for the
//   fixed scenery) are reproduced bit-for-bit.

/** mulberry32 PRNG. Returns a function producing doubles in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh 32-bit seed from the clock and Math.random (for new rounds). */
export function freshSeed() {
  return ((Date.now() * 2654435761) ^ (Math.random() * 4294967296)) >>> 0;
}

/** Standard normal sample via Box-Muller from a [0,1) generator. */
export function gaussian(rand) {
  let u = 0;
  while (u === 0) u = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand());
}

/**
 * MT19937 matching MATLAB's 'twister' generator.
 * rng(s) == init_genrand(s) (MATLAB maps seed 0 to 5489); rand() uses the
 * 53-bit construction (a*2^26 + b) / 2^53 with a = y1>>>5, b = y2>>>6.
 */
export class MatlabTwister {
  constructor(seed) {
    this.mt = new Uint32Array(624);
    this.i = 624;
    const s = seed === 0 ? 5489 : seed;
    this.mt[0] = s >>> 0;
    for (let i = 1; i < 624; i++) {
      const p = this.mt[i - 1] ^ (this.mt[i - 1] >>> 30);
      this.mt[i] = (Math.imul(1812433253, p) + i) >>> 0;
    }
  }

  nextUint32() {
    const mt = this.mt;
    if (this.i >= 624) {
      for (let k = 0; k < 624; k++) {
        const y = (mt[k] & 0x80000000) | (mt[(k + 1) % 624] & 0x7fffffff);
        mt[k] = mt[(k + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      this.i = 0;
    }
    let y = mt[this.i++];
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    y ^= y >>> 18;
    return y >>> 0;
  }

  /** One MATLAB `rand` double in (0, 1). */
  rand() {
    const a = this.nextUint32() >>> 5;
    const b = this.nextUint32() >>> 6;
    return (a * 67108864 + b) / 9007199254740992;
  }

  /** MATLAB rand(rows, cols), returned column-major (linear index order). */
  randMatrix(rows, cols) {
    const out = new Float64Array(rows * cols);
    for (let i = 0; i < out.length; i++) out[i] = this.rand();
    return out;
  }

  /** MATLAB randi(imax) -> integer in 1..imax. */
  randi(imax) {
    return Math.floor(this.rand() * imax) + 1;
  }

  /** MATLAB randi([lo hi]) -> integer in lo..hi. */
  randiRange(lo, hi) {
    return lo + Math.floor(this.rand() * (hi - lo + 1));
  }
}
