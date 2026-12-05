import { describe, expect, it } from 'vitest';
import { scaleNotes } from '@ppt/theory';
import { keyNamer, toneMarks } from './marks';

describe('keyNamer', () => {
  it('names every key in the key\'s spelling, with the octave where C sits', () => {
    const c = keyNamer(scaleNotes('C'));
    expect([60, 61, 62, 72].map(c)).toEqual(['C4', 'C♯', 'D', 'C5']);
    const eb = keyNamer(scaleNotes('Eb'));
    expect([61, 63, 70].map(eb)).toEqual(['D♭', 'E♭', 'B♭']);
  });
  it('gives the octave B♯ belongs to when C is spelled B♯', () => {
    const cs = keyNamer(scaleNotes('C#', 'harmonicMinor'));
    expect([60, 72].map(cs)).toEqual(['B♯3', 'B♯4']);
  });
});

describe('toneMarks', () => {
  it('marks scale tones small and chord tones large', () => {
    const m = toneMarks([0, 2, 4], [0], { lo: 60, hi: 64 });
    expect(m.get(60)?.strong).toBe(true);
    expect(m.get(62)?.strong).toBeFalsy();
    expect(m.has(61)).toBe(false);
  });
});
