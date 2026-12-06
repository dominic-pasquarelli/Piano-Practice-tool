import { describe, expect, it } from 'vitest';
import type { ExpectedNote, Step } from '@ppt/exercise-engine';
import { spellMidi } from '@ppt/theory';
import { staffLayout } from './staffLayout';

const FOUR = { top: 4, bottom: 4 } as const, SIX_EIGHT = { top: 6, bottom: 8 } as const;
const note = (midi: number, hand: 'R' | 'L' = 'R', beats?: number): ExpectedNote =>
  ({ midi, hand, finger: 1, spelling: spellMidi(midi), ...(beats ? { beats } : {}) });
const step = (dur: number, ...expect: ExpectedNote[]): Step => ({ expect, dur, label: '' });
/** A one-hand line from lengths. */
const line = (...durs: number[]): Step[] => durs.map((d, i) => step(d, note(60 + i)));

describe('staffLayout', () => {
  it('gives each step a column and puts bar lines where bars start', () => {
    const l = staffLayout(line(1, 1, 2, 4), FOUR);
    expect(l).toMatchObject({ cols: [0, 1, 2, 3], total: 4, bars: [3], rests: [], wholeRests: [], beams: [] });
    expect(l.parts.map((p) => [p.col, p.beats])).toEqual([[0, 1], [1, 1], [2, 2], [3, 4]]);
  });

  it('gives a rest after a note a column of its own', () => {
    const l = staffLayout([step(2, note(60, 'R', 1)), step(2, note(62))], FOUR);
    expect(l).toMatchObject({ cols: [0, 2], total: 3, rests: [{ hand: 'R', col: 1, beats: 1, step: 0 }] });
  });

  it('writes a note held over a bar line as two notes tied, with the bar line between', () => {
    // C D E | F held from beat 4 to 5 | G A: F is a quarter tied to a quarter.
    const l = staffLayout(line(1, 1, 1, 2, 1, 2), FOUR);
    expect(l.cols).toEqual([0, 1, 2, 3, 5, 6]);
    expect(l.bars).toEqual([4]);
    expect(l.parts.filter((p) => p.step === 3)).toEqual([
      { step: 3, hand: 'R', col: 3, beats: 1 },
      { step: 3, hand: 'R', col: 4, beats: 1, tiedFrom: 3 },
    ]);
  });

  it('rests the right hand where only the left hand plays, and ties the right hand over a bar line the left hand starts', () => {
    const together = [
      step(1, note(60), note(48, 'L')), step(1, note(52, 'L')), step(1, note(64, 'R', 2), note(55, 'L')), step(1, note(52, 'L')),
      step(4, note(48, 'L'), note(62, 'R', 4)),
    ];
    expect(staffLayout(together, FOUR).rests).toEqual([{ hand: 'R', col: 1, beats: 1, step: 1 }]);
    // The right hand's G is held from beat 3 over the bar line, where the left hand starts its bar.
    const tied = [step(3, note(64), note(48, 'L', 4)), step(1, note(67, 'R', 2)), step(2, note(55, 'L', 4), note(65)), step(2, note(64))];
    expect(staffLayout(tied, FOUR).parts.filter((p) => p.step === 1)).toEqual([
      { step: 1, hand: 'R', col: 1, beats: 1 },
      { step: 1, hand: 'R', col: 2, beats: 1, tiedFrom: 1 },
    ]);
  });

  it('writes a whole-bar rest for a bar a hand plays nothing in', () => {
    const divided = [step(2, note(60)), step(2, note(62)), step(4, note(48, 'L'))];
    expect(staffLayout(divided, FOUR)).toMatchObject({
      cols: [0, 1, 2], total: 3, rests: [],
      wholeRests: [{ hand: 'R', from: 2, to: 3 }, { hand: 'L', from: 0, to: 2 }],
    });
  });

  it('beams eighth notes a pair to a beat, and in threes to a dotted quarter in 6/8', () => {
    expect(staffLayout(line(0.5, 0.5, 1, 1, 1), FOUR).beams).toEqual([{ hand: 'R', steps: [0, 1] }]);
    expect(staffLayout(line(1.5, 0.5, 0.5, 1.5), FOUR).beams).toEqual([]);      // the eighths sit across beats
    expect(staffLayout(line(0.5, 0.5, 0.5, 1.5), SIX_EIGHT).beams).toEqual([{ hand: 'R', steps: [0, 1, 2] }]);
    expect(staffLayout(line(1, 0.5, 1.5), SIX_EIGHT).beams).toEqual([]);          // quarter and eighth: a flag
  });

  it('without a time signature, one column a step and nothing else', () => {
    expect(staffLayout(line(1, 2, 1))).toMatchObject({ cols: [0, 1, 2], total: 3, bars: [], rests: [] });
  });
});
