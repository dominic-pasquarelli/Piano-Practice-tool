import { describe, expect, it } from 'vitest';
import { columnPath, gridValues, linePath, niceMax } from './chartScale';

describe('chart scales', () => {
  it('rounds the top of the axis up to a round number close above it', () => {
    expect([0, 0.7, 1, 2.7, 23, 25, 45, 70, 101, 4300].map(niceMax)).toEqual([1, 0.8, 1, 3, 25, 25, 50, 80, 150, 5000]);
  });
  it('spaces the gridlines evenly from zero', () => {
    expect(gridValues(60)).toEqual([0, 30, 60]);
    expect(gridValues(1, 4)).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });
  it('rounds a column only at the top, and no more than it is tall or half as wide', () => {
    expect(columnPath(10, 20, 16, 100)).toBe('M10,100V24Q10,20 14,20H22Q26,20 26,24V100Z');
    expect(columnPath(0, 98, 16, 100)).toBe('M0,100V100Q0,98 2,98H14Q16,98 16,100V100Z');
    expect(columnPath(0, 100, 16, 100)).toBe('');
  });
  it('breaks the line at missing values', () => {
    expect(linePath([{ x: 0, y: 5 }, { x: 10, y: 2.25 }, null, { x: 30, y: 1 }])).toBe('M0,5L10,2.3M30,1');
  });
});
