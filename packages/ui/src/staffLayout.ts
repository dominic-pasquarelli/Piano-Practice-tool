import { type Step, type TimeSignature, barBeats, beatStarts, pulseOf, totalBeats, writtenLengths } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';

/**
 * Where everything on a staff goes, worked out from time: a column wherever something starts (a step, a bar, a
 * rest), so a rest, a bar line in the middle of a held note, and the tied half of that note each get a place of
 * their own, as in printed music. Pure, so it can be tested and reused; `Staff` and `describeStaff` draw and read
 * from it. Without a time signature there are no bars, rests or beams: one column a step.
 */

/** A hand's note at one column: the whole note, or one part of a note tied over a bar line. */
export interface NotePart {
  step: number;
  hand: Hand;
  col: number;
  /** Its written length: up to the bar line for a note that crosses one. */
  beats: number;
  /** The column of the part it is tied from (a continuation after a bar line), if any. */
  tiedFrom?: number;
}

/** A rest in one hand, within a bar. `step` is the step it falls in, for its colour. */
export interface RestMark {
  hand: Hand;
  col: number;
  beats: number;
  step: number;
}

/** A bar a hand plays nothing in: a whole rest, centred between two columns. */
export interface WholeRest {
  hand: Hand;
  from: number;
  to: number;
}

export interface StaffLayout {
  /** Column of each step. */
  cols: number[];
  /** Columns in all. */
  total: number;
  /** Columns that start a bar (a bar line before them), not counting the first. */
  bars: number[];
  parts: NotePart[];
  rests: RestMark[];
  wholeRests: WholeRest[];
  /**
   * Notes shorter than a beat beamed together in a hand, a beat's worth at a time (a dotted quarter's in 6/8): the
   * steps they start, and each one's written length (a sixteenth has a second beam).
   */
  beams: { hand: Hand; steps: number[]; beats: number[] }[];
}

const EPS = 1e-6;
const HANDS: Hand[] = ['R', 'L'];

/**
 * `pickup`: beats before the first bar line (an upbeat, or anacrusis), when the music starts part way through a bar.
 */
