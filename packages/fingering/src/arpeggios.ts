import type { Finger, Hand } from './types';

export type ArpeggioQuality = 'major' | 'minor';

/**
 * Root-position arpeggio fingerings, one octave ascending, root to root (root, third, fifth, root), by the root's pitch
 * class. Checked against published charts and an exam board's book: see docs/06-research.md, section 4. Where the
 * sources differ (the left hand in C, G and F major; the first finger on a black-key root; B♭), the fingering most
 * sources print is used.
 */
const WHITE = { R: '1235', L: '5421' }, WHITE3 = { R: '1235', L: '5321' };
const BLACK = { R: '2124', L: '2142' };
const MAJOR: Record<number, Record<Hand, string>> = {
  0: WHITE, 7: WHITE, 5: WHITE,                    // C, G, F: left hand 5 4 2 1 (5 3 2 1 also printed)
  2: WHITE3, 9: WHITE3, 4: WHITE3, 11: WHITE3,     // D, A, E, B
  6: WHITE3,                                       // F♯: all black keys, so the white-key fingering
  1: BLACK, 8: BLACK, 3: BLACK,                    // D♭, A♭, E♭: the thumb on the white third
  10: { R: '2124', L: '3213' },                    // B♭
};
const MINOR: Record<number, Record<Hand, string>> = {
  9: WHITE, 4: WHITE, 2: WHITE, 11: WHITE, 7: WHITE, 0: WHITE, 5: WHITE,  // A, E, D, B, G, C, F
  3: WHITE,                                        // E♭: all black keys, so the white-key fingering
  6: BLACK, 1: BLACK, 8: BLACK,                    // F♯, C♯, G♯: the thumb on the white fifth or third
  10: { R: '2312', L: '3213' },                    // B♭: both thumbs on F
};

const digits = (s: string): Finger[] => [...s].map((d) => Number(d) as Finger);

/**
 * Ascending fingering for a root-position arpeggio, root to root: 4 notes for one octave, 7 for two. Coming down, the
 * same fingers in reverse. Over two octaves the pattern repeats every three notes and 5 is kept for the top: the
 * middle root takes the thumb when the top note takes 5 (C major: 1 2 3 1 2 3 5), else the top note's finger
 * (D♭ major: 2 1 2 4 1 2 4). The left hand carries on from its top finger (5 4 2 1 4 2 1).
 */
export function arpeggioFingering(quality: ArpeggioQuality, rootPc: number, hand: Hand, octaves: 1 | 2 = 1): Finger[] {
  const one = digits((quality === 'major' ? MAJOR : MINOR)[((rootPc % 12) + 12) % 12][hand]);
  if (octaves === 1) return one;
  if (hand === 'L') return [...one, ...one.slice(1)];
  const top = one[3];
  return [...one.slice(0, 3), top === 5 ? one[0] : top, ...one.slice(1)];
}
