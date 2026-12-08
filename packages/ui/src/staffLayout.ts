import { type ExpectedNote, type Step, type TimeSignature, type Voice, barBeats, beatStarts, isTriplet, pulseOf, totalBeats, writtenLengths } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';

/**
 * Where everything on a staff goes, worked out from time: a column wherever something starts (a step, a bar, a
 * rest), so a rest, a bar line in the middle of a held note, and the tied half of that note each get a place of
 * their own, as in printed music. Pure, so it can be tested and reused; `Staff` and `describeStaff` draw and read
 * from it. Without a time signature there are no bars, rests or beams: one column a step.
 *
 * Each hand is one line of notes, or two where it plays two voices (`ExpectedNote.voice`): there each voice has its
 * own notes, rests and beams, from the first note of either voice to the last note's end.
 */

/** A hand's note at one column: the whole note, or one part of a note tied over a bar line. */
export interface NotePart {
  step: number;
  hand: Hand;
  /** Its voice, where its hand has two there. */
  voice?: Voice;
  col: number;
  /** Its written length: up to the bar line for a note that crosses one. */
  beats: number;
  /** The column of the part it is tied from (a continuation after a bar line), if any. */
  tiedFrom?: number;
}

/** A rest in one hand, within a bar. `step` is the step it falls in, for its colour. */
export interface RestMark {
  hand: Hand;
  voice?: Voice;
  col: number;
  beats: number;
  step: number;
}

/** A bar a hand plays nothing in: a whole rest, centred between two columns. */
export interface WholeRest {
  hand: Hand;
  voice?: Voice;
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
   * Notes shorter than a beat beamed together in a hand, within a beat (a dotted quarter in 6/8), a rest before or
   * after them or not: the steps they start, and each one's written length (a sixteenth has a second beam).
   */
  beams: { hand: Hand; voice?: Voice; steps: number[]; beats: number[] }[];
  /** Triplets, three notes in the time of two: the steps each group starts, in a hand or one of its voices. */
  tuplets: { hand: Hand; voice?: Voice; steps: number[] }[];
}

const EPS = 1e-6;
const HANDS: Hand[] = ['R', 'L'];

/** A line of notes on a staff: a hand's only voice (`voice` 0), or one of its two. */
interface Line { hand: Hand; voice: 0 | Voice }
/** `voice` for a line's marks: absent for a hand's only voice. */
const voiceOf = (l: Line): { voice?: Voice } => (l.voice ? { voice: l.voice } : {});

/** Times from `a` to `b` that none of `spans` cover, as spans. `spans` are in order. */
function outside(spans: [number, number][], a: number, b: number): [number, number][] {
  const out: [number, number][] = [];
  let t = a;
  for (const [x, y] of spans) {
    if (x >= b - EPS) break;
    if (x > t + EPS) out.push([t, x]);
    t = Math.max(t, y);
  }
  if (t < b - EPS) out.push([t, b]);
  return out;
}

/**
 * `pickup`: beats before the first bar line (an upbeat, or anacrusis), when the music starts part way through a bar.
 */
