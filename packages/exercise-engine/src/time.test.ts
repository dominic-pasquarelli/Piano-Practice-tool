import { describe, expect, it } from 'vitest';
import { barBeats, parseTime, pulseOf, timeName } from './time';

describe('time signatures', () => {
  it('give the bar length in quarter beats and what it is counted in', () => {
    expect(['4/4', '3/4', '2/4', '6/8'].map((n) => [barBeats(parseTime(n)), pulseOf(parseTime(n))])).toEqual([[4, 1], [3, 1], [2, 1], [3, 1.5]]);
    expect(timeName({ top: 6, bottom: 8 })).toBe('6/8');
    expect(() => parseTime('5/2')).toThrow();
  });
});
