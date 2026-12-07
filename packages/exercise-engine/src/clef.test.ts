import { describe, expect, it } from 'vitest';
import { clefOf } from './types';

describe('clefOf', () => {
  it('gives the right hand the treble clef and the left the bass, unless a hand has its own', () => {
    expect([clefOf('R'), clefOf('L')]).toEqual(['treble', 'bass']);
    expect([clefOf('R', { L: 'treble' }), clefOf('L', { L: 'treble' })]).toEqual(['treble', 'treble']);
  });
});
