import { describe, expect, it, vi } from 'vitest';
import { SampledPiano, UPRIGHT_KW, loadSamples, playbackRate, regionFor, velocityCutoff, velocityGain } from './sampler';

/** Just enough of the Web Audio API to watch what the sampler asks for. */
function fakeContext() {
  const param = (value: number) => ({ value, cancelScheduledValues: vi.fn(), setValueAtTime: vi.fn(), setTargetAtTime: vi.fn() });
  const node = <T extends object>(extra: T) => ({ ...extra, connect: (n: unknown) => n });
  const sources: { buffer: unknown; playbackRate: { value: number }; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; onended: (() => void) | null }[] = [];
  const ctx = {
    currentTime: 1,
    createBufferSource: () => { const s = node({ buffer: null, playbackRate: param(1), start: vi.fn(), stop: vi.fn(), onended: null }); sources.push(s); return s; },
    createBiquadFilter: () => node({ type: '', frequency: param(0) }),
    createGain: () => node({ gain: param(1) }),
    decodeAudioData: async (b: ArrayBuffer) => ({ name: new TextDecoder().decode(b) }),
  };
  return { ctx: ctx as unknown as BaseAudioContext, sources };
}

describe('sample regions', () => {
  it('cover every key of an 88-key piano exactly once, each around its own root', () => {
    for (let m = 21; m <= 108; m++) expect(UPRIGHT_KW.regions.filter((r) => m >= r.lo && m <= r.hi), String(m)).toHaveLength(1);
    for (const r of UPRIGHT_KW.regions) {
      expect(r.root).toBeGreaterThanOrEqual(r.lo);
      expect(r.root).toBeLessThanOrEqual(r.hi);
      expect(r.file).not.toContain('#');                        // '#' would end a URL
    }
  });
  it('picks the nearest recording and stretches it by at most a minor second either way in the 49 keys', () => {
    expect(regionFor(UPRIGHT_KW, 60).file).toBe('C4.ogg');
    expect(regionFor(UPRIGHT_KW, 62).file).toBe('Ds4.ogg');
    expect(regionFor(UPRIGHT_KW, 10).file).toBe('C1.ogg');
    expect(regionFor(UPRIGHT_KW, 120).file).toBe('B7.ogg');
    for (let m = 36; m <= 84; m++) expect(Math.abs(m - regionFor(UPRIGHT_KW, m).root), String(m)).toBeLessThanOrEqual(2);
  });
  it('plays a sample faster to go up and slower to go down', () => {
    expect(playbackRate(60, 60)).toBe(1);
    expect(playbackRate(72, 60)).toBeCloseTo(2);
    expect(playbackRate(58, 60)).toBeCloseTo(0.8909, 4);
  });
  it('makes soft notes quieter and darker', () => {
    expect(velocityGain(0.2)).toBeLessThan(velocityGain(0.8));
    expect(velocityGain(1)).toBeCloseTo(1);
    expect(velocityCutoff(0.2)).toBeLessThan(velocityCutoff(0.8));
  });
});

describe('SampledPiano', () => {
  it('loads each file once and plays the right one at the right speed', async () => {
    const { ctx, sources } = fakeContext();
    const load = vi.fn(async (f: string) => new TextEncoder().encode(f).buffer as ArrayBuffer);
    const buffers = await loadSamples(ctx, UPRIGHT_KW, load);
    expect(load).toHaveBeenCalledTimes(26);
    const piano = new SampledPiano(ctx, {} as AudioNode, UPRIGHT_KW, buffers);
    piano.noteOn(61, 0.7);                                          // C♯4 from the C4 sample
    expect(sources[0].buffer).toEqual({ name: 'C4.ogg' });
    expect(sources[0].playbackRate.value).toBeCloseTo(playbackRate(61, 60));
    expect(piano.sounding).toEqual([61]);
    piano.noteOff(61);
    expect(sources[0].stop).toHaveBeenCalledWith(1 + UPRIGHT_KW.release + 0.05);
    expect(piano.sounding).toEqual([]);
  });
  it('restarts a repeated note and silences everything on allOff', async () => {
    const { ctx, sources } = fakeContext();
    const buffers = await loadSamples(ctx, UPRIGHT_KW, async (f) => new TextEncoder().encode(f).buffer as ArrayBuffer);
    const piano = new SampledPiano(ctx, {} as AudioNode, UPRIGHT_KW, buffers);
    piano.noteOn(60, 0.5);
    piano.noteOn(60, 0.5);
    expect(sources[0].stop).toHaveBeenCalled();
    piano.noteOn(64, 0.5);
    piano.allOff();
    expect(piano.sounding).toEqual([]);
  });
  it('rejects if a file cannot be fetched, so the caller can keep the synth', async () => {
    const { ctx } = fakeContext();
    await expect(loadSamples(ctx, UPRIGHT_KW, async () => { throw new Error('404'); })).rejects.toThrow('404');
  });
});
