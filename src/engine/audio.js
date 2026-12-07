/* Web Audio plumbing. */

export const toBuffer = (chans, sr) => {
  const b = new AudioBuffer({ length: chans[0].length, numberOfChannels: chans.length, sampleRate: sr });
  chans.forEach((c, i) => b.copyToChannel(c, i));
  return b;
};

/* a gentle limiter in front of the speakers, used live and offline alike */
export function outputStage(ctx, dest) {
  const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = .002; lim.release.value = .15;
  const inp = ctx.createGain(), post = ctx.createGain(); post.gain.value = .72;                /* cancels the compressor's built-in make-up gain */
  inp.connect(lim).connect(post).connect(dest || ctx.destination);
  return { input: inp, limiter: lim, post };
}
