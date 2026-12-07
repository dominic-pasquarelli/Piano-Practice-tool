/**
 * Look-ahead scheduling: the pure parts.
 *
 * Sound started from an animation frame lands wherever that frame happens to fall: up to 16 ms late at
 * best, much later when the page is busy. So clicks, Jam chords and call notes are put on the audio clock
 * a little before they are due instead. A timer runs every SCHEDULE_EVERY_MS and asks `LookAhead` which
 * stretch of beats has come within reach; the caller schedules that stretch's sound at exact times.
 * Times are performance.now() milliseconds; beats are a clock's playhead positions.
 */

/** How far ahead sound is scheduled. A timer can fire tens of ms late; the window covers that. */
export const LOOKAHEAD_MS = 100;
/** How often the scheduler runs. */
export const SCHEDULE_EVERY_MS = 25;
/** Clocks start this far in the future, so even the first click of the count-in is scheduled ahead. */
export const START_LEAD_MS = 100;

/** A clock with a click track: what the scheduler needs to know about it. */
export interface BeatClock {
  readonly running: boolean;
  /** When a beat falls (ms). */
  timeAt(beat: number): number;
  /** Where the playhead is at a time (beats). */
  playheadAt(ms: number): number;
  /** The click on a pulse (a beat, or a dotted quarter in 6/8), or null if it has none. */
  clickAt(beat: number): { accent: boolean } | null;
  /** Beats from one click to the next: 1 unless the clock counts in another note (1.5 in 6/8). */
  readonly pulse?: number;
  /** Where the clicks fall within a pulse, when not on whole pulses from beat 0 (music starting on an off-beat upbeat). */
  readonly phase?: number;
}

/** A stretch of beats: from (included) to (not included). */
export interface BeatSpan {
  from: number;
  to: number;
}

/** Hands out each stretch of beats once, as it comes within reach. */
export class LookAhead {
  /** Beats before this have been handed out. */
  until: number;
  constructor(from: number) { this.until = from; }

  /** Start again from a beat, e.g. when the clock restarts. */
  reset(from: number): void { this.until = from; }

  /** The beats that have come within `aheadMs` of `nowMs` since the last call, or null if none have. */
  next(clock: BeatClock, nowMs: number, aheadMs = LOOKAHEAD_MS): BeatSpan | null {
    const to = clock.playheadAt(nowMs + aheadMs);
    if (!(to > this.until)) return null;
    const span = { from: this.until, to };
    this.until = to;
    return span;
  }
}

/** Whole beats in a span, or whole pulses of another length (1.5 for dotted quarters), from `phase` on. */
export function beatsIn(span: BeatSpan, pulse = 1, phase = 0): number[] {
  const out: number[] = [];
  for (let k = Math.ceil((span.from - phase) / pulse); phase + k * pulse < span.to; k++) out.push(phase + k * pulse);
  return out;
}

/** A click to schedule. */
export interface Click {
  beat: number;
  accent: boolean;
}

/** The clicks a clock plays in a span. */
export function clicksIn(clock: BeatClock, span: BeatSpan): Click[] {
  return beatsIn(span, clock.pulse ?? 1, clock.phase ?? 0).flatMap((beat) => {
    const c = clock.clickAt(beat);
    return c ? [{ beat, accent: c.accent }] : [];
  });
}
