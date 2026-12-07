import { describe, expect, it } from 'vitest';
import type { ExpectedNote, Step } from '@ppt/exercise-engine';
import { spellMidi, staffStep } from '@ppt/theory';
import { fitMark, graceOffsets, ornamentPath, secondOffsets, signaturePositions, staffPage, staffReach, staffSpacing, tupletPart, wedgeOpen } from './Staff';
import { staffLayout } from './staffLayout';

describe('secondOffsets', () => {
  it('leaves chords without seconds in one column', () => {
    expect(secondOffsets([0, 2, 4], true)).toEqual([0, 0, 0]);
  });
  it('moves the upper note of a second right when the stem is up', () => {
    expect(secondOffsets([0, 2, 3, 5], true)).toEqual([0, 0, 11, 0]);          // D F G B
  });
  it('moves the lower note of a second left when the stem is down', () => {
    expect(secondOffsets([6, 8, 9, 11], false)).toEqual([0, -11, 0, 0]);
  });
  it('alternates through a cluster', () => {
    expect(secondOffsets([0, 1, 2], true)).toEqual([0, 11, 0]);
  });
});

describe('signaturePositions', () => {
  it('places sharps F C G D on the treble staff, and two steps lower on the bass staff', () => {
    expect(signaturePositions({ accidental: 1, count: 4 }, 'treble')).toEqual([8, 5, 9, 6]);
    expect(signaturePositions({ accidental: 1, count: 4 }, 'bass')).toEqual([6, 3, 7, 4]);
  });
  it('places flats B E A on the treble staff, and nothing for C major', () => {
    expect(signaturePositions({ accidental: -1, count: 3 }, 'treble')).toEqual([4, 7, 3]);
    expect(signaturePositions({ accidental: 0, count: 0 }, 'treble')).toEqual([]);
  });
});

describe('staffPage', () => {
  it('keeps short drills on one page', () => {
    expect(staffPage(15, 14, 16)).toEqual({ first: 0, page: 0, pages: 1 });
  });
  it('turns the page when the current step moves past it, and shows the first page when finished', () => {
    expect(staffPage(29, 15, 16)).toEqual({ first: 0, page: 0, pages: 2 });
    expect(staffPage(29, 16, 16)).toEqual({ first: 16, page: 1, pages: 2 });
    expect(staffPage(29, null, 16)).toEqual({ first: 0, page: 0, pages: 2 });
  });
});

describe('fitMark', () => {
  it('puts a dynamic at its place between the staves when it fits, else as near as it can, clear of the notes either side', () => {
    expect(fitMark(100, 60, 140)).toBe(100);                // room above and below
    expect(fitMark(100, 90, 140)).toBe(105);                // a low note above: pushed down, 15 below it
    expect(fitMark(100, 60, 102)).toBe(96);                 // a high note below: pushed up, 6 above it
    expect(fitMark(100, 90, 108)).toBe(103.5);              // no room: halfway
    expect(fitMark(100, -Infinity, Infinity)).toBe(100);    // nothing at that step
  });
});

describe('wedgeOpen', () => {
  it('closes a whole wedge at its soft end and opens it at its loud end', () => {
    expect(wedgeOpen('cresc', 0, 6.5, 6.5)).toEqual([0, 5]);
    expect(wedgeOpen('dim', 0, 6.5, 6.5)).toEqual([5, 0]);
  });
  it('leaves a wedge cut by a page partly open at the page edge, as far as it has come', () => {
    // A diminuendo over 12.5 columns, its first half column at the end of one page, the rest on the next.
    const near = (got: [number, number], want: [number, number]): void => got.forEach((g, i) => expect(g).toBeCloseTo(want[i], 6));
    near(wedgeOpen('dim', 0, 0.5, 12.5), [5, 4.8]);
    near(wedgeOpen('dim', 1, 12.5, 12.5), [4.6, 0]);
    near(wedgeOpen('cresc', 0, 5, 10), [0, 2.5]);
  });
});

