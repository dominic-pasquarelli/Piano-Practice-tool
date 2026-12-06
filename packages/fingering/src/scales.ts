import type { Finger, Hand } from './types';

/**
 * Standard one-octave major scale fingerings, ascending, tonic to tonic (8 notes),
 * indexed by the tonic's pitch class. Checked against published charts: see docs/06-research.md.
 */
const MAJOR: Record<number, Record<Hand, string>> = {
  0: { R: '12312345', L: '54321321' },  // C
  7: { R: '12312345', L: '54321321' },  // G
  2: { R: '12312345', L: '54321321' },  // D
  9: { R: '12312345', L: '54321321' },  // A
  4: { R: '12312345', L: '54321321' },  // E
  11: { R: '12312345', L: '43214321' }, // B
  6: { R: '23412312', L: '43213214' },  // F♯ / G♭
  1: { R: '23123412', L: '32143213' },  // D♭
  8: { R: '34123123', L: '32143213' },  // A♭
  3: { R: '31234123', L: '32143213' },  // E♭
  10: { R: '41231234', L: '32143213' }, // B♭
  5: { R: '12341234', L: '54321321' },  // F
};

/**
 * Standard one-octave harmonic minor fingerings, ascending, tonic to tonic, by the tonic's pitch class.
 * Checked against published charts: see docs/06-research.md.
 */
const HARMONIC_MINOR: Record<number, Record<Hand, string>> = {
  9: { R: '12312345', L: '54321321' },  // A
  4: { R: '12312345', L: '54321321' },  // E
  11: { R: '12312345', L: '43214321' }, // B
  6: { R: '34123123', L: '43213214' },  // F♯
  1: { R: '34123123', L: '32143213' },  // C♯
  8: { R: '34123123', L: '32143213' },  // G♯ (left hand as C♯: the thumb takes F𝄪)
  3: { R: '31234123', L: '21432132' },  // E♭ / D♯
  10: { R: '41231234', L: '21321432' }, // B♭ (right hand as B♭ major)
  5: { R: '12341234', L: '54321321' },  // F
  0: { R: '12312345', L: '54321321' },  // C
  7: { R: '12312345', L: '54321321' },  // G
  2: { R: '12312345', L: '54321321' },  // D
};

export type ScaleFingeringKind = 'major' | 'harmonicMinor';
const TABLES: Record<ScaleFingeringKind, Record<number, Record<Hand, string>>> = { major: MAJOR, harmonicMinor: HARMONIC_MINOR };

const digits = (s: string): Finger[] => [...s].map((d) => Number(d) as Finger);

/** Ascending fingering for a one-octave scale (8 notes), or null if there is no table entry. */
export function scaleFingering(kind: ScaleFingeringKind, tonicPc: number, hand: Hand): Finger[] | null {
  const row = TABLES[kind][((tonicPc % 12) + 12) % 12];
  return row ? digits(row[hand]) : null;
}

/** Ascending fingering for a one-octave major scale (8 notes), or null if no table entry exists. */
export function majorScaleFingering(tonicPc: number, hand: Hand): Finger[] | null {
  return scaleFingering('major', tonicPc, hand);
}

/**
 * Whether a hand can go from finger `a` to finger `b` on the next note up the scale without a stretch or
 * a tangle: the next finger along, or the thumb passing under (right hand) or a finger crossing over the
 * thumb (left hand).
 */
export function ascendingStepOk(a: Finger, b: Finger, hand: Hand): boolean {
  return hand === 'R' ? b === a + 1 || (b === 1 && a >= 2 && a <= 4) : b === a - 1 || (a === 1 && b >= 2 && b <= 4);
}

/**
 * Two-octave fingering (15 notes) from a one-octave one. The middle tonic takes the finger that carries
 * the pattern on. The left hand continues from its top note. The right hand normally repeats its first
 * finger there; when that finger only works as a starting finger (B♭ minor from finger 2: A 3, B♭ 2),
 * it takes the top note's finger instead.
 */
export function twoOctaveFingering(one: Finger[], hand: Hand): Finger[] {
  if (hand === 'L') return [...one, ...one.slice(1)];
  const before = one[6], after = one[1];
  const fits = (m: Finger): boolean => ascendingStepOk(before, m, 'R') && ascendingStepOk(m, after, 'R');
  const middle = fits(one[0]) ? one[0] : fits(one[7]) ? one[7] : one[0];
  return [...one.slice(0, 7), middle, ...one.slice(1)];
}

/** Five-finger pattern: one finger per note, ascending. */
export function fiveFingerFingering(hand: Hand): Finger[] {
  return hand === 'R' ? [1, 2, 3, 4, 5] : [5, 4, 3, 2, 1];
}
