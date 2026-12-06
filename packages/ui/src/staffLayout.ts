import { type Step, type TimeSignature, barBeats, pulseOf } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';
import { beatStarts } from './rhythm';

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
  /** Eighth notes beamed together in a hand: the steps they start, a pair to a beat (a three to a dotted quarter in 6/8). */
  beams: { hand: Hand; steps: number[] }[];
}

const EPS = 1e-6;
const HANDS: Hand[] = ['R', 'L'];

export function staffLayout(steps: Step[], time?: TimeSignature): StaffLayout {
  const starts = beatStarts(steps.map((s) => s.dur));
  const total = steps.length ? starts[starts.length - 1] + steps[steps.length - 1].dur : 0;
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
  for (let b = meter; b < total - EPS; b += meter) barTimes.push(b);
  /** Split [a, b) at bar lines. */
  const split = (a: number, b: number): [number, number][] => {
    const cuts = [a, ...barTimes.filter((t) => t > a + EPS && t < b - EPS), b];
    return cuts.slice(1).map((t, k) => [cuts[k], t]);
  };
  const stepAt = (t: number): number => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t + EPS) i++; return i; };

  // Each hand's notes in time, and the gaps between them, split at bar lines.
  const pieces = hands.flatMap((hand) => {
    const notes = steps.flatMap((s, i) => {
      const beats = written(s, hand);
      return beats == null ? [] : [{ step: i, at: starts[i], end: starts[i] + beats }];
    });
    const gaps: [number, number][] = [];
    let until = 0;
    for (const n of notes) {
      if (n.at > until + EPS) gaps.push([until, n.at]);
      until = Math.max(until, n.end);
    }
    if (until < total - EPS) gaps.push([until, total]);
    return [{ hand, notes, gaps: gaps.flatMap(([a, b]) => split(a, b)) }];
  });

  const times = [...starts, ...barTimes, ...pieces.flatMap((p) => p.gaps.map(([a]) => a))].sort((a, b) => a - b)
    .filter((t, k, all) => k === 0 || t - all[k - 1] > EPS);
  const col = (t: number): number => (t >= total - EPS ? times.length : times.findIndex((x) => Math.abs(x - t) < EPS));
  const isBar = (t: number): boolean => Math.abs(t / meter - Math.round(t / meter)) < EPS;

  const parts: NotePart[] = [], rests: RestMark[] = [], wholeRests: WholeRest[] = [], beams: StaffLayout['beams'] = [];
  for (const { hand, notes, gaps } of pieces) {
    for (const n of notes) {
      split(n.at, n.end).forEach(([a, b], k, all) => parts.push({
        step: n.step, hand, col: col(a), beats: b - a, ...(k ? { tiedFrom: col(all[k - 1][0]) } : {}),
      }));
    }
    for (const [a, b] of gaps) {
      if (isBar(a) && Math.abs(b - a - meter) < EPS) wholeRests.push({ hand, from: col(a), to: col(b) });
      else rests.push({ hand, col: col(a), beats: b - a, step: stepAt(a) });
    }
    // Beams: eighth notes that fill one pulse between them, each written whole (not tied).
    for (let p = 0; p < total - EPS; p += pulse) {
      const inPulse = notes.filter((n) => n.at >= p - EPS && n.at < p + pulse - EPS);
      const fill = inPulse.length > 1 && Math.abs(inPulse[0].at - p) < EPS
        && inPulse.every((n, k) => Math.abs(n.end - n.at - 0.5) < EPS && (k === 0 || Math.abs(n.at - inPulse[k - 1].end) < EPS))
        && Math.abs(inPulse[inPulse.length - 1].end - p - pulse) < EPS;
      if (fill) beams.push({ hand, steps: inPulse.map((n) => n.step) });
    }
  }
  return {
    cols: starts.map(col), total: times.length, bars: barTimes.map(col),
    parts, rests: rests.sort((a, b) => a.col - b.col), wholeRests, beams,
  };
}
