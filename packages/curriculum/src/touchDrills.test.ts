import { describe, expect, it } from 'vitest';
import { TouchLog, judgeTouch } from '@ppt/exercise-engine';
import { drillById, expand, keysOf, lineOf, prerequisites, skillTitle, touchMarks } from './index';

const get = (id: string) => drillById(id)!;
const scale = (hand: 'R' | 'L' | 'B', id = 'scale.updown') => expand(get(id), 'C', hand).steps;

describe('touch drills', () => {
  it('marks a scale legato up to the top and staccato down, the last note held, in each hand', () => {
    expect(touchMarks(scale('R'), 'legatoStaccato')).toEqual({
      dynamics: [], slurs: [{ hand: 'R', from: 0, to: 7 }], hairpins: [], accents: [],
      staccato: [8, 9, 10, 11, 12, 13].map((step) => ({ hand: 'R', step })),
    });
    const both = touchMarks(scale('B'), 'legatoStaccato');
    expect(both.slurs).toEqual([{ hand: 'R', from: 0, to: 7 }, { hand: 'L', from: 0, to: 7 }]);
    expect(both.staccato).toHaveLength(12);
  });

  it('plays forte up to the top and piano down, each half under its own slur', () => {
    const five = expand(get('five.major'), 'C', 'B').steps;
    expect(touchMarks(five, 'terrace')).toEqual({
      dynamics: [{ step: 0, mark: 'f' }, { step: 5, mark: 'p' }],
      slurs: [{ hand: 'R', from: 0, to: 4 }, { hand: 'L', from: 0, to: 4 }, { hand: 'R', from: 5, to: 8 }, { hand: 'L', from: 5, to: 8 }],
      staccato: [], hairpins: [], accents: [],
    });
    // A line that only goes up is forte throughout.
    expect(touchMarks(scale('R', 'scale.up'), 'terrace')).toEqual({
      dynamics: [{ step: 0, mark: 'f' }], slurs: [{ hand: 'R', from: 0, to: 7 }], staccato: [], hairpins: [], accents: [],
    });
  });

  it('puts each broken chord under its own slur, its root accented', () => {
    const broken = touchMarks(expand(get('lh.broken.1451'), 'C', 'L').steps, 'brokenChords');
    expect(broken.slurs).toEqual([0, 4, 8, 12].map((from) => ({ hand: 'L', from, to: from + 3 })));
    expect(broken.accents).toEqual([0, 4, 8, 12].map((step) => ({ hand: 'L', step })));
    expect(broken.dynamics).toEqual([]);
  });

  it('swells over two octaves: the turn at the top, fourteen notes each way', () => {
    const two = touchMarks(scale('R', 'scale2.updown'), 'swell');
    expect(two.dynamics).toEqual([{ step: 0, mark: 'p' }, { step: 14, mark: 'f' }, { step: 28, mark: 'p' }]);
    expect(two.hairpins).toEqual([{ hand: 'R', from: 1, to: 13, kind: 'cresc' }, { hand: 'R', from: 15, to: 27, kind: 'dim' }]);
  });

  it('accents the first of each group of three or four under one slur', () => {
    const three = touchMarks(scale('L'), 'accents3');
    expect(three.slurs).toEqual([{ hand: 'L', from: 0, to: 14 }]);
    expect(three.accents.map((a) => a.step)).toEqual([0, 3, 6, 9, 12]);
    expect(touchMarks(scale('L'), 'accents4').accents.map((a) => a.step)).toEqual([0, 4, 8, 12]);
  });

  it('swells from piano to forte at the top and back, the wedges between the letters, in the right hand', () => {
    expect(touchMarks(scale('B'), 'swell')).toEqual({
      dynamics: [{ step: 0, mark: 'p' }, { step: 7, mark: 'f' }, { step: 14, mark: 'p' }],
      hairpins: [{ hand: 'R', from: 1, to: 6, kind: 'cresc' }, { hand: 'R', from: 8, to: 13, kind: 'dim' }],
      slurs: [], staccato: [], accents: [],
    });
    // A line that only goes up ends at the top: no way back down.
    const up = touchMarks(scale('R', 'scale.up'), 'swell');
    expect(up.dynamics).toEqual([{ step: 0, mark: 'p' }, { step: 7, mark: 'f' }]);
    expect(up.hairpins).toEqual([{ hand: 'R', from: 1, to: 6, kind: 'cresc' }]);
  });

  it('pedal a line of chords legato: pressed with the first, changed as each next one sounds, held to the end', () => {
    const ex = expand(get('touch.pedal'), 'F', 'L');
    expect(ex.title).toBe('I – IV – V – I in F major, legato pedal');
    expect(ex.subtitle).toBe('Left hand · closest voicings, the pedal changed as each chord sounds');
    expect(ex.expression).toEqual({
      dynamics: [], slurs: [], staccato: [], hairpins: [], accents: [],
      pedal: [{ step: 0, mark: 'down' }, { step: 1, mark: 'change' }, { step: 2, mark: 'change' }, { step: 3, mark: 'change' }],
    });
  });

  it('are drills on their own unlock line, in three keys, each after its shape, saying what they ask', () => {
    const ids = ['touch.five.legato', 'touch.five.terrace', 'touch.legato', 'touch.accent3', 'touch.swell', 'touch.accent4', 'touch.broken', 'touch.pedal', 'touch2.accent3', 'touch2.swell'];
    for (const id of ids) {
      expect(lineOf(get(id)), id).toBe('touch');
      expect(keysOf(get(id)), id).toEqual(['C', 'G', 'F']);
      expect(expand(get(id), 'G', get(id).hands[0]).expression, id).toBeDefined();
    }
    const first = (drill: string): { drill: string; key: string; hand: 'R' | 'L' } => ({ drill, key: 'C', hand: get(drill).hands[0] as 'R' | 'L' });
    const needs = (id: string): unknown => prerequisites(first(id));
    // Each shape's touch drills follow the shape itself and the touch drill before them.
    expect(needs('touch.five.legato')).toEqual([first('five.major')]);
    expect(needs('touch.five.terrace')).toEqual([first('touch.five.legato')]);
    expect(needs('touch.legato')).toEqual([first('scale.updown'), first('touch.five.terrace')]);
    expect(needs('touch.accent3')).toEqual([first('touch.legato')]);
    expect(needs('touch.swell')).toEqual([first('touch.accent3')]);
    expect(needs('touch.broken')).toEqual([first('lh.broken.1451'), first('touch.accent4')]);
    expect(needs('touch.pedal')).toEqual([first('prog.1451'), first('touch.swell')]);
    expect(needs('touch2.accent3')).toEqual([first('scale2.updown'), first('touch.accent4')]);
    expect(needs('touch2.swell')).toEqual([first('touch2.accent3')]);
    expect(expand(get('touch.legato'), 'G', 'L').subtitle).toBe('Left hand · one octave, legato up, staccato down');
    expect(expand(get('touch.broken'), 'F', 'L').subtitle).toBe('Left hand · root, fifth, octave, fifth, each chord smooth, its root accented');
    // The plain drills are as they were, and the next playing drill still follows them.
    expect(expand(get('scale.updown'), 'C', 'R').expression).toBeUndefined();
    expect(expand(get('five.major'), 'C', 'R').expression).toBeUndefined();
    expect(prerequisites({ drill: 'triad.mm', key: 'C', hand: 'R' })).toEqual([{ drill: 'scale.updown', key: 'C', hand: 'R' }]);
  });

  it('are named apart from the plain drill, wherever a skill is listed', () => {
    expect(expand(get('touch.accent3'), 'C', 'R').title).toBe('C major scale, up and down, accents in threes');
    expect(expand(get('touch.five.terrace'), 'G', 'B').title).toBe('G major five-finger pattern, forte and piano');
    expect(skillTitle('touch2.swell.F.L')).toBe('F major scale, two octaves, crescendo and diminuendo, left hand');
    expect(skillTitle('touch.broken.C.L')).toBe('Broken chords: I – IV – V – I in C major, roots accented, left hand');
    expect(skillTitle('scale.updown.C.R')).toBe('C major scale, up and down, right hand');
    expect(skillTitle('scale.up.C.R')).toBe('C major scale, up, right hand');
  });

  it('judges a swell played louder to the top and softer down, and not one played flat', () => {
    const ex = expand(get('touch.swell'), 'C', 'R');
    const play = (velocity: (i: number) => number): TouchLog => {
      const log = new TouchLog();
      ex.steps.forEach((s, i) => {
        const m = s.expect[0].midi;
        log.keyDown(m, i * 500, velocity(i));
        log.stepHit(i, [m]);
        log.keyUp(m, i * 500 + 520);
      });
      return log;
    };
    const shaped = judgeTouch(ex, play((i) => 0.3 + 0.08 * (7 - Math.abs(7 - i))).notes, null);
    expect(shaped.hairpins).toEqual({ right: 2, of: 2, missed: [] });
    expect(shaped.dynamics.map((d) => d.ok)).toEqual([true, true]);
    const flat = judgeTouch(ex, play(() => 0.6).notes, null);
    expect(flat.hairpins).toEqual({ right: 0, of: 2, missed: [1, 8] });
    expect(flat.dynamics.map((d) => d.ok)).toEqual([false, false]);
  });

  it('judges forte up and piano down, and the roots of broken chords, only within each slur', () => {
    const played = (id: string, hand: 'R' | 'L', velocity: (i: number) => number) => {
      const ex = expand(get(id), 'C', hand), log = new TouchLog();
      ex.steps.forEach((s, i) => {
        const m = s.expect[0].midi;
        log.keyDown(m, i * 500, velocity(i));
        log.stepHit(i, [m]);
        log.keyUp(m, i * 500 + 520);
      });
      return judgeTouch(ex, log.notes, null);
    };
    expect(played('touch.five.terrace', 'R', (i) => (i < 5 ? 0.8 : 0.35)).dynamics.map((d) => d.ok)).toEqual([true]);
    expect(played('touch.five.terrace', 'R', () => 0.6).dynamics.map((d) => d.ok)).toEqual([false]);
    const roots = played('touch.broken', 'L', (i) => (i % 4 === 0 ? 0.8 : 0.5));
    expect(roots.accents).toEqual({ right: 4, of: 4, missed: [] });
    expect(roots.legato).toEqual({ right: 12, of: 12, missed: [] });   // three joins a chord: none across the move to the next
    expect(played('touch.broken', 'L', () => 0.5).accents.missed).toEqual([0, 4, 8, 12]);
  });
});
