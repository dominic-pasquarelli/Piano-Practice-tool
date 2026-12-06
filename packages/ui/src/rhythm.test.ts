import { describe, expect, it } from 'vitest';
import type { Step } from '@ppt/exercise-engine';
import { spellMidi } from '@ppt/theory';
import { barStarts, beamPairs, beatStarts, noteValue, silentBars } from './rhythm';
import { describeStaff } from './staffText';

describe('writing note lengths', () => {
  it('finds where each note starts and where bars begin', () => {
    const durs = [1, 1, 2, 0.5, 0.5, 1, 2, 4];
    expect(beatStarts(durs)).toEqual([0, 1, 2, 4, 4.5, 5, 6, 8]);
    expect([...barStarts(durs, 4)]).toEqual([3, 7]);
    expect([...barStarts([3, 1, 2, 3], 3)]).toEqual([1, 3]);                    // 3/4: a bar line before notes 2 and 4
  });

  it('gives each length its notehead, stem, dot and flag', () => {
    expect(noteValue(4)).toEqual({ open: true, stem: false, dotted: false, flag: false });
    expect(noteValue(3)).toEqual({ open: true, stem: true, dotted: true, flag: false });
    expect(noteValue(2)).toEqual({ open: true, stem: true, dotted: false, flag: false });
    expect(noteValue(1)).toEqual({ open: false, stem: true, dotted: false, flag: false });
    expect(noteValue(0.5)).toEqual({ open: false, stem: true, dotted: false, flag: true });
  });

  it('beams pairs of eighth notes that fill a beat, and not a pair across one', () => {
    expect(beamPairs([0.5, 0.5, 1, 0.5, 0.5, 0.5, 0.5])).toEqual([0, 3, 5]);
    expect(beamPairs([1.5, 0.5, 0.5, 1.5])).toEqual([]);                          // the eighths sit across beats
  });

  it('says the time signature to screen readers', () => {
    const step: Step = { expect: [{ midi: 60, hand: 'R', finger: 1, spelling: spellMidi(60) }], dur: 1, label: 'C' };
    expect(describeStaff({ steps: [step], status: [], current: null, signature: { accidental: 0, count: 0 }, first: 0, count: 1, meter: 3 }))
      .toMatch(/^Treble staff, no key signature, 3\/4 time\. 1 step: /);
  });
});

describe('rests', () => {
  it('finds the bars a hand plays nothing in, for a whole-bar rest', () => {
    const durs = [1, 1, 2, 2, 2, 4, 1, 1, 1, 1];                                 // four bars of 4/4
    const rightPlays = [true, true, true, false, false, false, true, true, true, true];
    expect(silentBars(rightPlays, durs, 4)).toEqual([[3, 5], [5, 6]]);
    expect(silentBars(rightPlays.map((p) => !p), durs, 4)).toEqual([[0, 3], [6, 10]]);
    expect(silentBars(durs.map(() => true), durs, 4)).toEqual([]);
  });
});
