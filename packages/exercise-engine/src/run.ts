import type { Exercise, Mode, RunEvent, StepResult, StepStatus } from './types';

export interface RunOptions {
  mode: Mode;
  bpm: number;
  loop: boolean;
  /** Beats of count-in before the first step in tempo mode. */
  countIn?: number;
}

/** How early (in beats) a step may be played and still count, and how late before it is a miss. */
export const EARLY_WINDOW = 0.5;
export const LATE_WINDOW = 0.6;

/**
 * One attempt at an exercise: a state machine fed with note events and clock ticks.
 * Pure logic: time is always passed in, nothing here touches the DOM, MIDI or audio.
 *
 * All positions are in beats. `base` is the beat at which the current pass starts, so looping
 * is just "advance base by the exercise length"; the waterfall and the judge share `playhead`.
 */
export class DrillRun {
  readonly starts: number[];
  readonly total: number;
  readonly countIn: number;
  mode: Mode;
  bpm: number;
  loop: boolean;

  step = 0;
  pass = 0;
  base = 0;
  status: (StepStatus | undefined)[] = [];
  finished = false;
  running = false;
  playhead: number;

  wrong = 0;
  judged = 0;
  hits = 0;
  clean = 0;
  passClean = 0;
  lastPassClean: number | null = null;
  lastOffsetMs: number | null = null;
  results: StepResult[] = [];

  private down = new Set<number>();
  private latched = new Set<number>();
  private dirty = false;
  private startMs = 0;
  private lastBeat: number | null = null;

  constructor(readonly exercise: Exercise, opts: RunOptions) {
    let t = 0;
    this.starts = exercise.steps.map((s) => { const at = t; t += s.dur; return at; });
    this.total = t;
    this.mode = opts.mode;
    this.bpm = opts.bpm;
    this.loop = opts.loop;
    this.countIn = opts.countIn ?? 4;
    this.playhead = this.mode === 'tempo' ? -this.countIn : 0;
  }

  get beatMs(): number { return 60000 / this.bpm; }
  /** Beat at which the current step is due. */
  get due(): number { return this.base + this.starts[this.step]; }
  /** Where the waterfall should sit in wait mode. */
  get restPlayhead(): number { return this.base + (this.finished ? this.total : this.starts[this.step]); }
  get targets(): number[] { return this.finished ? [] : this.exercise.steps[this.step].expect.map((n) => n.midi); }
  get averageOffsetMs(): number {
    const t = this.results.filter((r) => r.timingMs != null).map((r) => Math.abs(r.timingMs!));
    return t.length ? t.reduce((a, b) => a + b, 0) / t.length : 0;
  }
  isHeld(midi: number): boolean { return this.down.has(midi) || this.latched.has(midi); }

  /** Tempo mode: begin the count-in. */
  start(nowMs: number): void {
    this.running = true;
    this.startMs = nowMs;
    this.lastBeat = null;
    this.playhead = -this.countIn;
  }

  private get live(): boolean {
    return !this.finished && (this.mode === 'wait' || (this.running && this.playhead >= this.due - EARLY_WINDOW));
  }

  /**
   * A key went down. `latch` keeps a correct note counted after release (mouse input,
   * where a chord cannot be held); it only applies in wait mode.
   */
  noteOn(midi: number, nowMs: number, latch = false): RunEvent[] {
    if (!latch) this.down.add(midi);
    if (this.finished) return [];
    if (this.mode === 'tempo' && this.running) this.playhead = (nowMs - this.startMs) / this.beatMs - this.countIn;
    if (this.targets.includes(midi)) {
      if (latch && this.mode === 'wait') this.latched.add(midi);
      return this.evaluate();
    }
    if (!this.live) return [];
    this.wrong++;
    this.dirty = true;
    return [{ type: 'wrong', midi }];
  }

  noteOff(midi: number): void { this.down.delete(midi); }

  /** Advance the clock. Call every animation frame; returns beats crossed and any missed steps. */
  tick(nowMs: number): RunEvent[] {
    if (this.mode !== 'tempo' || !this.running) return [];
    const events: RunEvent[] = [];
    this.playhead = (nowMs - this.startMs) / this.beatMs - this.countIn;
    const beat = Math.floor(this.playhead);
    if (beat !== this.lastBeat) {
      this.lastBeat = beat;
      events.push({ type: 'beat', beat, accent: ((beat % 4) + 4) % 4 === 0 });
    }
    events.push(...this.evaluate());
    while (!this.finished && this.running && this.playhead > this.due + LATE_WINDOW) events.push(...this.judge('miss'));
    return events;
  }

  private evaluate(): RunEvent[] {
    if (!this.live || !this.targets.every((m) => this.isHeld(m))) return [];
    return this.judge('hit', this.mode === 'tempo' ? (this.playhead - this.due) * this.beatMs : undefined);
  }

  private judge(status: StepStatus, timingMs?: number): RunEvent[] {
    const steps = this.exercise.steps, i = this.step;
    const result: StepResult = { stepIndex: i, pass: this.pass, status, clean: status === 'hit' && !this.dirty, timingMs, fingerCheck: 'unknown' };
    const events: RunEvent[] = [{ type: 'step', result, notes: steps[i].expect.map((n) => n.midi) }];
    this.results.push(result);
    this.status[i] = status;
    this.lastOffsetMs = timingMs ?? null;
    this.judged++;
    if (status === 'hit') this.hits++;
    if (result.clean) { this.clean++; this.passClean++; }
    this.latched.clear();
    this.dirty = false;
    if (i + 1 < steps.length) this.step++;
    else if (this.loop) {
      events.push({ type: 'pass', pass: this.pass, clean: this.passClean });
      this.lastPassClean = this.passClean;
      this.passClean = 0;
      this.pass++;
      this.base += this.total;
      this.step = 0;
      this.status = [];
    } else {
      this.finished = true;
      this.running = false;
      events.push({ type: 'finish' });
    }
    return events;
  }
}