export function staffLayout(steps: Step[], time?: TimeSignature, pickup = 0): StaffLayout {
  const durs = steps.map((s) => s.dur), starts = beatStarts(durs), total = totalBeats(durs);
  const hands = HANDS.filter((h) => steps.some((s) => s.expect.some((n) => n.hand === h)));
  const written = (s: Step, h: Hand): number | null => {
    const n = s.expect.find((x) => x.hand === h);
    return n ? n.beats ?? s.dur : null;
  };
  if (!time) {
    const parts = steps.flatMap((s, i) => hands.flatMap((hand) => {
      const beats = written(s, hand);
      return beats == null ? [] : [{ step: i, hand, col: i, beats }];
    }));
    return { cols: steps.map((_, i) => i), total: steps.length, bars: [], parts, rests: [], wholeRests: [], beams: [] };
  }

  const meter = barBeats(time), pulse = pulseOf(time);
  const barTimes: number[] = [];
  for (let b = pickup > EPS ? pickup : meter; b < total - EPS; b += meter) barTimes.push(b);
  /** [a, b) in lengths written as one note or rest (`writtenLengths`): two and a half beats are a half and an eighth. */
  const asWritten = (a: number, b: number): [number, number][] => {
    let x = a;
    return (writtenLengths(b - a) ?? [b - a]).map((l): [number, number] => [x, (x += l)]);
  };
  /** [a, b) cut at bar lines. */
  const atBars = (a: number, b: number): [number, number][] => {
    const cuts = [a, ...barTimes.filter((t) => t > a + EPS && t < b - EPS), b];
    return cuts.slice(1).map((t, k) => [cuts[k], t]);
  };
  /** A note: cut at bar lines, then written (tied parts). */
  const split = (a: number, b: number): [number, number][] => atBars(a, b).flatMap(([x, y]) => asWritten(x, y));
  /**
   * A rest: split at bar lines, then at the first and last pulse it crosses, so that a rest starting off the beat
   * ends on it and the whole pulses after it are one rest (on "1 e" a sixteenth and an eighth rest, then beats).
   */
  const splitRest = (a: number, b: number): [number, number][] => atBars(a, b).flatMap(([x, y]) => {
    const clamp = (t: number): number => Math.min(y, Math.max(x, t));
    const p1 = clamp(pickup + Math.ceil((x - pickup) / pulse - EPS) * pulse), p2 = clamp(pickup + Math.floor((y - pickup) / pulse + EPS) * pulse);
    const cuts = [x, p1, p2, y].sort((m, k) => m - k).filter((t, k, all) => k === 0 || t - all[k - 1] > EPS);
    return cuts.slice(1).flatMap((t, k) => asWritten(cuts[k], t));
  });
  const stepAt = (t: number): number => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + EPS) i++; return i; };

  // Each hand's notes in time, and the gaps between them, split at bar lines.
  const pieces = hands.flatMap((hand) => {
    const notes = steps.flatMap((s, i) => {
      const beats = written(s, hand);
      return beats == null ? [] : [{ step: i, at: starts[i], end: starts[i] + beats, parts: split(starts[i], starts[i] + beats) }];
    });
    const gaps: [number, number][] = [];
    let until = 0;
    for (const n of notes) {
      if (n.at > until + EPS) gaps.push([until, n.at]);
      until = Math.max(until, n.end);
    }
    if (until < total - EPS) gaps.push([until, total]);
    return [{ hand, notes, gaps: gaps.flatMap(([a, b]) => splitRest(a, b)) }];
  });

  const times = [...starts, ...barTimes, ...pieces.flatMap((p) => [...p.gaps, ...p.notes.flatMap((n) => n.parts)].map(([a]) => a))].sort((a, b) => a - b)
    .filter((t, k, all) => k === 0 || t - all[k - 1] > EPS);
  const col = (t: number): number => (t >= total - EPS ? times.length : times.findIndex((x) => Math.abs(x - t) < EPS));
  const isBar = (t: number): boolean => Math.abs((t - pickup) / meter - Math.round((t - pickup) / meter)) < EPS;

  const parts: NotePart[] = [], rests: RestMark[] = [], wholeRests: WholeRest[] = [], beams: StaffLayout['beams'] = [];
  for (const { hand, notes, gaps } of pieces) {
    for (const n of notes) {
      n.parts.forEach(([a, b], k, all) => parts.push({
        step: n.step, hand, col: col(a), beats: b - a, ...(k ? { tiedFrom: col(all[k - 1][0]) } : {}),
      }));
    }
    for (const [a, b] of gaps) {
      if (isBar(a) && Math.abs(b - a - meter) < EPS) wholeRests.push({ hand, from: col(a), to: col(b) });
      else rests.push({ hand, col: col(a), beats: b - a, step: stepAt(a) });
    }
    // Beams: notes shorter than a beat that fill one pulse between them, one after another, none tied. Pulses are
    // counted from the bar lines, so a pickup moves them. A half-note pulse (2/2) that is not filled beams a quarter
    // at a time, as cut time is printed.
    const beam = (from: number, span: number): boolean => {
      const inPulse = notes.filter((n) => n.at >= from - EPS && n.at < from + span - EPS);
      const fill = inPulse.length > 1 && Math.abs(inPulse[0].at - from) < EPS
        && inPulse.every((n, k) => n.end - n.at < 1 - EPS && (k === 0 || Math.abs(n.at - inPulse[k - 1].end) < EPS))
        && Math.abs(inPulse[inPulse.length - 1].end - from - span) < EPS;
      if (fill) beams.push({ hand, steps: inPulse.map((n) => n.step), beats: inPulse.map((n) => n.end - n.at) });
      return fill;
    };
    for (let p = pickup - Math.ceil(pickup / pulse - EPS) * pulse; p < total - EPS; p += pulse) {
      if (!beam(p, pulse) && pulse === 2) { beam(p, 1); beam(p + 1, 1); }
    }
  }
  return {
    cols: starts.map(col), total: times.length, bars: barTimes.map(col),
    parts, rests: rests.sort((a, b) => a.col - b.col), wholeRests, beams,
  };
}
