import { type Spelled, parseNote, transpose } from './pitch';
import { type ScaleType, scaleNotes } from './scale';

/** A key signature: how many sharps (accidental 1) or flats (-1). C major and A minor have none. */
export interface KeySignature {
  accidental: -1 | 0 | 1;
  count: number;
}

/** Letters (0 = C ... 6 = B) in the order sharps and flats are written. */
export const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6] as const;   // F C G D A E B
export const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3] as const;    // B E A D G C F

/** Scales written with their relative major's signature (raised notes of harmonic minor and blues become accidentals). */
const MINORISH: ScaleType[] = ['minor', 'harmonicMinor', 'minorPentatonic', 'blues'];

/** The key signature a drill in this scale is written in. */
export function keySignature(tonic: string | Spelled, scale: ScaleType = 'major'): KeySignature {
  const root = typeof tonic === 'string' ? parseNote(tonic) : tonic;
  const major = MINORISH.includes(scale) ? transpose(root, 2, 3) : root;
  const altered = scaleNotes(major, 'major').map((n) => n.accidental).filter((a) => a !== 0);
  if (!altered.length) return { accidental: 0, count: 0 };
  return { accidental: altered[0] > 0 ? 1 : -1, count: altered.length };
}

/** The letters a signature alters, in writing order. */
export const signatureLetters = (sig: KeySignature): number[] =>
  (sig.accidental > 0 ? SHARP_ORDER : FLAT_ORDER).slice(0, sig.accidental ? sig.count : 0);

/**
 * The accidental to write in front of a note under a signature, or null when the signature already says it.
 * 0 means a natural sign. No bar lines: every step is judged on its own.
 */
export function writtenAccidental(note: Spelled, sig: KeySignature): number | null {
  const implied = signatureLetters(sig).includes(note.letter) ? sig.accidental : 0;
  return note.accidental === implied ? null : note.accidental;
}
