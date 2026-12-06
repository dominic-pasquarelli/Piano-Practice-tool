import { describe, expect, it } from 'vitest';
import { LoopClock, countRhythm, rhythmScore } from './index';

describe('rhythmScore', () => {
  it('matches the same rhythm started at a different time, within a quarter beat', () => {
    expect(rhythmScore([0, 0.5, 1, 2], [4.1, 4.6, 5.05, 6.2])).toEqual({ matched: 4, total: 4, same: true });
  });
  it('counts extra and missing notes against the match', () => {
    expect(rhythmScore([0, 1, 2], [0, 0.5, 1, 1.5, 2])).toEqual({ matched: 3, total: 5, same: false });
    expect(rhythmScore([0, 0.5, 1, 2], [0, 1, 2])).toEqual({ matched: 3, total: 4, same: false });
    expect(rhythmScore([0, 1, 2], [3])).toMatchObject({ same: false });
  });
  it('tells a different rhythm with the same number of notes', () => {
    expect(rhythmScore([0, 0.5, 1, 2], [0, 1, 2, 3]).same).toBe(false);
  });
});

describe('countRhythm', () => {
  it('counts beats and the halves between them', () => {
    expect(countRhythm([0, 0.5, 1, 2])).toBe('1 & 2 3');
    expect(countRhythm([0, 1.5, 2])).toBe('1 2& 3');
    expect(countRhythm([4.5, 5, 6])).toBe('1& 2 3');               // the next bar counts from 1 again
    expect(countRhythm([-0.5, 0.02, 1])).toBe('4& 1 2');           // came in half a beat early
  });
});

describe('LoopClock.playheadAt', () => {
  it('gives the playhead at a time between frames', () => {
    const c = new LoopClock([4, 4], { bpm: 60 });
    c.start(1000);
    expect(c.playheadAt(1000)).toBe(-4);
    expect(c.playheadAt(6500)).toBe(1.5);
  });
});
