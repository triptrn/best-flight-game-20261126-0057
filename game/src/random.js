// A small seeded generator (mulberry32) so the terrain, the clouds and
// the screenshot scenes are the same on every run with the same seed.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A deterministic 1D value-noise field: smooth hills from a seed.
export function makeNoise(seed) {
  const rand = createRandom(seed);
  const knots = [];
  for (let i = 0; i < 64; i += 1) knots.push(rand() * 2 - 1);
  function smooth(t) {
    return t * t * (3 - 2 * t);
  }
  return function noise(x) {
    const xi = Math.floor(x);
    const xf = x - xi;
    const a = knots[((xi % 64) + 64) % 64];
    const b = knots[(((xi + 1) % 64) + 64) % 64];
    return a + (b - a) * smooth(xf);
  };
}
