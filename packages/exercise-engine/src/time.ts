/**
 * Time signatures. Beats in the engine are always quarter notes; a time signature says how many make a bar and
 * what the bar is counted in (its pulse), so 6/8 is a bar of three quarter beats counted in two dotted quarters.
 */
export interface TimeSignature {
  top: number;
  bottom: 4 | 8;
}

export const COMMON_TIME: TimeSignature = { top: 4, bottom: 4 };

/** Quarter beats in a bar: 4 in 4/4, 3 in 3/4 and in 6/8. */
export const barBeats = (t: TimeSignature): number => (t.top * 4) / t.bottom;

/** What a bar is counted in, in quarter beats: a dotted quarter in compound time (6/8), else the bottom note. */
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

/** A time signature from its name: "3/4", "6/8". */
export function parseTime(name: string): TimeSignature {
  const [top, bottom] = name.split('/').map(Number);
  if (!(top > 0) || (bottom !== 4 && bottom !== 8)) throw new Error(`Not a time signature: ${name}`);
  return { top, bottom };
}
