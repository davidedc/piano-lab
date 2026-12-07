/* Small numeric helpers shared by the engine and the demo pieces. */

export const TAU = Math.PI * 2;
export const K20 = Math.LN10 / 20;
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const dB = d => Math.exp(d * K20);

/* integer hash → [0, 1). Every "random" detail of the instrument is a pure function of (key, partial, purpose),
   so a model always sounds the same and nothing has to be stored. */
export function hash(a, b, c) {
  let x = Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA77) ^ Math.imul((c | 0) + 0x165667B1, 0xC2B2AE3D);
  x ^= x >>> 15; x = Math.imul(x, 0x2C1B3C6D); x ^= x >>> 12; x = Math.imul(x, 0x297A2D39); x ^= x >>> 15;
  return (x >>> 0) / 4294967296;
}

/* seeded PRNG (mulberry32) */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
