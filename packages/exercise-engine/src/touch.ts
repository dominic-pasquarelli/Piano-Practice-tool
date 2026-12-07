import type { Dynamic, Exercise } from './types';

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
  private down = new Map<number, { on: number; velocity: number | null; logged?: boolean }>();

  /** A key went down. `velocity` is null for an input that has none (a computer keyboard). */
  keyDown(midi: number, time: number, velocity: number | null): void { this.down.set(midi, { on: time, velocity }); }

  /** A key came up: the note it played ends. */
  keyUp(midi: number, time: number): void {
    this.down.delete(midi);
    for (let k = this.notes.length - 1; k >= 0; k--) {
      if (this.notes[k].midi === midi && this.notes[k].off == null) { this.notes[k].off = time; return; }
    }
  }

  /**
   * A step was played: its notes are the keys now down for it. Call after `keyDown`, when the drill counts the step.
   * A key still held from an earlier step (tempo mode can count it again) was not played again: it is logged once.
   */
  stepHit(step: number, midis: number[]): void {
    for (const midi of midis) {
      const d = this.down.get(midi);
      if (!d || d.logged) continue;
      d.logged = true;
      this.notes.push({ step, midi, on: d.on, off: null, velocity: d.velocity });
    }
  }

  /** Start again: a new pass of a looped drill. */
  clear(): void { this.notes.length = 0; }
}

/** Dynamics soft to loud. */
export const DYNAMIC_ORDER: Dynamic[] = ['p', 'mp', 'mf', 'f'];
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

/** How many marks of a kind were followed, of those played, and the steps where they were not. */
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
}

/**
 * Holds the notes played against the exercise's marks. `beatMs` is a beat's length in tempo mode, null in wait mode.
 * Loudness (dynamics, hairpins, accents) is judged only from notes with a velocity. A step that was not played
 * (missed) is not judged.
 */
export function judgeTouch(exercise: Exercise, notes: PlayedNote[], beatMs: number | null): TouchReport {
  const marks = exercise.expression, steps = exercise.steps;
  const report: TouchReport = {
    notes: notes.length, withVelocity: notes.filter((n) => n.velocity != null).length,
    dynamics: [], hairpins: { right: 0, of: 0, missed: [] }, accents: { right: 0, of: 0, missed: [] },
    staccato: { right: 0, of: 0, missed: [] }, legato: { right: 0, of: 0, missed: [] },
  };
  if (!marks) return report;
  const played = (step: number, hand: 'L' | 'R'): PlayedNote | undefined => {
    const want = steps[step].expect.find((n) => n.hand === hand);
    return want && notes.find((p) => p.step === step && p.midi === want.midi);
  };

  const avg = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
  const level = (d: Dynamic): number => DYNAMIC_ORDER.indexOf(d);
  const hairpins = marks.hairpins ?? [], accents = marks.accents ?? [];
  // A hand's notes played, in order, with their velocity.
  const handNotes = (hand: 'L' | 'R'): { step: number; velocity: number }[] => steps.flatMap((_, i) => {
    const n = played(i, hand);
    return n?.velocity != null ? [{ step: i, velocity: n.velocity }] : [];
  });

  // Dynamics: the notes from one mark to the next against the notes after it, leaving out accents and hairpins.
  const shaped = (step: number): boolean => accents.some((a) => a.step === step) || hairpins.some((h) => step >= h.from && step <= h.to);
  const marked = [...marks.dynamics].sort((a, b) => a.step - b.step);
  const speeds = (from: number, to: number): number[] =>
    notes.filter((n) => n.velocity != null && n.step >= from && n.step < to && !shaped(n.step)).map((n) => n.velocity!);
  for (let k = 1; k < marked.length; k++) {
    const before = speeds(marked[k - 1].step, marked[k].step), after = speeds(marked[k].step, marked[k + 1]?.step ?? Infinity);
    if (!before.length || !after.length) continue;
    const from = marked[k - 1].mark, to = marked[k].mark, change = level(to) - level(from);
    const b = avg(before), a = avg(after);
    report.dynamics.push({ step: marked[k].step, from, to, before: b, after: a, ok: Math.sign(change) * (a - b) >= DYNAMIC_STEP * Math.abs(change) - 1e-9 });
  }

  // Hairpins: the first notes (two, or one in a short hairpin) against the last.
  for (const h of hairpins) {
    const inside = handNotes(h.hand).filter((n) => n.step >= h.from && n.step <= h.to);
    if (inside.length < 2) continue;
    const k = inside.length >= 4 ? 2 : 1;
    const rise = avg(inside.slice(-k).map((n) => n.velocity)) - avg(inside.slice(0, k).map((n) => n.velocity));
    const ok = (h.kind === 'cresc' ? rise : -rise) >= HAIRPIN_GAP - 1e-9;
    report.hairpins.of++;
    if (ok) report.hairpins.right++; else report.hairpins.missed.push(h.from);
  }

  // Accents: harder than the nearest plain notes either side of them in their hand, at the same dynamic (from the same
  // mark, not in a hairpin): a note across a change of dynamic is louder or softer for another reason.
  const section = (step: number): number => marked.filter((d) => d.step <= step).length;
  for (const a of accents) {
    const line = handNotes(a.hand), k = line.findIndex((n) => n.step === a.step);
    if (k < 0) continue;
    const plain = (n: { step: number }): boolean => !shaped(n.step) && section(n.step) === section(a.step);
    const around = [line.slice(0, k).reverse().find(plain), line.slice(k + 1).find(plain)].filter((n) => n != null).map((n) => n.velocity);
    if (!around.length) continue;
    const ok = line[k].velocity >= avg(around) + ACCENT_GAP - 1e-9;
    report.accents.of++;
    if (ok) report.accents.right++; else report.accents.missed.push(a.step);
  }

  // The last step played may still be held when the pass is judged (a looped part ends at its key going down).
  const last = Math.max(-1, ...notes.map((n) => n.step));
  for (const s of marks.staccato) {
    const n = played(s.step, s.hand);
    if (!n || (n.off == null && s.step === last)) continue;
    const written = (steps[s.step].expect.find((e) => e.hand === s.hand)?.beats ?? steps[s.step].dur);
    const limit = beatMs == null ? STACCATO_WAIT_MS : STACCATO_PART * written * beatMs;
    const ok = n.off != null && n.off - n.on <= limit;
    report.staccato.of++;
    if (ok) report.staccato.right++; else report.staccato.missed.push(s.step);
  }

  for (const slur of marks.slurs) {
    const inSlur: number[] = [];
    for (let i = slur.from; i <= slur.to; i++) if (steps[i].expect.some((e) => e.hand === slur.hand)) inSlur.push(i);
    for (let k = 1; k < inSlur.length; k++) {
      const a = played(inSlur[k - 1], slur.hand), b = played(inSlur[k], slur.hand);
      if (!a || !b || a.midi === b.midi) continue;                       // a repeated key cannot be joined
      const ok = a.off == null || a.off >= b.on - LEGATO_GAP_MS;
      report.legato.of++;
      if (ok) report.legato.right++; else report.legato.missed.push(inSlur[k - 1]);
    }
  }
  for (const c of [report.staccato, report.legato, report.hairpins, report.accents]) c.missed.sort((x, y) => x - y);
  return report;
}
