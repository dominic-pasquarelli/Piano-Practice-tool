import { describe, expect, it } from 'vitest';
import { secondOffsets } from './Staff';

describe('secondOffsets', () => {
  it('leaves chords without seconds in one column', () => {
    expect(secondOffsets([0, 2, 4], true)).toEqual([0, 0, 0]);
  });
  it('moves the upper note of a second right when the stem is up', () => {
    expect(secondOffsets([0, 2, 3, 5], true)).toEqual([0, 0, 11, 0]);          // D F G B
  });
  it('moves the lower note of a second left when the stem is down', () => {
    expect(secondOffsets([6, 8, 9, 11], false)).toEqual([0, -11, 0, 0]);
  });
  it('alternates through a cluster', () => {
    expect(secondOffsets([0, 1, 2], true)).toEqual([0, 11, 0]);
  });
});
