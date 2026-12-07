import { describe, expect, it } from 'vitest';
import { TouchLog, judgeTouch } from '@ppt/exercise-engine';
import { drillById, expand, keysOf, lineOf, prerequisites, touchMarks } from './index';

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

  it('are drills on their own unlock line, in three keys, after the scale up and down, saying what they ask', () => {
    for (const id of ['touch.legato', 'touch.accent3', 'touch.swell', 'touch.accent4']) {
      expect(lineOf(get(id)), id).toBe('touch');
      expect(keysOf(get(id)), id).toEqual(['C', 'G', 'F']);
      expect(expand(get(id), 'G', 'R').expression, id).toBeDefined();
    }
    expect(prerequisites({ drill: 'touch.legato', key: 'C', hand: 'R' })).toEqual([{ drill: 'scale.updown', key: 'C', hand: 'R' }]);
    expect(prerequisites({ drill: 'touch.accent3', key: 'C', hand: 'R' })).toEqual([{ drill: 'touch.legato', key: 'C', hand: 'R' }]);
    expect(prerequisites({ drill: 'touch.swell', key: 'C', hand: 'R' })).toEqual([{ drill: 'touch.accent3', key: 'C', hand: 'R' }]);
    expect(expand(get('touch.legato'), 'G', 'L').subtitle).toBe('Left hand · one octave up and down, legato up, staccato down');
    // The scale drills are as they were, and the next playing drill still follows them.
    expect(expand(get('scale.updown'), 'C', 'R').expression).toBeUndefined();
    expect(prerequisites({ drill: 'triad.I', key: 'C', hand: 'R' })).toEqual([{ drill: 'scale.updown', key: 'C', hand: 'R' }]);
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
});
