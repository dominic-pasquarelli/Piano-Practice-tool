/**
 * Random numbers for material that is new each time (listening questions, sight-reading tunes, tests). Everything
 * takes a generator, so the same seed always gives the same material and a test left half way can be rebuilt.
 */

/** A small seeded random number generator (mulberry32): the same seed gives the same numbers. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The items in a random order (Fisher–Yates). */
export function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** One item at random. */
export const pick = <T>(items: T[], rand: () => number): T => items[Math.min(items.length - 1, Math.floor(rand() * items.length))];

/** A seed for new material: different every time it is called. */
export const freshSeed = (): number => Math.floor(Math.random() * 2 ** 31);
