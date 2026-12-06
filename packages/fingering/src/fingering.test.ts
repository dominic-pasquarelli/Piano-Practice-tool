import { describe, expect, it } from 'vitest';
import { type Finger, type FingeredNote, ascendingStepOk, chordFingering, majorScaleFingering, motionBetween, scaleFingering, twoOctaveFingering } from './index';

const R = (midi: number, finger: number): FingeredNote => ({ midi, hand: 'R', finger: finger as FingeredNote['finger'] });
const L = (midi: number, finger: number): FingeredNote => ({ midi, hand: 'L', finger: finger as FingeredNote['finger'] });

describe('tables', () => {
  it('has an 8-note fingering for all 12 major keys and both hands', () => {
    for (let pc = 0; pc < 12; pc++) for (const h of ['L', 'R'] as const) expect(majorScaleFingering(pc, h)).toHaveLength(8);
  });
  it('never puts the thumb on a black key in a major scale', () => {
    const black = [1, 3, 6, 8, 10], steps = [0, 2, 4, 5, 7, 9, 11, 12];
    for (let pc = 0; pc < 12; pc++) for (const h of ['L', 'R'] as const) {
      majorScaleFingering(pc, h)!.forEach((f, i) => { if (f === 1) expect(black).not.toContain((pc + steps[i]) % 12); });
    }
  });
  it('has a harmonic minor fingering for all 12 tonics that never puts the thumb on a black key', () => {
    const black = [1, 3, 6, 8, 10], steps = [0, 2, 3, 5, 7, 8, 11, 12];
    for (let pc = 0; pc < 12; pc++) for (const h of ['L', 'R'] as const) {
      const f = scaleFingering('harmonicMinor', pc, h)!;
      expect(f).toHaveLength(8);
      f.forEach((x, i) => { if (x === 1) expect(black, `pc ${pc} ${h} note ${i}`).not.toContain((pc + steps[i]) % 12); });
    }
  });
  it('fingers four-note chords so a second at the edge takes neighbouring fingers', () => {
    expect(chordFingering('R', 0, 4, [60, 64, 67, 71])).toEqual([1, 2, 3, 5]);   // Cmaj7
    expect(chordFingering('R', 1, 4, [64, 67, 71, 72])).toEqual([1, 2, 4, 5]);   // Cmaj7/E
    expect(chordFingering('L', 3, 4, [47, 48, 52, 55])).toEqual([5, 4, 2, 1]);   // Cmaj7/B
    expect(chordFingering('L', 2, 4, [50, 53, 55, 59])).toEqual([5, 3, 2, 1]);   // G7/D
  });
  it('gives standard triad fingerings', () => {
    expect(chordFingering('R', 1)).toEqual([1, 2, 5]);
    expect(chordFingering('L', 2)).toEqual([5, 2, 1]);
  });
});

describe('checked against published fingerings (docs/06-research.md)', () => {
  const f = (s: string): Finger[] => [...s].map((d) => Number(d) as Finger);
  const two = (kind: 'major' | 'harmonicMinor', pc: number, h: 'L' | 'R'): string => twoOctaveFingering(scaleFingering(kind, pc, h)!, h).join('');
  it('fingers G♯ harmonic minor like C♯ in the left hand, and B♭ minor like B♭ major in the right', () => {
    expect(scaleFingering('harmonicMinor', 8, 'L')!.join('')).toBe('32143213');
    expect(scaleFingering('harmonicMinor', 10, 'R')!.join('')).toBe('41231234');
  });
  it('gives the published two-octave fingerings', () => {
    expect(two('major', 0, 'R')).toBe('123123412312345');
    expect(two('major', 5, 'R')).toBe('123412312341234');
    expect(two('major', 10, 'R')).toBe('412312341231234');
    expect(two('major', 10, 'L')).toBe('321432132143213');
    expect(two('major', 3, 'R')).toBe('312341231234123');
    expect(two('harmonicMinor', 1, 'R')).toBe('341231234123123');
    expect(two('harmonicMinor', 1, 'L')).toBe('321432132143213');
    expect(two('harmonicMinor', 8, 'L')).toBe('321432132143213');
    expect(two('harmonicMinor', 10, 'R')).toBe('412312341231234');
  });
  it('takes the top finger for the middle tonic when the first finger only starts the scale', () => {
    expect(twoOctaveFingering(f('21231234'), 'R').join('')).toBe('212312341231234');
  });
  it('never asks for an awkward finger change in any one- or two-octave scale', () => {
    for (const kind of ['major', 'harmonicMinor'] as const) for (let pc = 0; pc < 12; pc++) for (const h of ['L', 'R'] as const) {
      const fs = twoOctaveFingering(scaleFingering(kind, pc, h)!, h);
      fs.slice(1).forEach((b, i) => expect(ascendingStepOk(fs[i], b, h), `${kind} ${pc} ${h} note ${i + 1}: ${fs.join('')}`).toBe(true));
    }
  });
});

describe('motion', () => {
  it('detects thumb under and cross over for the right hand', () => {
    expect(motionBetween([R(64, 3)], [R(65, 1)])[0].gesture).toBe('thumb-under');
    expect(motionBetween([R(65, 1)], [R(64, 3)])[0].gesture).toBe('cross-over');
    expect(motionBetween([R(62, 2)], [R(64, 3)])[0].gesture).toBeUndefined();
  });
  it('mirrors gestures for the left hand', () => {
    expect(motionBetween([L(55, 1)], [L(57, 3)])[0].gesture).toBe('cross-over');
    expect(motionBetween([L(57, 3)], [L(55, 1)])[0].gesture).toBe('thumb-under');
  });
  it('describes chord changes finger by finger', () => {
    const m = motionBetween([R(60, 1), R(64, 3), R(67, 5)], [R(59, 1), R(62, 2), R(67, 5)])[0];
    expect(m.fingers).toEqual({ 1: 'left', 2: 'place', 5: 'hold', 3: 'lift' });
  });
  it('reports a whole-hand shift', () => {
    const m = motionBetween([R(60, 1), R(64, 3), R(67, 5)], [R(62, 1), R(65, 3), R(69, 5)])[0];
    expect([m.gesture, m.direction]).toEqual(['shift', 'right']);
  });
  it('returns one entry per hand in use', () => {
    expect(motionBetween(null, [L(48, 5), R(60, 1)]).map((m) => m.hand)).toEqual(['L', 'R']);
  });
});