describe('tupletPart', () => {
  it('draws a triplet whole on its page, and a group the page break cuts in parts, each open at the break', () => {
    expect(tupletPart([3, 4, 5], 0, 16)).toEqual({ on: [3, 4, 5], openStart: false, openEnd: false });
    expect(tupletPart([15, 16, 17], 0, 16)).toEqual({ on: [15], openStart: false, openEnd: true });
    expect(tupletPart([15, 16, 17], 16, 16)).toEqual({ on: [16, 17], openStart: true, openEnd: false });
    expect(tupletPart([3, 4, 5], 16, 16)).toBeNull();
  });
});

describe('graceOffsets', () => {
  it('puts grace notes left of their note, the last nearest, with room for each accidental', () => {
    // A note with no accidental reaches 6 left of its centre; its grace note sits 6 further.
    expect(graceOffsets(6, [false])).toEqual({ at: [12], span: 16 });
    // Two, the first with a flat: the flat takes room before it.
    expect(graceOffsets(6, [true, false])).toEqual({ at: [21, 12], span: 33 });
    // Past the note's own accidental.
    expect(graceOffsets(18, [false]).at).toEqual([24]);
  });
});

describe('ornamentPath', () => {
  it('draws a mordent as the short trill with a stroke through it, and a turn as one curve', () => {
    expect(ornamentPath('mordent', 50, 20).startsWith(ornamentPath('prall', 50, 20))).toBe(true);
    expect(ornamentPath('mordent', 50, 20)).toContain('M50,15 L50,25');
    expect(ornamentPath('turn', 50, 20)).toMatch(/^M42,21 C/);
  });
});

describe('staffSpacing', () => {
  const note = (midi: number, hand: 'R' | 'L', more: Partial<ExpectedNote> = {}): ExpectedNote => ({ midi, hand, finger: 1, spelling: spellMidi(midi), ...more });
  const posOf = (n: ExpectedNote, h: 'R' | 'L'): number => staffStep(n.spelling) - (h === 'R' ? 30 : 18);
  const none = { staccato: new Set<string>(), accents: new Set<string>() };
  const spacing = (steps: Step[]): number => staffSpacing(staffReach(steps, staffLayout(steps, { top: 4, bottom: 4 }), posOf, none));
  it('keeps the usual distance when the hands stay apart', () => {
    expect(spacing([{ expect: [note(72, 'R'), note(52, 'L')], dur: 4, label: '' }])).toBe(104);
  });
  it('moves the bass staff down where a beam under the treble meets a stem up from above the bass', () => {
    // E5 G4 C5 E5 in sixteenths, stems down to 19px under the treble; the left hand's E4 stem up, 49px over the bass.
    const steps: Step[] = [76, 67, 72, 76].map((m, i) => ({ expect: [note(m, 'R'), ...(i ? [] : [note(64, 'L', { voice: 1, beats: 1 })])], dur: 0.25, label: '' }));
    expect(spacing(steps)).toBe(40 + 19 + 49 + 8);
  });
  it('reaches past a stem\'s end with an upper voice\'s accent, and past the notehead with a single voice\'s', () => {
    // F#5 on the top line, upper voice, stem up 29px, the accent a space past the stem's end and 4px more.
    const voiced: Step[] = [{ expect: [note(78, 'R', { voice: 1 }), note(72, 'R', { voice: 2 })], dur: 1, label: '' }];
    const layout = staffLayout(voiced, { top: 4, bottom: 4 });
    expect(staffReach(voiced, layout, posOf, { staccato: new Set(), accents: new Set(['R1:0']) }).R.over.get(0)).toBe(29 + 10 + 4);
    // C5 alone, stem down: its accent sits over the notehead, in the space above it.
    const single: Step[] = [{ expect: [note(72, 'R')], dur: 1, label: '' }];
    expect(staffReach(single, staffLayout(single, { top: 4, bottom: 4 }), posOf, { staccato: new Set(), accents: new Set(['R0:0']) }).R.over.get(0)).toBe(-15 + 10 + 4);
  });
});
