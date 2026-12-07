import type { Hand } from '@ppt/fingering';
import { type PedalHistory, type PedalReport, judgePedal } from './pedal';
import type { Dynamic, Exercise, Voice } from './types';

/**
 * Touch: how the notes were played, not only which and when. `TouchLog` records each step's notes as they are played
 * (when each key went down and came up, and how hard), and `judgeTouch` holds them against the exercise's marks
 * (`Expression`): each change of dynamic heard, crescendos rising and diminuendos falling, accents standing out,
 * staccato notes short, slurred notes joined. Pure, so it can be tested and reused; the app feeds it the same key
 * events as the drill.
 */

/** A note played for a step: when its key went down and came up (ms), and how hard (0 to 1, or null without velocity). */
export interface PlayedNote {
  step: number;
  midi: number;
  on: number;
  off: number | null;
  velocity: number | null;
}

export class TouchLog {
  readonly notes: PlayedNote[] = [];
  /** Keys down now: when and how hard, and the note logged for the key once a step counts it. */
  private down = new Map<number, { on: number; velocity: number | null; note?: PlayedNote }>();

  /** A key went down. `velocity` is null for an input that has none (a computer keyboard). */
  keyDown(midi: number, time: number, velocity: number | null): void { this.down.set(midi, { on: time, velocity }); }

  /** A key came up: the note it played ends. */
  keyUp(midi: number, time: number): void {
    const note = this.down.get(midi)?.note;
    this.down.delete(midi);
    if (note) note.off = time;
  }

  /**
   * A step was played: its notes are the keys now down for it. Call after `keyDown`, when the drill counts the step.
   * A key still held from an earlier step (tempo mode can count it again) was not played again: it is logged once.
   */
  stepHit(step: number, midis: number[]): void {
    for (const midi of midis) {
      const d = this.down.get(midi);
      if (!d || d.note) continue;
      d.note = { step, midi, on: d.on, off: null, velocity: d.velocity };
      this.notes.push(d.note);
    }
  }

  /** Start again: a new pass of a looped drill. */
  clear(): void { this.notes.length = 0; }
}

/** Dynamics soft to loud. */
export const DYNAMIC_ORDER: Dynamic[] = ['p', 'mp', 'mf', 'f'];
/** How loud a dynamic is: 0 for p up to 3 for f. */
export const dynamicLevel = (d: Dynamic): number => DYNAMIC_ORDER.indexOf(d);
/**
 * A change of dynamic must change the average key speed (0 to 1) by this much for each step between the two marks:
 * about 5 of MIDI's 127 from mp to mf, 15 from p to f.
 */
export const DYNAMIC_STEP = 0.04;
/** Across a crescendo the key speed must rise by this much (first notes to last), across a diminuendo fall by it. */
export const HAIRPIN_GAP = 0.06;
/** An accented note must be this much harder than the notes either side of it in its hand (about 10 of 127). */
export const ACCENT_GAP = 0.08;
/** In tempo, a staccato note is held at most this part of its written length. */
export const STACCATO_PART = 0.5;
/** Without a tempo (Wait mode), a staccato note is held at most this long (ms). */
export const STACCATO_WAIT_MS = 300;
/** A slurred note may come up at most this long before the next goes down (ms), and still be joined. */
export const LEGATO_GAP_MS = 60;

/** How many marks of a kind were followed, of those played, and the steps where they were not (each step once). */
export interface MarkCount {
  right: number;
  of: number;
  missed: number[];
}

/** A change of dynamic: where, from what to what, the average key speed before and after, and whether it was heard. */
export interface DynamicChange {
  step: number;
  from: Dynamic;
  to: Dynamic;
  before: number;
  after: number;
  ok: boolean;
}

export interface TouchReport {
  /** Notes played, and how many of them with a velocity (from a MIDI keyboard). */
  notes: number;
  withVelocity: number;
  /** Each change of dynamic that could be told (both sides played with a velocity). */
  dynamics: DynamicChange[];
  /** Crescendos and diminuendos heard. */
  hairpins: MarkCount;
  /** Accented notes that stood out. */
  accents: MarkCount;
  /** Staccato notes played short. */
  staccato: MarkCount;
  /** Joins between slurred notes played legato; a join that is not is missed at the step it leaves. */
  legato: MarkCount;
  /** Pedal marks followed (`judgePedal`), for an exercise that has them and a pedal history to hold them against. */
  pedal?: PedalReport;
}

const avg = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
/** At least `min`, allowing for rounding. */
const atLeast = (x: number, min: number): boolean => x >= min - 1e-9;
const noMarks = (): MarkCount => ({ right: 0, of: 0, missed: [] });
/** Count a mark played: right, or missed at a step. */
function tally(count: MarkCount, ok: boolean, step: number): void {
  count.of++;
  if (ok) count.right++; else count.missed.push(step);
}

/**
 * Holds the notes played against the exercise's marks. `beatMs` is a beat's length in tempo mode, null in wait mode;
 * `now` is when it is judged (ms, the key events' clock): a key still down then has been held at least until now.
 * Loudness (dynamics, hairpins, accents) is judged only from notes with a velocity. A step that was not played
 * (missed) is not judged. Given the pedal's history, the pedal marks too (`judgePedal`), judged at a `now` of their own:
 * a moment after the last note, so that a change there has had time to be made.
 */
