import type { BeatClock, BeatSpan } from './lookahead';
import { beatStarts, totalBeats } from './time';

export interface LoopOptions {
  bpm: number;
  /** Beats of count-in before the first segment. */
  countIn?: number;
  /** Beats per bar, for accenting the first beat of each bar. */
  beatsPerBar?: number;
}

export type LoopEvent =
  | { type: 'beat'; beat: number; accent: boolean }
  /** A new segment (e.g. chord) starts. `pass` counts times round the loop. */
  | { type: 'segment'; index: number; pass: number };

/** A segment start, with the beat it falls on. */
export interface SegmentStart {
  index: number;
  pass: number;
  beat: number;
}

/**
 * A sequence of segments of given lengths (in beats) that repeats until stopped: the clock
 * behind Jam's looping progression. Pure: time is always passed in.
 * The playhead is in beats and negative during the count-in.
 */
export class LoopClock implements BeatClock {
  readonly starts: number[];
  readonly total: number;
  readonly countIn: number;
  readonly beatsPerBar: number;
  bpm: number;
  running = false;
  playhead: number;
  /** Current segment, or -1 before the count-in ends. */
  segment = -1;
  pass = 0;

  private startMs = 0;
  private lastBeat: number | null = null;

  constructor(readonly lengths: number[], opts: LoopOptions) {
    this.starts = beatStarts(lengths);
    this.total = totalBeats(lengths);
    this.bpm = opts.bpm;
    this.countIn = opts.countIn ?? 4;
    this.beatsPerBar = opts.beatsPerBar ?? 4;
    this.playhead = -this.countIn;
  }

  get beatMs(): number { return 60000 / this.bpm; }
  /** Beat within the current bar, 0-based (count-in included). */
  get beatInBar(): number { return ((Math.floor(this.playhead) % this.beatsPerBar) + this.beatsPerBar) % this.beatsPerBar; }

  /** Where the playhead is (or was) at a time, e.g. when a note was played between two frames. */
  playheadAt(nowMs: number): number { return (nowMs - this.startMs) / this.beatMs - this.countIn; }
  /** When a beat falls (ms): the inverse of playheadAt. */
  timeAt(beat: number): number { return this.startMs + (beat + this.countIn) * this.beatMs; }
  /** Every beat clicks; the first of each bar is accented (count-in included). */
  clickAt(beat: number): { accent: boolean } {
    return { accent: ((beat % this.beatsPerBar) + this.beatsPerBar) % this.beatsPerBar === 0 };
  }

  /** Segments that start in a span of beats, in order: what the scheduler plays chords for. */
  segmentsIn(span: BeatSpan): SegmentStart[] {
    const out: SegmentStart[] = [];
    const from = Math.max(span.from, 0);
    for (let pass = Math.floor(from / this.total); pass * this.total < span.to; pass++) {
      this.starts.forEach((s, index) => {
        const beat = pass * this.total + s;
        if (beat >= from && beat < span.to) out.push({ index, pass, beat });
      });
    }
    return out;
  }

  /** Segment playing at a playhead position, wrapping round the loop; -1 during the count-in. */
  segmentAt(beat: number): number {
    if (beat < 0) return -1;
    const b = beat % this.total;
    let i = 0;
    while (i + 1 < this.starts.length && this.starts[i + 1] <= b) i++;
    return i;
  }

  /** Begin the count-in at `nowMs`, which may be a moment in the future (see START_LEAD_MS). */
  start(nowMs: number): void {
    this.running = true;
    this.startMs = nowMs;
    this.lastBeat = null;
    this.playhead = -this.countIn;
    this.segment = -1;
    this.pass = 0;
  }

  stop(): void { this.running = false; }

  /** Change tempo without a jump: the playhead carries on from where it is. */
  setBpm(bpm: number, nowMs: number): void {
    if (this.running) this.playhead = (nowMs - this.startMs) / this.beatMs - this.countIn;
    this.bpm = bpm;
    if (this.running) this.startMs = nowMs - (this.playhead + this.countIn) * this.beatMs;
  }

  /** Advance the clock; call every animation frame. Nothing happens before the start time. */
  tick(nowMs: number): LoopEvent[] {
    if (!this.running || this.playheadAt(nowMs) < -this.countIn) return [];
    const events: LoopEvent[] = [];
    this.playhead = this.playheadAt(nowMs);
    const beat = Math.floor(this.playhead);
    if (beat !== this.lastBeat) {
      this.lastBeat = beat;
      events.push({ type: 'beat', beat, accent: this.clickAt(beat).accent });
    }
    const index = this.segmentAt(this.playhead);
    const pass = this.playhead < 0 ? 0 : Math.floor(this.playhead / this.total);
    if (index !== this.segment || pass !== this.pass) {
      this.segment = index;
      this.pass = pass;
      if (index >= 0) events.push({ type: 'segment', index, pass });
    }
    return events;
  }
}
