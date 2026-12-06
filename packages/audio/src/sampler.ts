import type { Instrument } from './index';

/** One recorded note and the keys it is stretched to cover (MIDI note numbers, inclusive). */
export interface SampleRegion {
  lo: number;
  hi: number;
  /** The pitch the sample was recorded at. */
  root: number;
  /** File name, relative to wherever the app serves the set from. */
  file: string;
}

/** A sampled piano: where its notes come from, and who to thank. */
export interface SampleSet {
  id: string;
  name: string;
  /** Who made it, as the app shows it. */
  credit: string;
  licence: string;
  source: string;
  /** Seconds a released note takes to die away. */
  release: number;
  /** Level that brings the set's normalised samples in line with the synth. */
  gain: number;
  regions: SampleRegion[];
}

const kw = (lo: number, hi: number, root: number, file: string): SampleRegion => ({ lo, hi, root, file: `${file}.ogg` });

/**
 * Upright Piano KW (small) from the FreePats project, released under CC0 1.0 (public domain).
 * Regions and release follow the set's own SFZ file; one velocity layer, sampled in minor thirds.
 */
export const UPRIGHT_KW: SampleSet = {
  id: 'upright-kw',
  name: 'Upright Piano KW',
  credit: 'Recorded by Gonzalo and Roberto for the FreePats project from a Kawai upright piano',
  licence: 'CC0 1.0 (public domain)',
  source: 'https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html',
  release: 0.6,
  gain: 0.42,
  regions: [
    kw(21, 26, 24, 'C1'), kw(27, 32, 30, 'Fs1'), kw(33, 36, 35, 'B1'), kw(37, 40, 39, 'Ds2'),
    kw(41, 44, 42, 'Fs2'), kw(45, 48, 47, 'B2'), kw(49, 52, 51, 'Ds3'), kw(53, 55, 54, 'Fs3'),
    kw(56, 58, 57, 'A3'), kw(59, 61, 60, 'C4'), kw(62, 64, 63, 'Ds4'), kw(65, 67, 66, 'Fs4'),
    kw(68, 70, 69, 'A4'), kw(71, 73, 72, 'C5'), kw(74, 76, 75, 'Ds5'), kw(77, 79, 78, 'Fs5'),
    kw(80, 82, 81, 'A5'), kw(83, 85, 84, 'C6'), kw(86, 88, 87, 'Ds6'), kw(89, 91, 90, 'Fs6'),
    kw(92, 94, 93, 'A6'), kw(95, 97, 96, 'C7'), kw(98, 100, 99, 'Ds7'), kw(101, 103, 102, 'Fs7'),
    kw(104, 105, 105, 'A7'), kw(106, 108, 107, 'B7'),
  ],
};

/** The region that plays a key; keys beyond the set use its lowest or highest sample. */
export function regionFor(set: SampleSet, midi: number): SampleRegion {
  const { regions } = set;
  return regions.find((r) => midi >= r.lo && midi <= r.hi) ?? (midi < regions[0].lo ? regions[0] : regions[regions.length - 1]);
}

/** Playback speed that turns a sample recorded at `root` into `midi`. */
export const playbackRate = (midi: number, root: number): number => 2 ** ((midi - root) / 12);

/** Loudness for a velocity (0 to 1). The set has one velocity layer, so soft notes are made quieter... */
export const velocityGain = (velocity: number): number => 0.08 + 0.92 * velocity * velocity;
/** ...and darker, the way a softly struck string sounds. */
export const velocityCutoff = (velocity: number): number => 1200 + 16000 * velocity * velocity;

/** Fetches one file of a set; the app decides where sets are served from. */
export type SampleLoader = (file: string) => Promise<ArrayBuffer>;

/** Fetch and decode every sample of a set. Rejects if any one fails, so the caller can fall back to the synth. */
export async function loadSamples(ctx: BaseAudioContext, set: SampleSet, load: SampleLoader): Promise<Map<string, AudioBuffer>> {
  const files = [...new Set(set.regions.map((r) => r.file))];
  const buffers = await Promise.all(files.map(async (f) => [f, await ctx.decodeAudioData(await load(f))] as const));
  return new Map(buffers);
}

interface SampleVoice {
  src: AudioBufferSourceNode;
  gain: GainNode;
}

/** Plays a sample set. Same `Instrument` contract as the synth, so either can be used anywhere. */
export class SampledPiano implements Instrument {
  private voices = new Map<number, SampleVoice>();
  constructor(private ctx: BaseAudioContext, private out: AudioNode, private set: SampleSet, private buffers: Map<string, AudioBuffer>) {}

  noteOn(midi: number, velocity: number): void {
    this.release(midi, 0.03);
    const region = regionFor(this.set, midi), buffer = this.buffers.get(region.file);
    if (!buffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = playbackRate(midi, region.root);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = velocityCutoff(velocity);
    const gain = this.ctx.createGain();
    gain.gain.value = this.set.gain * velocityGain(velocity);
    src.connect(filter).connect(gain).connect(this.out);
    src.start(t);
    const voice = { src, gain };
    src.onended = () => { if (this.voices.get(midi) === voice) this.voices.delete(midi); };
    this.voices.set(midi, voice);
  }

  noteOff(midi: number): void { this.release(midi, this.set.release); }
  allOff(): void { [...this.voices.keys()].forEach((m) => this.release(m, 0.05)); }

  /** Notes sounding now, for tests. */
  get sounding(): number[] { return [...this.voices.keys()]; }

  private release(midi: number, seconds: number): void {
    const v = this.voices.get(midi);
    if (!v) return;
    this.voices.delete(midi);
    const t = this.ctx.currentTime;
    v.gain.gain.cancelScheduledValues(t);
    v.gain.gain.setValueAtTime(v.gain.gain.value, t);
    v.gain.gain.setTargetAtTime(0, t, seconds / 5);           // about 99% quieter after `seconds`
    v.src.stop(t + seconds + 0.05);
  }
}
