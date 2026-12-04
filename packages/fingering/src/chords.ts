import type { Finger, Hand } from './types';

const TRIAD: Record<Hand, Finger[][]> = {
  R: [[1, 3, 5], [1, 2, 5], [1, 3, 5]],
  L: [[5, 3, 1], [5, 3, 1], [5, 2, 1]],
};
const FOUR: Record<Hand, Finger[]> = { R: [1, 2, 3, 5], L: [5, 3, 2, 1] };
/** Four-note chords with a second at the outer edge: the two notes a second apart take neighbouring fingers. */
const FOUR_EDGE: Record<Hand, Finger[]> = { R: [1, 2, 4, 5], L: [5, 4, 2, 1] };

/**
 * Default fingering for a close-position chord, lowest note first.
 * These are defaults; the best choice depends on what comes before and after.
 * For four-note chords pass the notes: a second at the top (right hand) or bottom (left hand)
 * moves the fingering so those two notes take neighbouring fingers (e.g. E G B C → 1 2 4 5).
 */
export function chordFingering(hand: Hand, inversion: number, size = 3, midis?: number[]): Finger[] {
  if (size === 3) return TRIAD[hand][inversion % 3];
  if (size === 4) {
    const edge = midis && midis.length === 4 && (hand === 'R' ? midis[3] - midis[2] : midis[1] - midis[0]) <= 2;
    return edge ? FOUR_EDGE[hand] : FOUR[hand];
  }
  if (size === 2) return hand === 'R' ? [1, 5] : [5, 1];
  if (size === 1) return hand === 'R' ? [1] : [5];
  throw new Error(`No default fingering for a ${size}-note chord`);
}
