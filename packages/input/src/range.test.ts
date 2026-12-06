import { describe, expect, it } from 'vitest';
import { DRILL_RANGE, KEYBOARD_SIZES, fitNotes, followNote, keysIn, rangeFrom, viewRange } from './index';

const size = (keys: number) => KEYBOARD_SIZES.find((s) => s.keys === keys)!;

describe('the player’s keyboard', () => {
  it('lists the common sizes, each with as many keys as it says', () => {
    for (const s of KEYBOARD_SIZES) expect(keysIn(s)).toBe(s.keys);
    expect(size(49)).toMatchObject(DRILL_RANGE);
  });

  it('follows the octave buttons: a note off the range moves it by whole octaves, keeping its size', () => {
    const r = size(25);                                                           // C3 to C5
    expect(followNote(r, 60)).toBe(r);
    expect(followNote(r, 73)).toEqual({ lo: 60, hi: 84 });
    expect(followNote(r, 30)).toEqual({ lo: 24, hi: 48 });
    expect(followNote(size(88), 0)).toBe(size(88));                               // would leave the MIDI range
  });

  it('is found from its lowest and highest keys, in either order', () => {
    expect(rangeFrom(84, 36)).toEqual({ lo: 36, hi: 84 });
    expect(rangeFrom(60, 66)).toBeNull();
  });
});

describe('fitting a drill', () => {
  it('says how many octaves to move, the smallest move that works', () => {
    expect(fitNotes(size(49), 48, 72)).toEqual({ kind: 'fits' });
    expect(fitNotes(size(25), 36, 55)).toEqual({ kind: 'shift', octaves: -1 });
    expect(fitNotes(size(25), 62, 79)).toEqual({ kind: 'shift', octaves: 1 });
    expect(fitNotes({ lo: 72, hi: 96 }, 40, 60)).toEqual({ kind: 'shift', octaves: -3 });
  });

  it('says when no position of the keyboard reaches every note', () => {
    expect(fitNotes(size(25), 41, 76)).toEqual({ kind: 'tooWide', keys: 36 });
    expect(fitNotes(size(25), 50, 74)).toEqual({ kind: 'tooWide', keys: 25 });  // as many keys, but across an octave boundary
  });
});

describe('the on-screen keyboard', () => {
  it('shows the drills’ 49 keys and any more the player has, ending on white keys', () => {
    expect(viewRange(size(25))).toEqual(DRILL_RANGE);
    expect(viewRange(size(88))).toEqual({ lo: 21, hi: 108 });
    expect(viewRange({ lo: 37, hi: 97 })).toEqual({ lo: 36, hi: 98 });
  });
});
