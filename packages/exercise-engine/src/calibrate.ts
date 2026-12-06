import type { BeatClock } from './lookahead';

/** Result of a tap-along test: how late (positive) or early the player's notes arrive after the click they hear. */
export interface OffsetEstimate {
  /** Median offset from the beat in ms. */
  offsetMs: number;
  /** Typical distance of a tap from that median in ms (median absolute deviation). */
  spreadMs: number;
  /** Taps that matched a beat. */
  taps: number;
}

/** Fewer matched taps than this gives no estimate. */
export const MIN_TAPS = 6;

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * Match each tap to its nearest beat (taps more than 40% of a beat away, and second taps on one beat,
 * are ignored) and return the median offset. Robust to a few stray taps.
 */
export function estimateOffset(beatTimes: number[], tapTimes: number[], beatMs: number): OffsetEstimate | null {
  const used = new Set<number>();
  const offsets: number[] = [];
  for (const t of tapTimes) {
    let best = -1;
    beatTimes.forEach((b, i) => { if (best < 0 || Math.abs(t - b) < Math.abs(t - beatTimes[best])) best = i; });
    if (best < 0 || used.has(best) || Math.abs(t - beatTimes[best]) > beatMs * 0.4) continue;
    used.add(best);
    offsets.push(t - beatTimes[best]);
  }
  if (offsets.length < MIN_TAPS) return null;
  const offset = median(offsets);
  return { offsetMs: Math.round(offset), spreadMs: Math.round(median(offsets.map((o) => Math.abs(o - offset)))), taps: offsets.length };
}

export interface TapTestOptions {
  bpm?: number;
  /** Beats to tap on, after the count-in. */
  beats?: number;
  countIn?: number;
}

export type TapEvent = { type: 'beat'; beat: number; accent: boolean } | { type: 'done' };

/**
 * Latency test: the app clicks on every beat and the player plays any key on each click.
 * The clicks are made the same way as in tempo mode, so the measured offset covers everything between
 * the beat and the note arriving: audio output, the player, and the instrument's input.
 * Pure: time is always passed in.
 */
export class TapTest implements BeatClock {
  readonly bpm: number;
  readonly beats: number;
  readonly countIn: number;
  running = false;
  done = false;
  readonly taps: number[] = [];
  private startMs = 0;
  private lastBeat: number | null = null;

  constructor(opts: TapTestOptions = {}) {
    this.bpm = opts.bpm ?? 90;
    this.beats = opts.beats ?? 16;
    this.countIn = opts.countIn ?? 4;
  }

  get beatMs(): number { return 60000 / this.bpm; }
  /** Beat position: negative during the count-in, 0 at the first beat to tap on. */
  beatAt(nowMs: number): number { return (nowMs - this.startMs) / this.beatMs - this.countIn; }
  /** Same as beatAt, by the name the scheduler uses. */
  playheadAt(nowMs: number): number { return this.beatAt(nowMs); }
  /** When a beat falls (ms). */
  timeAt(beat: number): number { return this.startMs + (beat + this.countIn) * this.beatMs; }
  /** Every beat of the count-in and the test clicks; the first of each and every fourth beat after are accented. */
  clickAt(beat: number): { accent: boolean } | null {
    if (beat < -this.countIn || beat >= this.beats) return null;
    return { accent: beat < 0 ? beat === -this.countIn : beat % 4 === 0 };
  }
  /** When each beat to tap on is due. */
  get beatTimes(): number[] { return Array.from({ length: this.beats }, (_, k) => this.timeAt(k)); }

  /** Begin the count-in at `nowMs`, which may be a moment in the future (see START_LEAD_MS). */
  start(nowMs: number): void {
    this.running = true;
    this.done = false;
    this.startMs = nowMs;
    this.lastBeat = null;
    this.taps.length = 0;
  }

  /** Call every animation frame: returns beats to click, then 'done' half a beat after the last one. */
  tick(nowMs: number): TapEvent[] {
    const at = this.beatAt(nowMs);
    if (!this.running || at < -this.countIn) return [];
    if (at > this.beats - 0.5) {
      this.running = false;
      this.done = true;
      return [{ type: 'done' }];
    }
    const beat = Math.floor(at);
    if (beat === this.lastBeat) return [];
    this.lastBeat = beat;
    return [{ type: 'beat', beat, accent: this.clickAt(beat)?.accent ?? false }];
  }

  /** A key went down. Taps during the count-in are ignored. */
  tap(nowMs: number): void {
    if (this.running && this.beatAt(nowMs) >= -0.4) this.taps.push(nowMs);
  }

  result(): OffsetEstimate | null { return estimateOffset(this.beatTimes, this.taps, this.beatMs); }
}
