import { describe, expect, it } from 'vitest';
import type { Step } from '@ppt/exercise-engine';
import { spellMidi } from '@ppt/theory';
import { barStarts, beamPairs, beatStarts, noteValue, restValue, silentBars, staffColumns, staffRests } from './rhythm';
import { type StaffText, describeStaff } from './staffText';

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

  const note = (midi: number, hand: 'R' | 'L', beats?: number) => ({ midi, hand, finger: 1 as const, spelling: spellMidi(midi), ...(beats ? { beats } : {}) });

  it('finds a rest after a note written shorter than its step, and not after a note held past it', () => {
    const one = (dur: number, ...expect: ReturnType<typeof note>[]): Step => ({ expect, dur, label: '' });
    expect(staffRests([one(2, note(60, 'R', 1)), one(2, note(62, 'R'))], 4)).toEqual([{ step: 0, hand: 'R', beats: 1, after: true }]);
    // Hands together: the bass is held for the bar (longer than the step), the tune's note is cut short.
    expect(staffRests([one(2, note(48, 'L', 4), note(64, 'R', 1)), one(2, note(62, 'R'))], 4))
      .toEqual([{ step: 0, hand: 'R', beats: 1, after: true }]);
    expect(staffRests([one(1, note(48, 'L', 4), note(64, 'R')), one(3, note(62, 'R'))], 4)).toEqual([]);
  });

  it('finds a hand resting where only the other hand plays, but not where it holds a note or plays nothing all bar', () => {
    const one = (dur: number, ...expect: ReturnType<typeof note>[]): Step => ({ expect, dur, label: '' });
    // Right hand: C quarter, rest, E half. Left hand: a note a beat.
    const together = [one(1, note(60, 'R'), note(48, 'L')), one(1, note(52, 'L')), one(1, note(64, 'R', 2), note(55, 'L')), one(1, note(52, 'L'))];
    expect(staffRests(together, 4)).toEqual([{ step: 1, hand: 'R', beats: 1, after: false }]);
    // A tune between the hands: the left hand's silent bar is a whole-bar rest, not rests at each step.
    const divided = [one(2, note(60, 'R')), one(2, note(62, 'R')), one(4, note(48, 'L'))];
    expect(staffRests(divided, 4)).toEqual([]);
  });

  it('writes each rest length, and gives a rest a column of its own', () => {
    expect(restValue(1)).toEqual({ kind: 'quarter', dotted: false });
    expect(restValue(0.5)).toEqual({ kind: 'eighth', dotted: false });
    expect(restValue(2)).toEqual({ kind: 'half', dotted: false });
    expect(restValue(1.5)).toEqual({ kind: 'quarter', dotted: true });
    expect(staffColumns([false, true, false, true])).toEqual({ cols: [0, 1, 3, 4], total: 6 });
    expect(staffColumns([false, false])).toEqual({ cols: [0, 1], total: 2 });
  });

  it('says where the rests are to screen readers, with a time signature only', () => {
    const steps: Step[] = [
      { expect: [note(60, 'R', 1)], dur: 2, label: 'C' },
      { expect: [note(62, 'R')], dur: 2, label: 'D' },
    ];
    const base: StaffText = { steps, status: [], current: null, signature: { accidental: 0, count: 0 }, first: 0, count: 2 };
    expect(describeStaff({ ...base, meter: 4 })).toMatch(/2 steps: C 4, rest, D 4\.$/);
    expect(describeStaff(base)).toMatch(/2 steps: C 4, D 4\.$/);
    const together: Step[] = [
      { expect: [note(60, 'R'), note(48, 'L')], dur: 1, label: 'C' },
      { expect: [note(52, 'L')], dur: 1, label: 'E' },
      { expect: [note(64, 'R', 2), note(55, 'L')], dur: 1, label: 'E' },
      { expect: [note(52, 'L')], dur: 1, label: 'E' },
    ];
    expect(describeStaff({ ...base, steps: together, count: 4, meter: 4 }))
      .toMatch(/4 steps: chord C 3 C 4, E 3 \(right hand rests\), chord G 3 E 4, E 3\.$/);
  });
});
