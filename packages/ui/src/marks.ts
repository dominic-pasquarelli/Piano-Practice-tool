import type { Hand } from '@ppt/fingering';
import { type Spelled, mod, noteName, pitchName, spellMidi } from '@ppt/theory';
import { type KeyRange, RANGE_49 } from './geometry';
import type { KeyMark } from './Keyboard';

/**
 * Key marks for free play (Explore, Jam): a small dot on every key whose pitch class is in
 * `tones`, a large dot on those in `strong` (strong ones are marked even when not in `tones`).
 */
export function toneMarks(tones: number[], strong: number[], range: KeyRange = RANGE_49, hand: Hand = 'R'): Map<number, KeyMark> {
  const m = new Map<number, KeyMark>();
  for (let k = range.lo; k <= range.hi; k++) {
    const pc = mod(k, 12), isStrong = strong.includes(pc);
    if (isStrong || tones.includes(pc)) m.set(k, { state: 'tone', hand, strong: isStrong });
  }
  return m;
}

/**
 * Labels for the keyboard's keys, spelled for a key: every key gets its note name, and the keys where C sits also
 * get the octave, in the key's spelling (middle C reads B♯3 in C♯ minor, the octave B♯ belongs to).
 */
export const keyNamer = (context: Spelled[]) => (midi: number): string => {
  const p = spellMidi(midi, context);
  return mod(midi, 12) === 0 ? pitchName(p) : noteName(p);
};
