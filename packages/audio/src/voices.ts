/** One sounding note: the gain that fades it out, its level, and the sources to stop once it is silent. */
export interface Voice {
  amp: GainNode;
  level: number;
  sources: AudioScheduledSourceNode[];
}

/** Fade a voice out from `at`, taking about `seconds`, then stop its sources. */
export function fadeOut(v: Voice, at: number, seconds: number): void {
  const g = v.amp.gain;
  g.cancelScheduledValues(at);
  g.setValueAtTime(v.level, at);
  g.setTargetAtTime(0, at, seconds / 5);                    // about 99% quieter after `seconds`
  v.sources.forEach((s) => s.stop(at + seconds + 0.05));
}

/**
 * The voices of an instrument, by key. Notes can start and stop at a later time (look-ahead scheduling),
 * so a key's voice may not be sounding yet, and a released voice may not have started fading yet:
 * `releaseAll` cuts those short too, so stopping leaves nothing scheduled behind.
 * Calls for one key must come in time order.
 */
export class Voices {
  private held = new Map<number, Voice>();
  /** Released voices whose fade starts later, with when it starts. */
  private later = new Map<Voice, number>();

  constructor(private ctx: BaseAudioContext) {}

  /** A time to act at: `when` if given and not past, otherwise now. */
  at(when?: number): number { return Math.max(when ?? 0, this.ctx.currentTime); }

  /** A key's new voice. Release the old one first. */
  add(midi: number, v: Voice): void { this.held.set(midi, v); }

  /** Forget a voice that has ended by itself, unless its key has a newer one. */
  ended(midi: number, v: Voice): void {
    if (this.held.get(midi) === v) this.held.delete(midi);
    this.later.delete(v);
  }

  /** Release a key's voice at a time, fading over `seconds`. */
  release(midi: number, seconds: number, when?: number): void {
    const v = this.held.get(midi);
    if (!v) return;
    this.held.delete(midi);
    const t = this.at(when);
    fadeOut(v, t, seconds);
    this.prune();
    if (t > this.ctx.currentTime) this.later.set(v, t);
  }

  /** Release everything now, including voices released for later and voices that have not started yet. */
  releaseAll(seconds: number): void {
    const now = this.ctx.currentTime;
    this.prune();
    for (const v of this.later.keys()) fadeOut(v, now, seconds);
    this.later.clear();
    [...this.held.keys()].forEach((m) => this.release(m, seconds));
  }

  /** Keys with a voice, sounding or about to. */
  get keys(): number[] { return [...this.held.keys()]; }

  private prune(): void {
    const now = this.ctx.currentTime;
    for (const [v, t] of this.later) if (t <= now) this.later.delete(v);
  }
}
