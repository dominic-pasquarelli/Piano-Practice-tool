import { describe, expect, it } from 'vitest';
import { secondOffsets, signaturePositions } from './Staff';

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

describe('signaturePositions', () => {
  it('places sharps F C G D on the treble staff, and two steps lower on the bass staff', () => {
    expect(signaturePositions({ accidental: 1, count: 4 }, 'R')).toEqual([8, 5, 9, 6]);
    expect(signaturePositions({ accidental: 1, count: 4 }, 'L')).toEqual([6, 3, 7, 4]);
  });
  it('places flats B E A on the treble staff, and nothing for C major', () => {
    expect(signaturePositions({ accidental: -1, count: 3 }, 'R')).toEqual([4, 7, 3]);
    expect(signaturePositions({ accidental: 0, count: 0 }, 'R')).toEqual([]);
  });
});
