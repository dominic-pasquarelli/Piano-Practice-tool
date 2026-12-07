/** Sound output. Knows nothing about exercises or UI. */
import { ClockSync } from './clock';
import { type SampleLoader, type SampleSet, SampledPiano, loadSamples } from './sampler';
import { Sustain } from './sustain';
import { Voices } from './voices';

export * from './sampler';
export * from './clock';
export * from './voices';
export * from './sustain';

export interface Instrument {
  /** Start a note. `when` is a time on the AudioContext's clock (seconds); omitted, or past, means now. */
  noteOn(midi: number, velocity: number, when?: number): void;
  /** Release a note, now or at `when`. */
  noteOff(midi: number, when?: number): void;
  /** Silence everything now, including notes scheduled to start or stop later. */
  allOff(): void;
}

const freq = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

/**
 * A small synthesised piano-like voice. Stand-in for a sampled piano: it sits behind
 * `Instrument`, so a sampler can replace it without touching callers.
 */
export class SynthPiano implements Instrument {
  private voices: Voices;
  constructor(private ctx: BaseAudioContext, private out: AudioNode) { this.voices = new Voices(ctx); }

  noteOn(midi: number, velocity: number, when?: number): void {
    const t = this.voices.at(when), f = freq(midi);
    this.voices.release(midi, 0.02, t);
    const env = this.ctx.createGain(), amp = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(12000, f * (3 + velocity * 6)), t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(400, f * 2), t + 1.2);
    const peak = 0.12 + 0.3 * velocity * velocity;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(peak, t + 0.006);
    env.gain.exponentialRampToValueAtTime(peak * 0.35, t + 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 2.5 + (96 - midi) * 0.04);
    const oscs = ([['triangle', 1, 1], ['sine', 2, 0.35], ['sine', 3.01, 0.12]] as const).map(([type, mult, level]) => {
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type; o.frequency.value = f * mult; g.gain.value = level;
      o.connect(g).connect(filter);
      o.start(t); o.stop(t + 8);
      return o;
    });
    filter.connect(env).connect(amp).connect(this.out);
    const voice = { amp, level: 1, sources: oscs };
    oscs[0].onended = () => this.voices.ended(midi, voice);
    this.voices.add(midi, voice);
  }

  noteOff(midi: number, when?: number): void { this.voices.release(midi, 0.18, when); }
  allOff(): void { this.voices.releaseAll(0.05); }
}

/** Volume of each part, 0 to 1. 1 is the designed level, not a maximum to stay under. */
export interface AudioLevels {
  /** Everything. */
  master: number;
  /** Metronome click. */
  click: number;
  /** Jam backing chords. */
  backing: number;
}
export const DEFAULT_LEVELS: AudioLevels = { master: 1, click: 1, backing: 1 };
const BASE = { master: 0.9, click: 0.14, backing: 0.55 };

/** Which piano plays: recorded samples, or the synthesised stand-in. */
export type PianoVoice = 'sampled' | 'synth';
/** Where the samples are: not asked for yet, loading, ready, or failed (the synth plays instead). */
export type SampleStatus = 'off' | 'loading' | 'ready' | 'failed';

/** The player's instrument, the quieter one for accompaniment, and one for the app's own phrases, of one kind. */
interface Voicing { main: Instrument; backing: Instrument; call: Instrument }

/**
 * Owns the AudioContext (created lazily, on the first user gesture), the instruments and the metronome click.
 * The sampled piano loads in the background once the context exists; until it is ready, or if it fails, the synth plays.
 */
export class AudioEngine implements Instrument {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private backingGain: GainNode | null = null;
  private instrument: Instrument | null = null;
  private accompaniment: Instrument | null = null;
  private caller: Instrument | null = null;
  private synth: Voicing | null = null;
  private sampled: Voicing | null = null;
  private samples: { set: SampleSet; load: SampleLoader } | null = null;
  private _voice: PianoVoice = 'synth';
  private _sampleStatus: SampleStatus = 'off';
  private statusListeners = new Set<(s: SampleStatus) => void>();
  private _muted = false;
  private _levels: AudioLevels = { ...DEFAULT_LEVELS };
  private sync = new ClockSync();
  private clicks = new Set<{ o: OscillatorNode; g: GainNode }>();
  /** The sustain pedal, for the notes the player plays (not the backing or the call). */
  private sustain = new Sustain();

  /** A second, quieter voice for accompaniment (Jam backing), so the player's notes never cut its notes off. */
  readonly backing: Instrument = {
    noteOn: (midi, velocity, when) => { this.resume(); this.accompaniment?.noteOn(midi, velocity, when); },
    noteOff: (midi, when) => this.accompaniment?.noteOff(midi, when),
    allOff: () => this.accompaniment?.allOff(),
  };

  /**
   * A voice for phrases the app plays itself (Jam's calls), at the player's level but separate from the
   * player's voice, so a call note and a key the player holds at the same pitch never cut each other off.
   */
  readonly call: Instrument = {
    noteOn: (midi, velocity, when) => { this.resume(); this.caller?.noteOn(midi, velocity, when); },
    noteOff: (midi, when) => this.caller?.noteOff(midi, when),
    allOff: () => this.caller?.allOff(),
  };

