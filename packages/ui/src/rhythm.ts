import type { Step } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';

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

/** A rest in one hand: at a step, how long, and whether it follows a note in the same step (`after`). */
export interface StaffRest {
  step: number;
  hand: Hand;
  beats: number;
  /** After a note written shorter than its step: drawn in a column of its own. Otherwise in the step's column. */
  after: boolean;
}

/**
 * Rests within bars, hand by hand: after a note that ends inside its step (`after`), and at a step where a hand
 * neither starts a note nor holds one, until the step ends. Bars a hand plays nothing in are left to `silentBars`.
 */
export function staffRests(steps: Step[], meter: number): StaffRest[] {
  const durs = steps.map((s) => s.dur), starts = beatStarts(durs), out: StaffRest[] = [];
  for (const hand of ['R', 'L'] as Hand[]) {
    const plays = steps.map((s) => s.expect.some((n) => n.hand === hand));
    if (!plays.some(Boolean)) continue;
    const silent = silentBars(plays, durs, meter);
    let until = 0;                                                        // when the hand's last note ends
    steps.forEach((s, i) => {
      const end = starts[i] + s.dur, note = s.expect.find((n) => n.hand === hand);
      if (note) {
        until = starts[i] + (note.beats ?? s.dur);
        if (until < end) out.push({ step: i, hand, beats: end - until, after: true });
      } else if (until < end && !silent.some(([a, b]) => i >= a && i < b)) {
        out.push({ step: i, hand, beats: end - Math.max(until, starts[i]), after: false });
      }
    });
  }
  return out.sort((a, b) => a.step - b.step);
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

/**
 * Columns on the staff: one per step, plus one after any step whose note is followed by a rest (`rests[i]`),
 * so the rest is drawn in its own place, as printed music does. Returns each step's column and how many in all.
 */
export function staffColumns(rests: boolean[]): { cols: number[]; total: number } {
  const cols: number[] = [];
  let at = 0;
  for (const r of rests) { cols.push(at); at += r ? 2 : 1; }
  return { cols, total: at };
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
