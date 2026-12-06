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

/**
 * A sequence of segments of given lengths (in beats) that repeats until stopped: the clock
 * behind Jam's looping progression. Pure: time is always passed in.
 * The playhead is in beats and negative during the count-in.
 */
export class LoopClock {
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
    let t = 0;
    this.starts = lengths.map((l) => { const at = t; t += l; return at; });
    this.total = t;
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

  /** Segment playing at a playhead position, wrapping round the loop; -1 during the count-in. */
  segmentAt(beat: number): number {
    if (beat < 0) return -1;
    const b = beat % this.total;
    let i = 0;
    while (i + 1 < this.starts.length && this.starts[i + 1] <= b) i++;
    return i;
  }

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

  /** Advance the clock; call every animation frame. */
  tick(nowMs: number): LoopEvent[] {
    if (!this.running) return [];
    const events: LoopEvent[] = [];
    this.playhead = this.playheadAt(nowMs);
    const beat = Math.floor(this.playhead);
    if (beat !== this.lastBeat) {
      this.lastBeat = beat;
      events.push({ type: 'beat', beat, accent: this.beatInBar === 0 });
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
