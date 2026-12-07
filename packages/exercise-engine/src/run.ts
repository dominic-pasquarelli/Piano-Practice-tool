import type { Exercise, Mode, RunEvent, StepResult, StepStatus } from './types';
import type { BeatClock } from './lookahead';
import { COMMON_TIME, type TimeSignature, barBeats, beatStarts, pulseOf, totalBeats } from './time';

export interface RunOptions {
  mode: Mode;
  bpm: number;
  loop: boolean;
  /** Beats of count-in before the first step in tempo mode. Default: one bar, or two of 2/4, less an upbeat (`defaultCountIn`). */
  countIn?: number;
  /** Play only steps `from` to `to` (inclusive, 0-based), e.g. to loop one awkward change. */
  range?: { from: number; to: number };
  /** The player's measured latency (see `TapTest`): tempo mode judges notes as if played this many ms earlier. */
  offsetMs?: number;
}

/** Speed up after a run of clean passes: `step` bpm after every `after` clean passes in a row, up to `max`. */
export interface TempoRamp {
  after: number;
  step: number;
  max: number;
}

export const DEFAULT_RAMP: TempoRamp = { after: 3, step: 5, max: 160 };

/** Tempo and clean-pass streak after a pass. A pass that is not clean resets the streak. */
export function rampTempo(bpm: number, streak: number, clean: boolean, ramp: TempoRamp = DEFAULT_RAMP): { bpm: number; streak: number } {
  const run = clean ? streak + 1 : 0;
  if (run < ramp.after || bpm >= ramp.max) return { bpm, streak: run };
  return { bpm: Math.min(ramp.max, bpm + ramp.step), streak: 0 };
}

/**
 * A count-in of whole bars, at least three beats: one bar of 4/4 or 3/4, two bars of 2/4. Music that starts with an
 * upbeat (`pickup` beats before the first bar line) comes in on the beats it fills, so they are not counted, as a
 * teacher counts "1, 2, 3" before an upbeat on 4; a bar more if that would leave fewer than two beats.
 */
export function defaultCountIn(meter: number, pickup = 0): number {
  const count = (meter >= 3 ? meter : 2 * meter) - pickup;
  return count < 2 ? count + meter : count;
}

/** Whether a beat is the first of its bar (beat 0 is), for the accented click. */
export function isDownbeat(beat: number, meter: number): boolean {
  return ((beat % meter) + meter) % meter === 0;
}

/** How early (in beats) a step may be played and still count, and how late before it is a miss. */
export const EARLY_WINDOW = 0.5;
export const LATE_WINDOW = 0.6;

/**
 * One attempt at an exercise: a state machine fed with note events and clock ticks.
 * Pure logic: time is always passed in, nothing here touches the DOM, MIDI or audio.
 *
 * All positions are in beats. Step i of the current pass sits at `base + starts[i]`, so looping is
 * just "advance base by the length of a pass"; the waterfall and the judge share `playhead`.
 * With a range, a pass is steps `first` to `last` and base starts at -starts[first], so the first
 * step played is always due at beat 0.
 */
