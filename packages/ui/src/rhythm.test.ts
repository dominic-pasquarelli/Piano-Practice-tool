import { describe, expect, it } from 'vitest';
import type { ExpectedNote, Step } from '@ppt/exercise-engine';
import { spellMidi } from '@ppt/theory';
import { noteValue, restValue } from './rhythm';
import { type StaffText, describeStaff } from './staffText';

describe('writing note lengths', () => {
  it('gives each length its notehead, stem, dot and flags', () => {
    expect(noteValue(4)).toEqual({ open: true, stem: false, dotted: false, flags: 0 });
    expect(noteValue(3)).toEqual({ open: true, stem: true, dotted: true, flags: 0 });
    expect(noteValue(2)).toEqual({ open: true, stem: true, dotted: false, flags: 0 });
    expect(noteValue(1.5)).toEqual({ open: false, stem: true, dotted: true, flags: 0 });
    expect(noteValue(1)).toEqual({ open: false, stem: true, dotted: false, flags: 0 });
    expect(noteValue(0.75)).toEqual({ open: false, stem: true, dotted: true, flags: 1 });
    expect(noteValue(0.5)).toEqual({ open: false, stem: true, dotted: false, flags: 1 });
    expect(noteValue(0.25)).toEqual({ open: false, stem: true, dotted: false, flags: 2 });
  });

  it('writes a triplet\'s notes as the length half as long again', () => {
    expect(noteValue(1 / 3)).toEqual(noteValue(0.5));
    expect(noteValue(2 / 3)).toEqual(noteValue(1));
    expect(noteValue(1 / 6)).toEqual(noteValue(0.25));
    expect(restValue(1 / 3)).toEqual({ kind: 'eighth', dotted: false });
  });

  it('writes each rest length', () => {
    expect(restValue(1)).toEqual({ kind: 'quarter', dotted: false });
    expect(restValue(0.5)).toEqual({ kind: 'eighth', dotted: false });
    expect(restValue(0.25)).toEqual({ kind: 'sixteenth', dotted: false });
    expect(restValue(0.75)).toEqual({ kind: 'eighth', dotted: true });
    expect(restValue(2)).toEqual({ kind: 'half', dotted: false });
    expect(restValue(1.5)).toEqual({ kind: 'quarter', dotted: true });
  });
});

describe('the staff in words, with a time signature', () => {
  const note = (midi: number, hand: 'R' | 'L' = 'R', beats?: number): ExpectedNote =>
    ({ midi, hand, finger: 1, spelling: spellMidi(midi), ...(beats ? { beats } : {}) });
  const base: Omit<StaffText, 'steps' | 'count'> = { status: [], current: null, signature: { accidental: 0, count: 0 }, first: 0 };

  it('says the time signature', () => {
    const steps: Step[] = [{ expect: [note(60)], dur: 1, label: 'C' }];
    expect(describeStaff({ ...base, steps, count: 1, time: { top: 3, bottom: 4 } })).toMatch(/^Treble staff, no key signature, 3\/4 time\. 1 step: /);
    expect(describeStaff({ ...base, steps, count: 1, time: { top: 6, bottom: 8 } })).toMatch(/, 6\/8 time\. /);
  });

  it('says where the rests are, only with a time signature', () => {
    const steps: Step[] = [{ expect: [note(60, 'R', 1)], dur: 2, label: 'C' }, { expect: [note(62)], dur: 2, label: 'D' }];
    expect(describeStaff({ ...base, steps, count: 2, time: { top: 4, bottom: 4 } })).toMatch(/2 steps: C 4, rest, D 4\.$/);
    expect(describeStaff({ ...base, steps, count: 2 })).toMatch(/2 steps: C 4, D 4\.$/);
    const together: Step[] = [
      { expect: [note(60), note(48, 'L')], dur: 1, label: 'C' },
      { expect: [note(52, 'L')], dur: 1, label: 'E' },
      { expect: [note(64, 'R', 2), note(55, 'L')], dur: 1, label: 'E' },
      { expect: [note(52, 'L')], dur: 1, label: 'E' },
    ];
    expect(describeStaff({ ...base, steps: together, count: 4, time: { top: 4, bottom: 4 } }))
      .toMatch(/4 steps: chord C 3 C 4, E 3 \(right hand rests\), chord G 3 E 4, E 3\.$/);
  });

  it('says which note is tied over a bar line', () => {
    const steps: Step[] = [1, 1, 1, 2, 1, 2].map((dur, i) => ({ expect: [note(60 + 2 * i)], dur, label: '' }));
    expect(describeStaff({ ...base, steps, count: 6, time: { top: 4, bottom: 4 } }))
      .toMatch(/6 steps: C 4, D 4, E 4, F sharp 4 tied over the bar line, A flat 4, B flat 4\.$/);
  });
});
