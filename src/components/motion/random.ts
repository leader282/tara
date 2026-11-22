/** A small seeded random generator, so the same seed always produces the same burst. */
export function createRandom(seed: number): () => number {
  let state = Math.floor(seed) >>> 0 || 1;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