  /** Create or resume the context. Must be called from a user gesture at least once. */
  resume(): void {
    if (typeof AudioContext === 'undefined') return;
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      const limiter = this.ctx.createDynamicsCompressor();
      this.master = this.ctx.createGain();
      this.master.connect(limiter).connect(this.ctx.destination);
      this.backingGain = this.ctx.createGain();
      this.backingGain.connect(this.master);
      this.synth = { main: new SynthPiano(this.ctx, this.master), backing: new SynthPiano(this.ctx, this.backingGain), call: new SynthPiano(this.ctx, this.master) };
      this.pickInstruments();
      this.applyLevels();
      if (this._voice === 'sampled') this.loadSampled();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** The sample set to use for the sampled voice, and how to fetch its files. */
  useSamples(set: SampleSet, load: SampleLoader): void {
    this.samples = { set, load };
    if (this._voice === 'sampled') this.loadSampled();
  }
  get sampleSet(): SampleSet | null { return this.samples?.set ?? null; }

  get voice(): PianoVoice { return this._voice; }
  set voice(v: PianoVoice) {
    this._voice = v;
    if (v === 'sampled') this.loadSampled();
    this.pickInstruments();
  }

  get sampleStatus(): SampleStatus { return this._sampleStatus; }
  /** Follow the sample status; the listener is called at once with the current one. */
  onSampleStatus(listener: (s: SampleStatus) => void): () => void {
    this.statusListeners.add(listener);
    listener(this._sampleStatus);
    return () => this.statusListeners.delete(listener);
  }
  private setStatus(s: SampleStatus): void {
    this._sampleStatus = s;
    this.statusListeners.forEach((l) => l(s));
  }

  private loadSampled(): void {
    const { ctx, master, backingGain, samples } = this;
    if (!ctx || !master || !backingGain || !samples || this._sampleStatus === 'loading' || this._sampleStatus === 'ready') return;
    this.setStatus('loading');
    loadSamples(ctx, samples.set, samples.load).then(
      (buffers) => {
        this.sampled = {
          main: new SampledPiano(ctx, master, samples.set, buffers),
          backing: new SampledPiano(ctx, backingGain, samples.set, buffers),
          call: new SampledPiano(ctx, master, samples.set, buffers),
        };
        this.setStatus('ready');
        this.pickInstruments();
      },
      () => this.setStatus('failed'),
    );
  }

  /** Point the player's, the accompaniment's and the calls' notes at the chosen voice, silencing the one being left. */
  private pickInstruments(): void {
    const use = this._voice === 'sampled' && this.sampled ? this.sampled : this.synth;
    if (!use || use.main === this.instrument) return;
    this.instrument?.allOff();
    this.accompaniment?.allOff();
    this.caller?.allOff();
    this.instrument = use.main;
    this.accompaniment = use.backing;
    this.caller = use.call;
  }

  get muted(): boolean { return this._muted; }
  set muted(m: boolean) {
    this._muted = m;
    this.applyLevels();
  }
  get levels(): AudioLevels { return { ...this._levels }; }
  set levels(l: AudioLevels) {
    this._levels = { ...l };
    this.applyLevels();
  }
  private applyLevels(): void {
    if (this.master) this.master.gain.value = this._muted ? 0 : BASE.master * this._levels.master;
    if (this.backingGain) this.backingGain.gain.value = BASE.backing * this._levels.backing;
  }
  /** Output latency reported by the browser in ms, if known. */
  get latencyMs(): number | null {
    return this.ctx ? Math.round(((this.ctx.baseLatency ?? 0) + (this.ctx.outputLatency ?? 0)) * 1000) : null;
  }

  noteOn(midi: number, velocity: number, when?: number): void { this.resume(); this.sustain.keyDown(midi); this.instrument?.noteOn(midi, velocity, when); }
  noteOff(midi: number, when?: number): void { if (this.sustain.keyUp(midi)) this.instrument?.noteOff(midi, when); }
  allOff(): void { this.sustain.clear(); this.instrument?.allOff(); }
  /** The sustain pedal went down or up: while it is down, the keys let up keep sounding. */
  setSustain(down: boolean): void { this.sustain.setPedal(down).forEach((m) => this.instrument?.noteOff(m)); }

  /**
   * The AudioContext time (seconds) at which a sound is heard at a performance.now() time, for scheduling
   * ahead; undefined before there is a context. Uses the browser's output timestamp where it has one,
   * so the output latency is allowed for: a click scheduled for a beat is heard on that beat.
   */
  timeAt(perfMs: number): number | undefined {
    const ctx = this.ctx;
    if (!ctx) return undefined;
    const ts = typeof ctx.getOutputTimestamp === 'function' ? ctx.getOutputTimestamp() : null;
    if (ts?.contextTime && ts.performanceTime) this.sync.observe(ts.contextTime, ts.performanceTime);
    else this.sync.observe(ctx.currentTime - (ctx.baseLatency ?? 0) - (ctx.outputLatency ?? 0), performance.now());
    return this.sync.toContext(perfMs) ?? undefined;
  }

  /** Metronome click, now or at `when` (AudioContext seconds). */
  click(accent: boolean, when?: number): void {
    const level = BASE.click * this._levels.click;
    if (!this.ctx || !this.master || level < 0.001) return;
    const t = Math.max(when ?? 0, this.ctx.currentTime), o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'square'; o.frequency.value = accent ? 1600 : 1100;
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.07);
    const click = { o, g };
    this.clicks.add(click);
    o.onended = () => this.clicks.delete(click);
  }

  /** Silence clicks scheduled ahead (and any still sounding), e.g. when a drill stops. */
  cancelClicks(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const { o, g } of this.clicks) {
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(0, now);
      o.stop(now);
    }
    this.clicks.clear();
  }
}
