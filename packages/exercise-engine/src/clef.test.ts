import { describe, expect, it } from 'vitest';
import { clefAt, clefOf } from './types';

describe('clefOf', () => {
  it('gives the right hand the treble clef and the left the bass, unless a hand has its own', () => {
    expect([clefOf('R'), clefOf('L')]).toEqual(['treble', 'bass']);
    expect([clefOf('R', { L: 'treble' }), clefOf('L', { L: 'treble' })]).toEqual(['treble', 'treble']);
  });
});

describe('clefAt', () => {
  const changes = [{ hand: 'L', step: 4, clef: 'treble' }, { hand: 'L', step: 9, clef: 'bass' }] as const;
  it('keeps a hand in its own clef until it changes, and in the new one from that step on', () => {
    expect([0, 3, 4, 8, 9, 20].map((s) => clefAt('L', s, undefined, [...changes]))).toEqual(['bass', 'bass', 'treble', 'treble', 'bass', 'bass']);
  });
  it('changes only the hand named, from the clef that hand starts in', () => {
    expect(clefAt('R', 5, undefined, [...changes])).toBe('treble');
    expect(clefAt('L', 2, { L: 'treble' }, [{ hand: 'L', step: 3, clef: 'bass' }])).toBe('treble');
    expect(clefAt('L', 3, { L: 'treble' }, [{ hand: 'L', step: 3, clef: 'bass' }])).toBe('bass');
  });
});