export class DrillRun implements BeatClock {
  readonly starts: number[];
  /** Length of the whole exercise in beats. */
  readonly total: number;
  readonly countIn: number;
  /** The exercise's time signature, or 4/4. Clicks fall on its pulse and accent the first of each bar. */
  readonly time: TimeSignature;
  /** Beats in a bar. */
  readonly meter: number;
  /** Beats from one click to the next: 1, or 1.5 in 6/8. */
  readonly pulse: number;
  /** Beats before the first bar line of a whole pass (an upbeat): bar lines, so accented clicks, come that much later. */
  readonly pickup: number;
  /** Where clicks fall within a pulse: 0, or part of one after an upbeat of an eighth. */
  readonly phase: number;
  /** First and last step of a pass (the whole exercise unless a range was given). */
  readonly first: number;
  readonly last: number;
  mode: Mode;
  bpm: number;
  loop: boolean;
  offsetMs: number;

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
    const durs = exercise.steps.map((s) => s.dur);
    this.starts = beatStarts(durs);
    this.total = totalBeats(durs);
    this.mode = opts.mode;
    this.bpm = opts.bpm;
    this.loop = opts.loop;
    this.offsetMs = opts.offsetMs ?? 0;
    this.time = exercise.time ?? COMMON_TIME;
    this.meter = barBeats(this.time);
    this.pulse = pulseOf(this.time);
    const n = exercise.steps.length;
    this.first = Math.min(Math.max(opts.range?.from ?? 0, 0), n - 1);
    this.last = Math.min(Math.max(opts.range?.to ?? n - 1, this.first), n - 1);
    // A part looped on its own is counted from its first note.
    this.pickup = this.first === 0 && this.last === n - 1 ? exercise.pickup ?? 0 : 0;
    this.phase = ((this.pickup % this.pulse) + this.pulse) % this.pulse;
    this.countIn = opts.countIn ?? defaultCountIn(this.meter, this.pickup);
    this.playhead = this.mode === 'tempo' ? -this.countIn : 0;
    this.step = this.first;
    this.base = -this.starts[this.first];
  }

  get beatMs(): number { return 60000 / this.bpm; }
  /** Tempo mode: where the playhead is at a time (beats). */
  playheadAt(nowMs: number): number { return (nowMs - this.startMs) / this.beatMs - this.countIn; }
  /** Tempo mode: when a beat falls (ms). */
  timeAt(beat: number): number { return this.startMs + (beat + this.countIn) * this.beatMs; }
  /**
   * Tempo mode clicks every pulse (`pulse`: a beat, or a dotted quarter in 6/8), accenting the first of each bar, until the end of the pass
   * (looping goes on into the next pass). Wait mode has no clicks.
   */
  clickAt(beat: number): { accent: boolean } | null {
    if (this.mode !== 'tempo' || (!this.loop && beat >= this.base + this.starts[this.first] + this.passBeats)) return null;
    return { accent: isDownbeat(beat - this.pickup, this.meter) };
  }
  /** Beats in one pass: the whole exercise, or the range. */
  get passBeats(): number { return this.starts[this.last] + this.exercise.steps[this.last].dur - this.starts[this.first]; }
  /** Steps in one pass. */
  get stepCount(): number { return this.last - this.first + 1; }
  get isRange(): boolean { return this.stepCount < this.exercise.steps.length; }
  /** Beat at which the current step is due. */
  get due(): number { return this.base + this.starts[this.step]; }
  /** Where the waterfall should sit in wait mode. */
  get restPlayhead(): number { return this.base + (this.finished ? this.starts[this.first] + this.passBeats : this.starts[this.step]); }
  get targets(): number[] { return this.finished ? [] : this.exercise.steps[this.step].expect.map((n) => n.midi); }
  get averageOffsetMs(): number {
    const t = this.results.filter((r) => r.timingMs != null).map((r) => Math.abs(r.timingMs!));
    return t.length ? t.reduce((a, b) => a + b, 0) / t.length : 0;
  }
  isHeld(midi: number): boolean { return this.down.has(midi) || this.latched.has(midi); }

  /** Change tempo without a jump: in a running tempo drill the playhead carries on from where it is. */
  setBpm(bpm: number, nowMs: number): void {
    if (this.mode !== 'tempo' || !this.running) { this.bpm = bpm; return; }
    this.playhead = this.playheadAt(nowMs);
    this.bpm = bpm;
    this.startMs = nowMs - (this.playhead + this.countIn) * this.beatMs;
  }

  /** Tempo mode: begin the count-in at `nowMs`, which may be a moment in the future (see START_LEAD_MS). */
  start(nowMs: number): void {
    this.running = true;
    this.startMs = nowMs;
    this.lastBeat = null;
    this.playhead = -this.countIn;
  }

  /** The playhead the judge uses: `playhead` moved back by the player's latency. Beats and the waterfall use `playhead`. */
  private get judgeHead(): number { return this.playhead - this.offsetMs / this.beatMs; }

  private get live(): boolean {
    return !this.finished && (this.mode === 'wait' || (this.running && this.judgeHead >= this.due - EARLY_WINDOW));
  }

  /**
   * A key went down. `latch` keeps a correct note counted after release (mouse input,
   * where a chord cannot be held); it only applies in wait mode.
   */
  noteOn(midi: number, nowMs: number, latch = false): RunEvent[] {
    if (!latch) this.down.add(midi);
    if (this.finished) return [];
    if (this.mode === 'tempo' && this.running) this.playhead = Math.max(this.playheadAt(nowMs), -this.countIn);
    if (this.targets.includes(midi)) {
      if (latch && this.mode === 'wait') this.latched.add(midi);
      return this.evaluate();
    }
    if (!this.live || this.spare(midi)) return [];
    this.wrong++;
    this.dirty = true;
    return [{ type: 'wrong', midi }];
  }

  noteOff(midi: number): void { this.down.delete(midi); }

  /** Whether a key is an ornament's or a grace note's, at the step being played or the one just played: never wrong. */
  private spare(midi: number): boolean {
    const steps = this.exercise.steps, prev = this.step > this.first ? steps[this.step - 1] : undefined;
    return [steps[this.step], prev].some((s) => s?.spare?.includes(midi));
  }

  /** Advance the clock. Call every animation frame; returns beats crossed and any missed steps. Nothing happens before the start time. */
  tick(nowMs: number): RunEvent[] {
    if (this.mode !== 'tempo' || !this.running || this.playheadAt(nowMs) < -this.countIn) return [];
    const events: RunEvent[] = [];
    this.playhead = this.playheadAt(nowMs);
    const beat = Math.floor((this.playhead - this.phase) / this.pulse) * this.pulse + this.phase;
    if (beat !== this.lastBeat) {
      this.lastBeat = beat;
      events.push({ type: 'beat', beat, accent: isDownbeat(beat - this.pickup, this.meter) });
    }
    events.push(...this.evaluate());
    while (!this.finished && this.running && this.judgeHead > this.due + LATE_WINDOW) events.push(...this.judge('miss'));
    return events;
  }

  private evaluate(): RunEvent[] {
    if (!this.live || !this.targets.every((m) => this.isHeld(m))) return [];
    return this.judge('hit', this.mode === 'tempo' ? (this.judgeHead - this.due) * this.beatMs : undefined);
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
    if (i < this.last) this.step++;
    else if (this.loop) {
      events.push({ type: 'pass', pass: this.pass, clean: this.passClean });
      this.lastPassClean = this.passClean;
      this.passClean = 0;
      this.pass++;
      this.base += this.passBeats;
      this.step = this.first;
      this.status = [];
    } else {
      this.finished = true;
      this.running = false;
      events.push({ type: 'finish' });
    }
    return events;
  }
}
