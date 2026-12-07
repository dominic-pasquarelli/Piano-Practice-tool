import { shownLength } from '@ppt/exercise-engine';

/**
 * Writing note and rest lengths on the staff: which notehead, stem, dot and flags a length takes, and which rest.
 * Pure, so it can be tested and reused; `staffLayout` places them and `Staff` draws them.
 */

const EPS = 1e-6;
const near = (a: number, b: number): boolean => Math.abs(a - b) < EPS;

/** How a note of a length is written: open or filled head, stem, dot, and flags (or beams): 1 an eighth, 2 a sixteenth. */
export interface NoteValue {
  open: boolean;
  stem: boolean;
  dotted: boolean;
  flags: 0 | 1 | 2;
}

const isDotted = (beats: number): boolean => near(beats, 3) || near(beats, 1.5) || near(beats, 0.75);

/**
 * Whole (4), dotted half (3), half (2), dotted quarter (1.5), quarter (1), dotted eighth (0.75), eighth (0.5), sixteenth
 * (0.25). A triplet's note is written as the length half as long again: a third of a beat as an eighth.
 */
export function noteValue(beats: number): NoteValue {
  const dur = shownLength(beats);
  return { open: dur >= 2 - EPS, stem: dur < 4 - EPS, dotted: isDotted(dur), flags: dur < 0.5 - EPS ? 2 : dur < 1 - EPS ? 1 : 0 };
}

/** A rest, as written: whole, half, quarter, eighth or sixteenth; dotted when 3, 1.5 or 0.75. */
export interface RestValue {
  kind: 'whole' | 'half' | 'quarter' | 'eighth' | 'sixteenth';
  dotted: boolean;
}

export function restValue(written: number): RestValue {
  const beats = shownLength(written);
  const kind = beats >= 4 - EPS ? 'whole' : beats >= 2 - EPS ? 'half' : beats >= 1 - EPS ? 'quarter' : beats >= 0.5 - EPS ? 'eighth' : 'sixteenth';
  return { kind, dotted: isDotted(beats) };
}
