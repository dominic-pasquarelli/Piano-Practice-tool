/**
 * Time signatures. Beats in the engine are always quarter notes; a time signature says how many make a bar and
 * what the bar is counted in (its pulse), so 6/8 is a bar of three quarter beats counted in two dotted quarters.
 */
export interface TimeSignature {
  top: number;
  bottom: 2 | 4 | 8;
}

export const COMMON_TIME: TimeSignature = { top: 4, bottom: 4 };

/** Quarter beats in a bar: 4 in 4/4, 3 in 3/4 and in 6/8. */
export const barBeats = (t: TimeSignature): number => (t.top * 4) / t.bottom;

/** What a bar is counted in, in quarter beats: a dotted quarter in compound time (6/8), else the bottom note (a half in 2/2). */
export const pulseOf = (t: TimeSignature): number => (t.bottom === 8 && t.top % 3 === 0 ? 1.5 : 4 / t.bottom);

/** "6/8". */
export const timeName = (t: TimeSignature): string => `${t.top}/${t.bottom}`;

/** Where each note starts, in beats from the first, from the notes' lengths. */
export function beatStarts(durs: number[]): number[] {
  const out: number[] = [];
  let at = 0;
  for (const d of durs) { out.push(at); at += d; }
  return out;
}

/** How long notes last in all, in beats, from their lengths. */
export const totalBeats = (durs: number[]): number => durs.reduce((a, d) => a + d, 0);

/** A time signature from its name: "3/4", "6/8", "2/2". */
export function parseTime(name: string): TimeSignature {
  const [top, bottom] = name.split('/').map(Number);
  if (!(top > 0) || (bottom !== 2 && bottom !== 4 && bottom !== 8)) throw new Error(`Not a time signature: ${name}`);
  return { top, bottom };
}

/** Lengths written as one note or rest, in quarter beats: whole to sixteenth, dotted down to the eighth; longest first. */
export const WRITTEN_LENGTHS = [4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25];

/** Whether a length can be written as one note or rest. */
export const writable = (beats: number): boolean => WRITTEN_LENGTHS.some((l) => Math.abs(l - beats) < 1e-6);

/**
 * Lengths of a note in a triplet, three in the time of two: a quarter's (two thirds of a beat), an eighth's (a third)
 * and a sixteenth's (a sixth). Each is written as the plain length half as long again, under a 3.
 */
export const TRIPLET_LENGTHS = [2 / 3, 1 / 3, 1 / 6];

/** Whether a length is one note of a triplet. */
export const isTriplet = (beats: number): boolean => TRIPLET_LENGTHS.some((l) => Math.abs(l - beats) < 1e-6);

/** The plain length a note is written as: a triplet's half as long again (an eighth for a third of a beat). */
export const shownLength = (beats: number): number => (isTriplet(beats) ? beats * 1.5 : beats);

/**
 * A length as written lengths, longest first, to be tied (a note) or written one after another (rests): 2.5 is a
 * half and an eighth. A triplet's note is one length. Null when it cannot be written (less than a sixteenth is left
 * over).
 */
export function writtenLengths(beats: number): number[] | null {
  if (isTriplet(beats)) return [beats];
  const out: number[] = [];
  let left = beats;
  while (left > 1e-6) {
    const l = WRITTEN_LENGTHS.find((x) => x <= left + 1e-6);
    if (l == null) return null;
    out.push(l);
    left -= l;
  }
  return out;
}
