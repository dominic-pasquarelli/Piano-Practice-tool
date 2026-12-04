import type { Finger, Hand } from './types';

const TRIAD: Record<Hand, Finger[][]> = {
  R: [[1, 3, 5], [1, 2, 5], [1, 3, 5]],
  L: [[5, 3, 1], [5, 3, 1], [5, 2, 1]],
};
const FOUR: Record<Hand, Finger[]> = { R: [1, 2, 3, 5], L: [5, 3, 2, 1] };

/**
 * Default fingering for a close-position chord, lowest note first.
 * These are defaults; the best choice depends on what comes before and after.
 */
export function chordFingering(hand: Hand, inversion: number, size = 3): Finger[] {
  if (size === 3) return TRIAD[hand][inversion % 3];
  if (size === 4) return FOUR[hand];
  if (size === 2) return hand === 'R' ? [1, 5] : [5, 1];
  if (size === 1) return hand === 'R' ? [1] : [5];
  throw new Error(`No default fingering for a ${size}-note chord`);
}
