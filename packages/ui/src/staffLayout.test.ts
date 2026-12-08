import { describe, expect, it } from 'vitest';
import type { ExpectedNote, Step } from '@ppt/exercise-engine';
import { spellMidi } from '@ppt/theory';
import { staffLayout } from './staffLayout';

const FOUR = { top: 4, bottom: 4 } as const, SIX_EIGHT = { top: 6, bottom: 8 } as const, CUT = { top: 2, bottom: 2 } as const;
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

  it('gives each of a hand\'s two voices its own notes, rests and beams, only where it has two', () => {
    const v = (midi: number, voice: 1 | 2, beats?: number): ExpectedNote => ({ ...note(midi, 'L', beats), voice });
    // 3/4: G3 a bar | << r4 D3 2 // B2 2 B2 4 >> | << E3 8 F#3 8 G3 2 // C3 2. >> | a bar's rest
    const steps = [
      step(3, note(55, 'L')),
      step(1, v(47, 2, 2)), step(1, v(50, 1, 2)), step(1, v(47, 2)),
      step(0.5, v(52, 1), v(48, 2, 3)), step(0.5, v(54, 1)), step(2, v(55, 1)),
      step(3),
    ];
    const l = staffLayout(steps, { top: 3, bottom: 4 });
    expect(l.rests).toEqual([{ hand: 'L', voice: 1, col: 1, beats: 1, step: 1 }]);
    expect(l.wholeRests).toEqual([{ hand: 'L', from: 7, to: 8 }]);                 // the hand's one voice again
    expect(l.parts.filter((p) => p.voice).map((p) => [p.step, p.voice, p.beats])).toEqual([
      [2, 1, 2], [4, 1, 0.5], [5, 1, 0.5], [6, 1, 2], [1, 2, 2], [3, 2, 1], [4, 2, 3],
    ]);
    expect(l.beams).toEqual([{ hand: 'L', voice: 1, steps: [4, 5], beats: [0.5, 0.5] }]);
  });

  it('beams eighth notes a pair to a beat, and in threes to a dotted quarter in 6/8', () => {
    expect(staffLayout(line(0.5, 0.5, 1, 1, 1), FOUR).beams).toEqual([{ hand: 'R', steps: [0, 1], beats: [0.5, 0.5] }]);
    expect(staffLayout(line(1.5, 0.5, 0.5, 1.5), FOUR).beams).toEqual([]);      // the eighths sit across beats
    expect(staffLayout(line(0.5, 0.5, 0.5, 1.5), SIX_EIGHT).beams).toEqual([{ hand: 'R', steps: [0, 1, 2], beats: [0.5, 0.5, 0.5] }]);
    expect(staffLayout(line(1, 0.5, 1.5), SIX_EIGHT).beams).toEqual([]);          // quarter and eighth: a flag
  });

  it('beams eighths in cut time by the half note, or by the quarter when they fill only that', () => {
    expect(staffLayout(line(0.5, 0.5, 0.5, 0.5, 2), CUT).beams).toEqual([{ hand: 'R', steps: [0, 1, 2, 3], beats: [0.5, 0.5, 0.5, 0.5] }]);
    expect(staffLayout(line(1, 0.5, 0.5, 1, 1), CUT).beams).toEqual([{ hand: 'R', steps: [1, 2], beats: [0.5, 0.5] }]);
  });

  it('beams sixteenths and dotted eighths with what fills the beat', () => {
    const l = staffLayout(line(0.25, 0.25, 0.25, 0.25, 0.75, 0.25, 0.5, 0.25, 0.25, 1), FOUR);
    expect(l.beams).toEqual([
      { hand: 'R', steps: [0, 1, 2, 3], beats: [0.25, 0.25, 0.25, 0.25] },
      { hand: 'R', steps: [4, 5], beats: [0.75, 0.25] },
      { hand: 'R', steps: [6, 7, 8], beats: [0.5, 0.25, 0.25] },
    ]);
  });

  it('beams the short notes after a rest within a beat, and those before one', () => {
    // r8 G16 C16 | E G C E: Bach's Prelude in C. Then G8 A16 r16.
    const s = [step(0.5), ...[67, 72, 76, 67, 72, 76].map((m) => step(0.25, note(m))), step(0.5, note(67)), step(0.25, note(69)), step(0.25), step(1, note(72))];
    expect(staffLayout(s, FOUR).beams).toEqual([
      { hand: 'R', steps: [1, 2], beats: [0.25, 0.25] },
      { hand: 'R', steps: [3, 4, 5, 6], beats: [0.25, 0.25, 0.25, 0.25] },
      { hand: 'R', steps: [7, 8], beats: [0.5, 0.25] },
    ]);
  });

  it('ties a note where its notation does, when that adds up to its length', () => {
    // r16 E4 8.~ E4 4: the dotted eighth to the beat, then a quarter (not a dotted quarter and a sixteenth).
    const s = (tied: number[]): Step[] => [step(0.25), step(1.75, { ...note(64), tied }), step(2, note(67))];
    expect(staffLayout(s([0.75, 1]), FOUR).parts.filter((p) => p.step === 1).map((p) => [p.col, p.beats, p.tiedFrom])).toEqual([[1, 0.75, undefined], [2, 1, 1]]);
    expect(staffLayout(s([1, 1]), FOUR).parts.filter((p) => p.step === 1).map((p) => [p.col, p.beats, p.tiedFrom])).toEqual([[1, 1.5, undefined], [2, 0.25, 1]]);
  });

  it('groups a triplet\'s three notes under one beam and one 3, against the other hand\'s quarter', () => {
    const third = 1 / 3;
    // 2/4: right hand A B C as a triplet, then D; left hand a quarter and a quarter.
    const steps = [step(third, note(69), note(48, 'L', 1)), step(third, note(71)), step(third, note(72)), step(1, note(74), note(43, 'L'))];
    const l = staffLayout(steps, { top: 2, bottom: 4 });
    expect(l.cols).toEqual([0, 1, 2, 3]);
    expect(l.beams).toEqual([{ hand: 'R', steps: [0, 1, 2], beats: [third, third, third].map((b) => expect.closeTo(b)) }]);
    expect(l.tuplets).toEqual([{ hand: 'R', steps: [0, 1, 2] }]);
    expect(l.rests).toEqual([]);
    // A quarter's third and an eighth's third make one triplet too.
    const mixed = staffLayout([step(2 * third, note(69)), step(third, note(71)), step(1, note(72))], { top: 2, bottom: 4 });
    expect(mixed.tuplets).toEqual([{ hand: 'R', steps: [0, 1] }]);
  });

  it('starts a triplet group with the rest that takes its first note\'s place', () => {
    const third = 1 / 3;
    // 2/4: right hand (rest) B C, then A B C as a triplet; left hand two quarters.
    const steps = [step(third, note(48, 'L', 1)), step(third, note(71)), step(third, note(72)),
      step(third, note(69), note(43, 'L', 1)), step(third, note(71)), step(third, note(72))];
    const l = staffLayout(steps, { top: 2, bottom: 4 });
    expect(l.tuplets).toEqual([{ hand: 'R', steps: [1, 2] }, { hand: 'R', steps: [3, 4, 5] }]);
    expect(l.rests).toEqual([{ hand: 'R', col: 0, beats: expect.closeTo(third), step: 0 }]);
  });

  it('ends a triplet group at a tie on to the next, and starts the next with the part tied on', () => {
    const third = 1 / 3;
    // 2/4: right hand A B C, C tied on to the next beat's first third, then B A; left hand two quarters (the second
    // a step of its own, at the tied part).
    const steps = [step(third, note(69), note(48, 'L', 1)), step(third, note(71)), step(third, { ...note(72, 'R', 2 * third), tied: [third, third] }),
      step(third, note(43, 'L', 1)), step(third, note(71)), step(third, note(69))];
    const l = staffLayout(steps, { top: 2, bottom: 4 });
    expect(l.tuplets).toEqual([{ hand: 'R', steps: [0, 1, 2] }, { hand: 'R', steps: [4, 5] }]);
    expect(l.parts.filter((p) => p.step === 2).map((p) => [p.beats, p.tiedFrom])).toEqual([[expect.closeTo(third), undefined], [expect.closeTo(third), 2]]);
  });

  it('with a pickup, puts the first bar line after it and counts beats from there', () => {
    // 3/4 with a quarter before the first bar line: the bars start at beats 1 and 4 (columns 1 and 4).
    const l = staffLayout(line(1, 1, 1, 1, 1, 0.5, 0.5), { top: 3, bottom: 4 }, 1);
    expect(l.bars).toEqual([1, 4]);
    expect(l.beams).toEqual([{ hand: 'R', steps: [5, 6], beats: [0.5, 0.5] }]);
    // An eighth pickup in 2/4: the pulses start half a beat in, so the next two eighths beam.
    const e = staffLayout(line(0.5, 0.5, 0.5, 1, 0.5), { top: 2, bottom: 4 }, 0.5);
    expect(e.bars).toEqual([1, 4]);                                              // beats 0.5 and 2.5
    expect(e.beams).toEqual([{ hand: 'R', steps: [1, 2], beats: [0.5, 0.5] }]);
  });

  it('writes a length no one note can be as tied notes, each with a column, and such a rest as rests', () => {
    const l = staffLayout(line(2.5, 0.5, 1), FOUR);                                // a half tied to an eighth
    expect(l.parts.map((p) => [p.col, p.beats, p.tiedFrom])).toEqual([[0, 2, undefined], [1, 0.5, 0], [2, 0.5, undefined], [3, 1, undefined]]);
    expect(l.cols).toEqual([0, 2, 3]);
    const r = staffLayout([step(1, note(60), note(48, 'L', 0.5)), step(3, note(62))], FOUR);
    expect(r.rests.map((x) => x.beats)).toEqual([0.5, 3]);                        // the left hand rests an eighth, then a dotted half
    // A rest from a beat's second sixteenth: to the next beat, then from it.
    const off = staffLayout([step(1, note(60), note(48, 'L', 0.25)), step(1, note(62)), step(1, note(64), note(48, 'L', 1)), step(1, note(65))], FOUR);
    expect(off.rests.filter((x) => x.hand === 'L').map((x) => x.beats)).toEqual([0.75, 1, 1]);
  });

  it('with a pickup, a bar a hand rests through is a whole rest', () => {
    const steps = [step(1, note(67)), step(3, note(64), note(48, 'L')), step(3, note(60), note(43, 'L'))];
    const l = staffLayout(steps, { top: 3, bottom: 4 }, 1);
    expect(l.rests).toEqual([{ hand: 'L', col: 0, beats: 1, step: 0 }]);          // the left hand waits out the pickup
    expect(l.wholeRests).toEqual([]);
  });

  it('without a time signature, one column a step and nothing else', () => {
    expect(staffLayout(line(1, 2, 1))).toMatchObject({ cols: [0, 1, 2], total: 3, bars: [], rests: [] });
  });
});
