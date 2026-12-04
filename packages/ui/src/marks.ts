import type { Hand } from '@ppt/fingering';
import { mod } from '@ppt/theory';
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
