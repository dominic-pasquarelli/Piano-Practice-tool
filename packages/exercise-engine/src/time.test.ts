import { describe, expect, it } from 'vitest';
import { barBeats, beatStarts, parseTime, pulseOf, timeName, totalBeats } from './time';

describe('time signatures', () => {
  it('give the bar length in quarter beats and what it is counted in', () => {
    expect(['4/4', '3/4', '2/4', '6/8'].map((n) => [barBeats(parseTime(n)), pulseOf(parseTime(n))])).toEqual([[4, 1], [3, 1], [2, 1], [3, 1.5]]);
    expect(timeName({ top: 6, bottom: 8 })).toBe('6/8');
    expect(() => parseTime('5/2')).toThrow();
  });
});

describe('note lengths', () => {
  it('give where each note starts, and how long they last in all', () => {
    const durs = [1, 1, 2, 0.5, 0.5, 1, 2, 4];
    expect(beatStarts(durs)).toEqual([0, 1, 2, 4, 4.5, 5, 6, 8]);
    expect(totalBeats(durs)).toBe(12);
    expect(beatStarts([])).toEqual([]);
    expect(totalBeats([])).toBe(0);
  });
});
