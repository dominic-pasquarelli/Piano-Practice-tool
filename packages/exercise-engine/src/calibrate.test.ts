import { describe, expect, it } from 'vitest';
import { DrillRun, type Exercise, TapTest, estimateOffset } from './index';

const beats = Array.from({ length: 8 }, (_, i) => 1000 + i * 500);

describe('estimateOffset', () => {
  it('returns the median lateness and how much it varies', () => {
    const taps = beats.map((b, i) => b + 80 + (i % 2 ? 10 : -10));
    expect(estimateOffset(beats, taps, 500)).toEqual({ offsetMs: 80, spreadMs: 10, taps: 8 });
  });
  it('ignores stray taps and second taps on one beat', () => {
    const taps = [...beats.map((b) => b - 30), 1260, 1010];        // one halfway between beats, one double
    expect(estimateOffset(beats, taps, 500)).toMatchObject({ offsetMs: -30, taps: 8 });
  });
  it('gives no estimate from too few taps', () => {
    expect(estimateOffset(beats, beats.slice(0, 5), 500)).toBeNull();
  });
});

describe('TapTest', () => {
  it('clicks through the count-in, collects taps on the beats and finishes', () => {
    const t = new TapTest({ bpm: 120, beats: 8, countIn: 2 });          // 500 ms a beat; first beat to tap at 1000
    t.start(0);
    expect(t.tick(0)).toEqual([{ type: 'beat', beat: -2, accent: true }]);
    t.tap(400);                                                       // count-in: ignored
    for (let k = 0; k < 8; k++) { t.tick(1000 + k * 500); t.tap(1000 + k * 500 + 60); }
    expect(t.tick(4700)).toEqual([]);                                 // last beat 4500; done half a beat later
    expect(t.tick(4800)).toEqual([{ type: 'done' }]);
    expect([t.running, t.done, t.taps.length]).toEqual([false, true, 8]);
    expect(t.result()).toEqual({ offsetMs: 60, spreadMs: 0, taps: 8 });
  });
});

describe('DrillRun timing offset', () => {
  const note = (midi: number) => ({ midi, hand: 'R' as const, finger: 1 as const, spelling: { letter: 0, accidental: 0, octave: 4 } });
  const ex: Exercise = { id: 't', skill: 't', title: 't', subtitle: '', kind: 'sequence', context: [], steps: [{ expect: [note(60)], dur: 1, label: 'a' }, { expect: [note(62)], dur: 1, label: 'b' }] };
  it('judges notes as if played offsetMs earlier, and waits that much longer before a miss', () => {
    const r = new DrillRun(ex, { mode: 'tempo', bpm: 60, loop: false, countIn: 2, offsetMs: 100 });
    r.start(0);
    r.noteOn(60, 2100);
    expect(r.lastOffsetMs).toBeCloseTo(0);
    expect(r.tick(3700).some((e) => e.type === 'step')).toBe(false);   // due 3000 + 600 late window + 100
    expect(r.tick(3750).find((e) => e.type === 'step')).toMatchObject({ result: { status: 'miss' } });
  });
});