export function staffLayout(steps: Step[], time?: TimeSignature, pickup = 0): StaffLayout {
  const durs = steps.map((s) => s.dur), starts = beatStarts(durs), total = totalBeats(durs);
  const hands = HANDS.filter((h) => steps.some((s) => s.expect.some((n) => n.hand === h)));
  const lines: Line[] = hands.flatMap((hand) => ([0, 1, 2] as const)
    .filter((v) => v === 0 || steps.some((s) => s.expect.some((n) => n.hand === hand && n.voice === v)))
    .map((voice) => ({ hand, voice })));
  /** A line's note at a step, if it has one there. */
  const noteOf = (s: Step, l: Line): ExpectedNote | undefined => s.expect.find((x) => x.hand === l.hand && (x.voice ?? 0) === l.voice);
  /** A line's note at a step, written so long (`beats`), or null if it has none there. */
  const written = (s: Step, l: Line): number | null => {
    const n = noteOf(s, l);
    return n ? n.beats ?? s.dur : null;
  };
  if (!time) {
    const parts = steps.flatMap((s, i) => lines.flatMap((l) => {
      const beats = written(s, l);
      return beats == null ? [] : [{ step: i, hand: l.hand, ...voiceOf(l), col: i, beats }];
    }));
    return { cols: steps.map((_, i) => i), total: steps.length, bars: [], parts, rests: [], wholeRests: [], beams: [], tuplets: [] };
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
  /** A note: cut where its notation ties it (`ExpectedNote.tied`, when that adds up to it), at bar lines, then written (tied parts). */
  const split = (a: number, b: number, tied?: number[]): [number, number][] => {
    let x = a;
    const given = tied && Math.abs(tied.reduce((m, t) => m + t, 0) - (b - a)) < EPS ? tied.map((t): [number, number] => [x, (x += t)]) : [[a, b] as [number, number]];
    return given.flatMap(([p, q]) => atBars(p, q)).flatMap(([p, q]) => asWritten(p, q));
  };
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

  const notesOf = (l: Line) => steps.flatMap((s, i) => {
    const beats = written(s, l);
    return beats == null ? [] : [{ step: i, at: starts[i], end: starts[i] + beats, parts: split(starts[i], starts[i] + beats, noteOf(s, l)!.tied) }];
  });
  /** Where a hand plays two voices: from the first note of either to the end of the last, run together. */
  const twoVoices = (hand: Hand): [number, number][] => {
    const spans: [number, number][] = [];
    for (const n of [...notesOf({ hand, voice: 1 }), ...notesOf({ hand, voice: 2 })].sort((a, b) => a.at - b.at)) {
      const last = spans[spans.length - 1];
      if (last && n.at <= last[1] + EPS) last[1] = Math.max(last[1], n.end);
      else spans.push([n.at, n.end]);
    }
    return spans;
  };
  // Each line's notes in time, and its gaps, split at bar lines: a hand's only voice rests where it has no notes and
  // no two voices, each of two voices where it has no notes within them.
  const pieces = lines.map((line) => {
    const notes = notesOf(line), voiced = twoVoices(line.hand);
    const within: [number, number][] = line.voice ? voiced : outside(voiced, 0, total);
    const gaps = within.flatMap(([a, b]) => outside(notes.map((n): [number, number] => [n.at, n.end]), a, b));
    return { line, notes, gaps: gaps.flatMap(([a, b]) => splitRest(a, b)) };
  });

  const times = [...starts, ...barTimes, ...pieces.flatMap((p) => [...p.gaps, ...p.notes.flatMap((n) => n.parts)].map(([a]) => a))].sort((a, b) => a - b)
    .filter((t, k, all) => k === 0 || t - all[k - 1] > EPS);
  const col = (t: number): number => (t >= total - EPS ? times.length : times.findIndex((x) => Math.abs(x - t) < EPS));
  const isBar = (t: number): boolean => Math.abs((t - pickup) / meter - Math.round((t - pickup) / meter)) < EPS;

  const parts: NotePart[] = [], rests: RestMark[] = [], wholeRests: WholeRest[] = [], beams: StaffLayout['beams'] = [], tuplets: StaffLayout['tuplets'] = [];
  for (const { line, notes, gaps } of pieces) {
    const { hand } = line, v = voiceOf(line);
    for (const n of notes) {
      n.parts.forEach(([a, b], k, all) => parts.push({
        step: n.step, hand, ...v, col: col(a), beats: b - a, ...(k ? { tiedFrom: col(all[k - 1][0]) } : {}),
      }));
    }
    for (const [a, b] of gaps) {
      if (isBar(a) && Math.abs(b - a - meter) < EPS) wholeRests.push({ hand, ...v, from: col(a), to: col(b) });
      else rests.push({ hand, ...v, col: col(a), beats: b - a, step: stepAt(a) });
    }
    // Beams: notes shorter than a beat, none tied, one straight after another within one pulse, two or more of them
    // (after a rest on the beat too: "r8 g16 c"). Pulses are counted from the bar lines, so a pickup moves them. A
    // half-note pulse (2/2) that one run does not fill beams a quarter at a time, as cut time is printed.
    const runs = (from: number, span: number): typeof notes[] => {
      const out: typeof notes[] = [];
      let run: typeof notes = [];
      const close = (): void => { if (run.length > 1) out.push(run); run = []; };
      for (const n of notes.filter((m) => m.at >= from - EPS && m.at < from + span - EPS)) {
        const last = run[run.length - 1];
        if (last && Math.abs(n.at - last.end) > EPS) close();
        if (n.end - n.at < 1 - EPS && n.end <= from + span + EPS && n.parts.length === 1) run.push(n);
        else close();
      }
      close();
      return out;
    };
    const beam = (run: typeof notes): void => { beams.push({ hand, ...v, steps: run.map((n) => n.step), beats: run.map((n) => n.end - n.at) }); };
    for (let p = pickup - Math.ceil(pickup / pulse - EPS) * pulse; p < total - EPS; p += pulse) {
      const all = runs(p, pulse);
      const fills = all.length === 1 && Math.abs(all[0][0].at - p) < EPS && Math.abs(all[0][all[0].length - 1].end - p - pulse) < EPS;
      if (pulse === 2 && !fills) [...runs(p, 1), ...runs(p + 1, 1)].forEach(beam);
      else all.forEach(beam);
    }
    // Triplets: notes of triplet lengths one after another, a group until they fill a half beat or a whole number of
    // them (three thirds of a beat make one; a third and two thirds too). A note tied on counts by its first written
    // part. A group can start with a rest, or with the part a note is tied on to: a triplet note off its grid (three
    // of its length from the bar line) after either starts its group there.
    let group: typeof notes = [], from = 0;
    const endOf = (n: typeof notes[number]): number => n.parts[0][1];
    notes.forEach((n, k) => {
      const len = endOf(n) - n.at, last = group[group.length - 1];
      if (!isTriplet(len) || (last && n.at > endOf(last) + EPS)) { group = []; if (!isTriplet(len)) return; }
      if (!group.length) {
        const unit = 3 * len, grid = pickup + Math.floor((n.at - pickup) / unit + EPS) * unit, before = notes[k - 1];
        const open = !before || before.end <= grid + EPS || before.parts.some(([a]) => Math.abs(a - grid) < EPS);
        from = grid < n.at - EPS && open ? grid : n.at;
      }
      group.push(n);
      const span = 2 * (endOf(n) - from);
      if (Math.abs(span - Math.round(span)) < EPS) { tuplets.push({ hand, ...v, steps: group.map((g) => g.step) }); group = []; }
    });
  }
  return {
    cols: starts.map(col), total: times.length, bars: barTimes.map(col),
    parts, rests: rests.sort((a, b) => a.col - b.col), wholeRests, beams, tuplets,
  };
}
