import type { Exercise } from './types';

/**
 * Touch: how the notes were played, not only which and when. `TouchLog` records each step's notes as they are played
 * (when each key went down and came up, and how hard), and `judgeTouch` holds them against the exercise's marks
 * (`Expression`): forte louder than piano, staccato notes short, slurred notes joined. Pure, so it can be tested
 * and reused; the app feeds it the same key events as the drill.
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
  private down = new Map<number, { on: number; velocity: number | null }>();

  /** A key went down. `velocity` is null for an input that has none (a computer keyboard). */
  keyDown(midi: number, time: number, velocity: number | null): void { this.down.set(midi, { on: time, velocity }); }

  /** A key came up: the note it played ends. */
  keyUp(midi: number, time: number): void {
    this.down.delete(midi);
    for (let k = this.notes.length - 1; k >= 0; k--) {
      if (this.notes[k].midi === midi && this.notes[k].off == null) { this.notes[k].off = time; return; }
    }
  }

  /** A step was played: its notes are the keys now down for it. Call after `keyDown`, when the drill counts the step. */
  stepHit(step: number, midis: number[]): void {
    for (const midi of midis) {
      const d = this.down.get(midi);
      if (d) this.notes.push({ step, midi, on: d.on, off: null, velocity: d.velocity });
    }
  }

  /** Start again: a new pass of a looped drill. */
  clear(): void { this.notes.length = 0; }
}

/** Forte notes must be this much harder on average than piano ones (0 to 1: about 15 of MIDI's 127). */
export const DYNAMIC_GAP = 0.12;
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

export interface TouchReport {
  /** Notes played, and how many of them with a velocity (from a MIDI keyboard). */
  notes: number;
  withVelocity: number;
  /** Average key velocity under forte and under piano, and whether forte was clearly louder; null if it cannot be told. */
  dynamics: { loud: number; soft: number; ok: boolean } | null;
  /** Staccato notes played short. */
  staccato: MarkCount;
  /** Joins between slurred notes played legato; a join that is not is missed at the step it leaves. */
  legato: MarkCount;
}

/**
 * Holds the notes played against the exercise's marks. `beatMs` is a beat's length in tempo mode, null in wait mode.
 * Dynamics are judged only from notes with a velocity, and only when the piece has both forte and piano. A step that
 * was not played (missed) is not judged.
 */
export function judgeTouch(exercise: Exercise, notes: PlayedNote[], beatMs: number | null): TouchReport {
  const marks = exercise.expression, steps = exercise.steps;
  const report: TouchReport = {
    notes: notes.length, withVelocity: notes.filter((n) => n.velocity != null).length,
    dynamics: null, staccato: { right: 0, of: 0, missed: [] }, legato: { right: 0, of: 0, missed: [] },
  };
  if (!marks) return report;
  const played = (step: number, hand: 'L' | 'R'): PlayedNote | undefined => {
    const want = steps[step].expect.find((n) => n.hand === hand);
    return want && notes.find((p) => p.step === step && p.midi === want.midi);
  };

  // Dynamics: each note's dynamic is the last one marked at or before its step.
  const dynamicAt = (step: number) => [...marks.dynamics].reverse().find((d) => d.step <= step)?.mark;
  const by = { f: [] as number[], p: [] as number[] };
  for (const n of notes) {
    const mark = dynamicAt(n.step);
    if (mark && n.velocity != null) by[mark].push(n.velocity);
  }
  if (by.f.length && by.p.length) {
    const avg = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
    const loud = avg(by.f), soft = avg(by.p);
    report.dynamics = { loud, soft, ok: loud - soft >= DYNAMIC_GAP - 1e-9 };
  }

  for (const s of marks.staccato) {
    const n = played(s.step, s.hand);
    if (!n) continue;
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
  report.staccato.missed.sort((x, y) => x - y);
  report.legato.missed.sort((x, y) => x - y);
  return report;
}
