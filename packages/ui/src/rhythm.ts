/**
 * Writing note and rest lengths on the staff: which notehead, stem, dot and flag a length takes, and which rest.
 * Pure, so it can be tested and reused; `staffLayout` places them and `Staff` draws them.
 */

/** Where each note starts, in beats from the first. */
export function beatStarts(durs: number[]): number[] {
  const out: number[] = [];
  let at = 0;
  for (const d of durs) { out.push(at); at += d; }
  return out;
}

/** How a note of a length is written: open or filled head, stem, dot, flag. */
export interface NoteValue {
  open: boolean;
  stem: boolean;
  dotted: boolean;
  flag: boolean;
}

/** Whole (4), dotted half (3), half (2), dotted quarter (1.5), quarter (1), eighth (0.5). */
export function noteValue(dur: number): NoteValue {
  return { open: dur >= 2, stem: dur < 4, dotted: dur === 3 || dur === 1.5, flag: dur < 1 };
}

/** A rest, as written: half (2), quarter (1) or eighth (0.5); dotted when 1.5 or 3. */
export interface RestValue {
  kind: 'whole' | 'half' | 'quarter' | 'eighth';
  dotted: boolean;
}

export function restValue(beats: number): RestValue {
  const kind = beats >= 4 ? 'whole' : beats >= 2 ? 'half' : beats >= 1 ? 'quarter' : 'eighth';
  return { kind, dotted: beats === 3 || beats === 1.5 };
}