export function judgeTouch(exercise: Exercise, notes: PlayedNote[], beatMs: number | null, now = Infinity, pedal?: { history: PedalHistory; now: number }): TouchReport {
  const marks = exercise.expression, steps = exercise.steps;
  const report: TouchReport = {
    notes: notes.length, withVelocity: notes.filter((n) => n.velocity != null).length,
    dynamics: [], hairpins: noMarks(), accents: noMarks(), staccato: noMarks(), legato: noMarks(),
  };
  if (!marks) return report;
  const pedalled = pedal ? judgePedal(exercise, notes, pedal.history, pedal.now) : undefined;
  if (pedalled) report.pedal = pedalled;
  const byKey = new Map(notes.map((n) => [`${n.step}:${n.midi}`, n]));
  /** A hand's note at a step (in `voice`, where it has two), if the step has one. */
  const wanted = (step: number, hand: Hand, voice?: Voice) => steps[step].expect.find((n) => n.hand === hand && (voice == null || n.voice === voice));
  /** The note a hand played at a step, if it was played. */
  const played = (step: number, hand: Hand, voice?: Voice): PlayedNote | undefined => {
    const want = wanted(step, hand, voice);
    return want && byKey.get(`${step}:${want.midi}`);
  };
  // Each hand's notes played, in order, with their velocity.
  const lines = new Map<Hand, { step: number; velocity: number }[]>();
  const line = (hand: Hand): { step: number; velocity: number }[] => {
    if (!lines.has(hand)) lines.set(hand, steps.flatMap((_, i) => {
      const n = played(i, hand);
      return n?.velocity != null ? [{ step: i, velocity: n.velocity }] : [];
    }));
    return lines.get(hand)!;
  };

  // Dynamics: the notes from one mark to the next against the notes after it, leaving out accents and hairpins.
  const shaped = new Set([
    ...marks.accents.map((a) => a.step), ...marks.hairpins.flatMap((h) => Array.from({ length: h.to - h.from + 1 }, (_, k) => h.from + k)),
  ]);
  const marked = [...marks.dynamics].sort((a, b) => a.step - b.step);
  const speeds = (from: number, to: number): number[] =>
    notes.filter((n) => n.velocity != null && n.step >= from && n.step < to && !shaped.has(n.step)).map((n) => n.velocity!);
  for (let k = 1; k < marked.length; k++) {
    const before = speeds(marked[k - 1].step, marked[k].step), after = speeds(marked[k].step, marked[k + 1]?.step ?? Infinity);
    if (!before.length || !after.length) continue;
    const from = marked[k - 1].mark, to = marked[k].mark, change = dynamicLevel(to) - dynamicLevel(from);
    const b = avg(before), a = avg(after);
    report.dynamics.push({ step: marked[k].step, from, to, before: b, after: a, ok: atLeast(Math.sign(change) * (a - b), DYNAMIC_STEP * Math.abs(change)) });
  }

  // Hairpins: the first notes (two, or one in a short hairpin) against the last.
  for (const h of marks.hairpins) {
    const inside = line(h.hand).filter((n) => n.step >= h.from && n.step <= h.to);
    if (inside.length < 2) continue;
    const k = inside.length >= 4 ? 2 : 1;
    const rise = avg(inside.slice(-k).map((n) => n.velocity)) - avg(inside.slice(0, k).map((n) => n.velocity));
    tally(report.hairpins, atLeast(h.kind === 'cresc' ? rise : -rise, HAIRPIN_GAP), h.from);
  }

  // Accents: harder than the nearest plain notes either side of them in their hand, at the same dynamic (from the same
  // mark, not in a hairpin): a note across a change of dynamic is louder or softer for another reason.
  const section = (step: number): number => marked.filter((d) => d.step <= step).length;
  for (const a of marks.accents) {
    const notesOf = line(a.hand), k = notesOf.findIndex((n) => n.step === a.step);
    if (k < 0) continue;
    const at = section(a.step), plain = (n: { step: number }): boolean => !shaped.has(n.step) && section(n.step) === at;
    const around = [notesOf.slice(0, k).reverse().find(plain), notesOf.slice(k + 1).find(plain)].filter((n) => n != null).map((n) => n.velocity);
    if (around.length) tally(report.accents, atLeast(notesOf[k].velocity, avg(around) + ACCENT_GAP), a.step);
  }

  // Staccato: let go soon. A key still down when judged (the last of a looped part is judged as it goes down) that
  // has not yet been held too long cannot be told yet.
  for (const s of marks.staccato) {
    const n = played(s.step, s.hand, s.voice);
    if (!n) continue;
    const written = wanted(s.step, s.hand, s.voice)?.beats ?? steps[s.step].dur;
    const limit = beatMs == null ? STACCATO_WAIT_MS : STACCATO_PART * written * beatMs, held = (n.off ?? now) - n.on;
    if (n.off == null && held <= limit) continue;
    tally(report.staccato, held <= limit, s.step);
  }

  for (const slur of marks.slurs) {
    const inSlur: number[] = [];
    for (let i = slur.from; i <= slur.to; i++) if (wanted(i, slur.hand, slur.voice)) inSlur.push(i);
    for (let k = 1; k < inSlur.length; k++) {
      const a = played(inSlur[k - 1], slur.hand, slur.voice), b = played(inSlur[k], slur.hand, slur.voice);
      if (!a || !b || a.midi === b.midi) continue;                       // a repeated key cannot be joined
      tally(report.legato, a.off == null || a.off >= b.on - LEGATO_GAP_MS, inSlur[k - 1]);
    }
  }
  // Each step once, in order: both hands can miss at the same step.
  for (const c of [report.staccato, report.legato, report.hairpins, report.accents]) c.missed = [...new Set(c.missed)].sort((x, y) => x - y);
  return report;
}
