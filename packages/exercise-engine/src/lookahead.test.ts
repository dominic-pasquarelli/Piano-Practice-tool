import { describe, expect, it } from 'vitest';
import { DrillRun, type Exercise, LOOKAHEAD_MS, LookAhead, LoopClock, TapTest, beatsIn, clicksIn } from './index';

/** Four quarter-note steps: one bar. */
const bar: Exercise = {
  id: 'bar', title: 'bar', hands: ['R'],
  steps: [60, 62, 64, 65].map((midi) => ({ dur: 1, expect: [{ midi, hand: 'R' as const }] })),
} as unknown as Exercise;

describe('LookAhead', () => {
  it('hands out each stretch of beats once, a window ahead of time, with nothing missed or repeated', () => {
    const c = new LoopClock([4], { bpm: 60, countIn: 2 });            // 1 beat = 1000 ms
    c.start(1000);
    const ahead = new LookAhead(-2);
    expect(ahead.next(c, 850)).toBeNull();                             // the window does not reach the start yet
    expect(ahead.next(c, 950)).toEqual({ from: -2, to: -1.95 });       // 50 ms into the window
    expect(ahead.next(c, 950)).toBeNull();                             // nothing new
    const spans = [975, 1000, 1700, 2500, 2501].map((t) => ahead.next(c, t)!);
    for (let i = 1; i < spans.length; i++) expect(spans[i].from).toBe(spans[i - 1].to);
    expect(spans.at(-1)!.to).toBeCloseTo(-2 + (2501 + LOOKAHEAD_MS - 1000) / 1000);
    const beats = [{ from: -2, to: -1.95 }, ...spans].flatMap((s) => beatsIn(s));
    expect(beats).toEqual([-2, -1]);                                    // every whole beat once, up to -0.4
  });
  it('keeps counting in beats across a tempo change', () => {
    const c = new LoopClock([4], { bpm: 60, countIn: 0 });
    c.start(0);
    const ahead = new LookAhead(0);
    ahead.next(c, 1900);                                               // up to beat 2
    c.setBpm(120, 2000);
    expect(ahead.next(c, 2000)).toEqual({ from: 2, to: 2.2 });          // twice as many beats per ms now
  });
  it('can start again', () => {
    const ahead = new LookAhead(3);
    ahead.reset(-4);
    expect(ahead.until).toBe(-4);
  });
});

describe('beatsIn', () => {
  it('lists whole beats from the start of a span up to, not including, its end', () => {
    expect(beatsIn({ from: -4, to: -2 })).toEqual([-4, -3]);
    expect(beatsIn({ from: 0.5, to: 3.5 })).toEqual([1, 2, 3]);
    expect(beatsIn({ from: 1.1, to: 1.9 })).toEqual([]);
  });
  it('lists whole pulses of another length: dotted quarters in 6/8', () => {
    expect(beatsIn({ from: -3, to: 3 }, 1.5)).toEqual([-3, -1.5, 0, 1.5]);
    expect(beatsIn({ from: 0.2, to: 1.6 }, 1.5)).toEqual([1.5]);
  });
  it('lists pulses from a phase: beats half a beat in, after an eighth upbeat', () => {
    expect(beatsIn({ from: -3.5, to: 1 }, 1, 0.5)).toEqual([-3.5, -2.5, -1.5, -0.5, 0.5]);
  });
});

describe('clocks as click tracks', () => {
  it('LoopClock: timeAt is the inverse of playheadAt, and the first beat of each bar is accented', () => {
    const c = new LoopClock([4, 4], { bpm: 120, countIn: 4 });
    c.start(500);
    for (const b of [-4, -1.5, 0, 7.25]) expect(c.playheadAt(c.timeAt(b))).toBeCloseTo(b);
    expect(c.timeAt(0)).toBe(2500);
    expect(clicksIn(c, { from: -4, to: 1 })).toEqual([
      { beat: -4, accent: true }, { beat: -3, accent: false }, { beat: -2, accent: false }, { beat: -1, accent: false }, { beat: 0, accent: true },
    ]);
  });
  it('LoopClock: lists the segments starting in a span, across passes, never in the count-in', () => {
    const c = new LoopClock([4, 2, 2], { bpm: 60, countIn: 4 });
    expect(c.segmentsIn({ from: -4, to: 0 })).toEqual([]);
    expect(c.segmentsIn({ from: -0.1, to: 0.1 })).toEqual([{ index: 0, pass: 0, beat: 0 }]);
    expect(c.segmentsIn({ from: 5, to: 12.5 })).toEqual([{ index: 2, pass: 0, beat: 6 }, { index: 0, pass: 1, beat: 8 }, { index: 1, pass: 1, beat: 12 }]);
    expect(c.segmentsIn({ from: 6.01, to: 7 })).toEqual([]);
  });
  it('LoopClock: a clock started in the future stays at the start of the count-in until then', () => {
    const c = new LoopClock([4], { bpm: 60, countIn: 4 });
    c.start(100);
    expect(c.tick(50)).toEqual([]);
    expect(c.playhead).toBe(-4);
    expect(c.tick(100)).toEqual([{ type: 'beat', beat: -4, accent: true }]);
  });
  it('DrillRun: tempo mode clicks to the end of the pass, or on when looping; wait mode never clicks', () => {
    const run = new DrillRun(bar, { mode: 'tempo', bpm: 60, loop: false });
    run.start(0);
    expect(clicksIn(run, { from: -4, to: 6 }).map((c) => c.beat)).toEqual([-4, -3, -2, -1, 0, 1, 2, 3]);
    expect(run.timeAt(0)).toBe(4000);
    run.loop = true;
    expect(clicksIn(run, { from: 3, to: 6 }).map((c) => `${c.beat}${c.accent ? '>' : ''}`)).toEqual(['3', '4>', '5']);
    expect(new DrillRun(bar, { mode: 'wait', bpm: 60, loop: false }).clickAt(0)).toBeNull();
  });
  it('DrillRun: nothing is judged or counted before a delayed start', () => {
    const run = new DrillRun(bar, { mode: 'tempo', bpm: 60, loop: false });
    run.start(100);
    expect(run.tick(0)).toEqual([]);
    expect(run.playhead).toBe(-4);
  });
  it('TapTest: clicks the count-in and the test beats, nothing after', () => {
    const t = new TapTest({ bpm: 60, beats: 8, countIn: 4 });
    t.start(0);
    expect(clicksIn(t, { from: -6, to: 20 }).map((c) => `${c.beat}${c.accent ? '>' : ''}`)).toEqual(['-4>', '-3', '-2', '-1', '0>', '1', '2', '3', '4>', '5', '6', '7']);
    expect(t.timeAt(0)).toBe(t.beatTimes[0]);
  });
});
