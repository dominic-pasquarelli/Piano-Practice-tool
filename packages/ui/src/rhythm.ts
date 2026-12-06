/**
 * Writing note lengths on the staff: which notehead, stem, dot and flag a length takes, where bars begin and which
 * eighth notes are beamed in pairs. Pure, so it can be tested and reused; `Staff` draws from it when given a meter.
 */

const onBeat = (x: number): boolean => Math.abs(x - Math.round(x)) < 1e-6;

/** Where each note starts, in beats from the first. */
export function beatStarts(durs: number[]): number[] {
  const out: number[] = [];
  let at = 0;
  for (const d of durs) { out.push(at); at += d; }
  return out;
}

/** Notes that begin a new bar (never the first note), by index. */
export function barStarts(durs: number[], meter: number): Set<number> {
  const out = new Set<number>();
  beatStarts(durs).forEach((at, i) => { if (i > 0 && onBeat(at / meter)) out.add(i); });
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

/** Pairs of eighth notes that fill one beat, written with a beam instead of flags: the first of each pair. */
export function beamPairs(durs: number[]): number[] {
  const starts = beatStarts(durs), out: number[] = [];
  for (let i = 0; i + 1 < durs.length; i++) {
    if (durs[i] === 0.5 && durs[i + 1] === 0.5 && onBeat(starts[i])) { out.push(i); i++; }
  }
  return out;
}

/**
 * Bars in which a hand plays nothing, as [first step, step after the last]: each is written with a whole-bar rest.
 * `plays` says, step by step, whether the hand has a note there.
 */
export function silentBars(plays: boolean[], durs: number[], meter: number): [number, number][] {
  const edges = [0, ...[...barStarts(durs, meter)].sort((a, b) => a - b), durs.length];
  const out: [number, number][] = [];
  for (let k = 0; k + 1 < edges.length; k++) {
    const [a, b] = [edges[k], edges[k + 1]];
    if (!plays.slice(a, b).some(Boolean)) out.push([a, b]);
  }
  return out;
}
