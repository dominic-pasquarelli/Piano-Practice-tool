import { describe, expect, it } from 'vitest';
import { drillById, expand } from './index';

const ex = (id: string, key: string, hand: 'L' | 'R' | 'B') => expand(drillById(id)!, key, hand);
const labels = (id: string, key: string, hand: 'L' | 'R' | 'B') => ex(id, key, hand).steps.map((s) => s.label).join(' ');
const fingers = (id: string, key: string, hand: 'L' | 'R' | 'B') => ex(id, key, hand).steps.map((s) => s.expect.map((n) => n.finger).join('')).join(' ');
const midis = (id: string, key: string, hand: 'L' | 'R' | 'B') => ex(id, key, hand).steps.map((s) => s.expect.map((n) => n.midi));

describe('harmonic minor scales', () => {
  it('plays the parallel harmonic minor with its fingering', () => {
    expect(ex('minor.up', 'A', 'R').title).toBe('A harmonic minor scale');
    expect(labels('minor.up', 'A', 'R')).toBe('A B C D E F G♯ A');
    expect(labels('minor.up', 'C', 'R')).toBe('C D E♭ F G A♭ B C');
    expect(fingers('minor.up', 'F#', 'R')).toBe('3 4 1 2 3 1 2 3');
  });
  it('uses the easier enharmonic tonic for D♭ and A♭', () => {
    expect(ex('minor.up', 'Db', 'R').title).toBe('C♯ harmonic minor scale');
    expect(labels('minor.up', 'Ab', 'R')).toBe('G♯ A♯ B C♯ D♯ E F𝄪 G♯'.replace('F𝄪', 'F♯♯'));
    expect(ex('five.minor', 'Db', 'R').title).toBe('C♯ minor five-finger pattern');
  });
});

describe('seventh chords', () => {
  it('walks the diatonic sevenths in root position and returns to Imaj7', () => {
    expect(labels('seventh.diatonic', 'C', 'R')).toBe('Cmaj7 Dm7 Em7 Fmaj7 G7 Am7 Bm7♭5 Cmaj7');
    expect(midis('seventh.diatonic', 'C', 'R')[0]).toEqual([60, 64, 67, 71]);
    expect(midis('seventh.diatonic', 'C', 'R')[7]).toEqual([60, 64, 67, 71]);
    expect(fingers('seventh.diatonic', 'C', 'L').split(' ')[0]).toBe('5321');
  });
  it('voice-leads ii7 – V7 – Imaj7 with four-note fingerings', () => {
    const e = ex('prog7.251', 'C', 'R');
    expect(e.steps.map((s) => s.roman)).toEqual(['ii7', 'V7', 'Imaj7']);
    for (const s of e.steps) expect(s.expect).toHaveLength(4);
    expect(e.steps[1].label).toMatch(/^G7/);
  });
});

describe('left-hand patterns', () => {
  it('plays chord roots between F2 and E3 with the fifth finger', () => {
    expect(midis('lh.root.1451', 'C', 'L')).toEqual([[48], [41], [43], [48]]);
    expect(fingers('lh.root.1451', 'C', 'L')).toBe('5 5 5 5');
  });
  it('adds the fifth, or breaks the chord into root, fifth, octave, fifth', () => {
    expect(midis('lh.fifth.1564', 'C', 'L')[2]).toEqual([45, 52]);              // Am: A2 + E3
    expect(midis('lh.broken.1451', 'C', 'L').slice(0, 4).flat()).toEqual([48, 55, 60, 55]);
    expect(fingers('lh.broken.1451', 'C', 'L').split(' ').slice(0, 4).join('')).toBe('5212');
    expect(ex('lh.broken.1451', 'C', 'L').kind).toBe('sequence');
  });
});

describe('key signatures', () => {
  const sig = (id: string, key: string) => expand(drillById(id)!, key, 'R').signature;
  it('writes major drills in their key and minor drills in the relative major', () => {
    expect(sig('scale.up', 'Eb')).toEqual({ accidental: -1, count: 3 });
    expect(sig('minor.up', 'Db')).toEqual({ accidental: 1, count: 4 });      // C♯ minor: E major's four sharps
    expect(sig('minor.up', 'C')).toEqual({ accidental: -1, count: 3 });
    expect(sig('prog.1564', 'C')).toEqual({ accidental: 0, count: 0 });
  });
});
