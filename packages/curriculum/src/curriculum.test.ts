import { describe, expect, it } from 'vitest';
import { MAJOR_KEYS } from '@ppt/theory';
import { DRILLS, drillById, expand } from './index';

const get = (id: string) => drillById(id)!;
const midis = (id: string, key: string, hand: 'L' | 'R' | 'B') => expand(get(id), key, hand).steps.map((s) => s.expect.map((n) => n.midi));
const fingers = (id: string, key: string, hand: 'L' | 'R' | 'B') => expand(get(id), key, hand).steps.map((s) => s.expect.map((n) => n.finger).join('')).join(' ');

describe('expand', () => {
  it('builds the C major scale for the right hand', () => {
    const ex = expand(get('scale.up'), 'C', 'R');
    expect(ex.steps.map((s) => s.expect[0].midi)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(fingers('scale.up', 'C', 'R')).toBe('1 2 3 1 2 3 4 5');
    expect(ex.title).toBe('C major scale, up');
  });
  it('mirrors a scale going down and pairs hands an octave apart', () => {
    expect(fingers('scale.updown', 'C', 'L')).toBe('5 4 3 2 1 3 2 1 2 3 1 2 3 4 5');
    expect(midis('scale.up', 'G', 'B')[0]).toEqual([55, 67]);
  });
  it('spells notes in the key', () => {
    const ex = expand(get('scale.up'), 'Eb', 'R');
    expect(ex.steps.map((s) => s.label).join(' ')).toBe('E♭ F G A♭ B♭ C D E♭');
    expect(expand(get('five.minor'), 'C', 'R').steps.slice(0, 5).map((s) => s.label).join(' ')).toBe('C D E♭ F G');
  });
  it('voice-leads I-V-vi-IV in C like the mockup', () => {
    const ex = expand(get('prog.1564'), 'C', 'R');
    expect(ex.steps.map((s) => s.label)).toEqual(['C', 'G/B', 'Am/C', 'F/C']);
    expect(midis('prog.1564', 'C', 'R')).toEqual([[60, 64, 67], [59, 62, 67], [60, 64, 69], [60, 65, 69]]);
    expect(fingers('prog.1564', 'C', 'R')).toBe('135 125 125 135');
    expect(ex.steps[1].detail).toBe('V · first inversion');
  });
  it('adds a left-hand bass note', () => {
    expect(midis('bass.1564', 'C', 'B')[1]).toEqual([43, 59, 62, 67]);
  });
  it('walks the triad inversions', () => {
    expect(midis('triad.I', 'C', 'R')).toEqual([[60, 64, 67], [64, 67, 72], [67, 72, 76], [72, 76, 79]]);
    expect(expand(get('triad.I'), 'C', 'R').steps.map((s) => s.label)).toEqual(['C', 'C/E', 'C/G', 'C']);
  });
  it('every drill expands in every key and hand, within a 49-key range', () => {
    for (const t of DRILLS) for (const key of MAJOR_KEYS) for (const hand of t.hands) {
      const ex = expand(t, key, hand);
      expect(ex.steps.length).toBeGreaterThan(2);
      for (const s of ex.steps) for (const n of s.expect) {
        expect(n.midi, `${ex.id} ${s.label}`).toBeGreaterThanOrEqual(36);
        expect(n.midi, `${ex.id} ${s.label}`).toBeLessThanOrEqual(84);
        expect(n.finger).toBeGreaterThanOrEqual(1);
      }
    }
  });
});
