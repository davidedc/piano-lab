/* String tuning, shared by the note synthesis and the sympathetic-resonance generator.
   f0: equal temperament plus Railsback stretch. B: inharmonicity coefficient fitted to a concert grand
   (high for the short treble strings, a minimum around the bass break, rising again for the lowest wound strings). */
export function tuning(m, P) {
  const st = (m > 63 ? 2.4e-4 : 2.2e-4) * Math.pow(m - 63, 3);
  const f0 = 440 * Math.pow(2, (m - 69) / 12 + (P.tune + P.stretch * st) / 1200);
  const B = Math.min(.02, P.inharm * (2.2e-5 * Math.exp(-.11 * (m - 36)) + 1e-4 * Math.exp(.091 * (m - 46))));
  return { f0, B };
}
