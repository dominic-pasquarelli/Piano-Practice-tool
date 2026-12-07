import { describe, expect, it } from 'vitest';
import { barBeats, beatStarts, isTriplet, parseTime, pulseOf, shownLength, timeName, totalBeats, writable, writtenLengths } from './time';

describe('time signatures', () => {
  it('give the bar length in quarter beats and what it is counted in', () => {
    expect(['4/4', '3/4', '2/4', '6/8', '2/2'].map((n) => [barBeats(parseTime(n)), pulseOf(parseTime(n))])).toEqual([[4, 1], [3, 1], [2, 1], [3, 1.5], [4, 2]]);
    expect(timeName({ top: 6, bottom: 8 })).toBe('6/8');
    expect(() => parseTime('5/16')).toThrow();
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

describe('written lengths', () => {
  it('knows which lengths are one written note, and which need a tie', () => {
    expect([4, 3, 2, 1.5, 1, 0.75, 0.5, 0.25].every(writable)).toBe(true);
    expect([2.5, 3.5, 1.25, 0.375, 5].some(writable)).toBe(false);
  });
  it('splits a length into written ones, longest first', () => {
    expect(writtenLengths(2.5)).toEqual([2, 0.5]);
    expect(writtenLengths(3.5)).toEqual([3, 0.5]);
    expect(writtenLengths(1.25)).toEqual([1, 0.25]);
    expect(writtenLengths(1)).toEqual([1]);
    expect(writtenLengths(0.375)).toBeNull();
  });
  it('writes a triplet\'s note as one, shown as the plain length half as long again', () => {
    expect(writtenLengths(1 / 3)).toEqual([1 / 3]);
    expect([2 / 3, 1 / 3, 1 / 6].map(isTriplet)).toEqual([true, true, true]);
    expect(isTriplet(0.5)).toBe(false);
    expect([1 / 3, 2 / 3, 1 / 6, 0.5].map(shownLength)).toEqual([0.5, 1, 0.25, 0.5]);
  });
});
