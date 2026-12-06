import { describe, expect, it, vi } from 'vitest';
import { Voices } from './voices';

/** Just enough of the Web Audio API to watch what Voices asks for. */
function fakeVoice() {
  const gain = { value: 1, cancelScheduledValues: vi.fn(), setValueAtTime: vi.fn(), setTargetAtTime: vi.fn() };
  const source = { stop: vi.fn() };
  return { voice: { amp: { gain } as unknown as GainNode, level: 1, sources: [source as unknown as AudioScheduledSourceNode] }, gain, source };
}

describe('Voices', () => {
  it('releases at a later time, and allOff cuts a release that has not started yet', () => {
    const ctx = { currentTime: 10 };
    const v = new Voices(ctx as BaseAudioContext);
    const a = fakeVoice();
    v.add(60, a.voice);
    v.release(60, 0.5, 10.4);                                // fade from 10.4
    expect(a.gain.setValueAtTime).toHaveBeenLastCalledWith(1, 10.4);
    expect(a.source.stop).toHaveBeenLastCalledWith(10.4 + 0.5 + 0.05);
    expect(v.keys).toEqual([]);
    v.releaseAll(0.05);                                      // stopping at 10: do not let it ring on until 10.4
    expect(a.gain.cancelScheduledValues).toHaveBeenLastCalledWith(10);
    expect(a.source.stop).toHaveBeenLastCalledWith(10 + 0.05 + 0.05);
  });
  it('leaves a fade that has already begun alone', () => {
    const ctx = { currentTime: 10 };
    const v = new Voices(ctx as BaseAudioContext);
    const a = fakeVoice();
    v.add(60, a.voice);
    v.release(60, 0.5, 10.1);
    ctx.currentTime = 10.2;
    v.releaseAll(0.05);
    expect(a.source.stop).toHaveBeenCalledTimes(1);
  });
  it('acts now for a time that has passed, and silences notes that have not started yet', () => {
    const ctx = { currentTime: 10 };
    const v = new Voices(ctx as BaseAudioContext);
    expect(v.at(9)).toBe(10);
    expect(v.at(11)).toBe(11);
    expect(v.at()).toBe(10);
    const a = fakeVoice();
    v.add(64, a.voice);                                      // say it starts at 10.3
    v.releaseAll(0.05);
    expect(a.source.stop.mock.lastCall![0]).toBeCloseTo(10.1); // stopped before it starts: never heard
    expect(v.keys).toEqual([]);
  });
  it('forgets an ended voice unless its key has a newer one', () => {
    const ctx = { currentTime: 10 };
    const v = new Voices(ctx as BaseAudioContext);
    const a = fakeVoice(), b = fakeVoice();
    v.add(60, a.voice);
    v.add(60, b.voice);
    v.ended(60, a.voice);
    expect(v.keys).toEqual([60]);
    v.ended(60, b.voice);
    expect(v.keys).toEqual([]);
  });
});
