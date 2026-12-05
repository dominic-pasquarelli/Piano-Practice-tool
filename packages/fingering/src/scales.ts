import type { Finger, Hand } from './types';

/**
 * Standard one-octave major scale fingerings, ascending, tonic to tonic (8 notes),
 * indexed by the tonic's pitch class. Seed data: to be reviewed by a teacher.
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
 * Seed data: to be reviewed by a teacher.
 */
const HARMONIC_MINOR: Record<number, Record<Hand, string>> = {
  9: { R: '12312345', L: '54321321' },  // A
  4: { R: '12312345', L: '54321321' },  // E
  11: { R: '12312345', L: '43214321' }, // B
  6: { R: '34123123', L: '43213214' },  // F♯
  1: { R: '34123123', L: '32143213' },  // C♯
  8: { R: '34123123', L: '32132143' },  // G♯
  3: { R: '31234123', L: '21432132' },  // E♭ / D♯
  10: { R: '21231234', L: '21321432' }, // B♭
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
 * Two-octave fingering (15 notes) from a one-octave one. The middle tonic takes the finger that carries
 * the pattern on: the right hand repeats its first octave without the top note, the left hand continues
 * from its top note. Gives the standard fingerings for every key in the tables.
 */
export function twoOctaveFingering(one: Finger[], hand: Hand): Finger[] {
  return hand === 'R' ? [...one.slice(0, 7), ...one] : [...one, ...one.slice(1)];
}

/** Five-finger pattern: one finger per note, ascending. */
export function fiveFingerFingering(hand: Hand): Finger[] {
  return hand === 'R' ? [1, 2, 3, 4, 5] : [5, 4, 3, 2, 1];
}
