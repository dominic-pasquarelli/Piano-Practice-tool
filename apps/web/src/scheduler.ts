import { type BeatClock, type BeatSpan, LOOKAHEAD_MS, LookAhead, SCHEDULE_EVERY_MS, START_LEAD_MS, clicksIn } from '@ppt/exercise-engine';
import { audio } from './services';

/** Turns a beat of the clock being scheduled into an AudioContext time (undefined: play now). */
export type AudioTimeOf = (beat: number) => number | undefined;

/** Look-ahead and start lead for this machine: sound that takes longer to come out has to be scheduled earlier. */
const aheadMs = (): number => LOOKAHEAD_MS + (audio.latencyMs ?? 0);
/** When to start a clock that is started now, so that its first click can be scheduled ahead too. */
export const startTime = (): number => performance.now() + START_LEAD_MS + (audio.latencyMs ?? 0);

export interface Scheduler {
  /** Start handing out beats from this one, e.g. when the clock (re)starts. */
  reset(from: number): void;
  /** The beats handed out so far end here. */
  readonly until: number;
  /** An AudioContext time for a beat of the clock. */
  at: AudioTimeOf;
  stop(): void;
}

/**
 * Runs a look-ahead scheduler for a clock: every few ms while the clock runs, hands the stretch of beats
 * that has come within reach to `onSpan`, which puts that stretch's sound on the audio clock.
 * A timer keeps going when animation frames stall, and pages playing sound are not throttled in the background.
 */
export function startScheduler(clock: BeatClock, from: number, onSpan: (span: BeatSpan, at: AudioTimeOf) => void): Scheduler {
  const ahead = new LookAhead(from);
  const at: AudioTimeOf = (beat) => audio.timeAt(clock.timeAt(beat));
  const pump = (): void => {
    if (!clock.running) return;
    const span = ahead.next(clock, performance.now(), aheadMs());
    if (span) onSpan(span, at);
  };
  pump();
  const id = window.setInterval(pump, SCHEDULE_EVERY_MS);
  return {
    reset: (b) => { ahead.reset(b); pump(); },
    get until() { return ahead.until; },
    at,
    stop: () => clearInterval(id),
  };
}

/** Schedule a clock's clicks in a span. */
export function scheduleClicks(clock: BeatClock, span: BeatSpan, at: AudioTimeOf): void {
  for (const c of clicksIn(clock, span)) audio.click(c.accent, at(c.beat));
}
