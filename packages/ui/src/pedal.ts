import type { PedalMark } from '@ppt/exercise-engine';

/**
 * The sustain pedal on the staff, as many editions print it: "Ped." where it goes down, then a line under the bass
 * staff for as long as it is held, a notch where it is let up and pressed again (a change), and a tick up where it is
 * let up. Pure, so it can be tested and reused.
 */

/** One stretch of the pedal line on a page. */
export interface PedalSpan {
  /** The step it starts at, or null where it runs on from the page before. */
  from: number | null;
  /** "Ped." where the pedal goes down, the far side of a notch where it changes; null from the page before. */
  start: 'ped' | 'notch' | null;
  /** The step it stops at; `end` after the drill's last note (held to the end); null where it runs on to the next page. */
  to: number | 'end' | null;
  /** A tick up where the pedal is let up, the near side of a notch where it changes; null onto the next page. */
  stop: 'up' | 'notch' | 'end' | null;
}

/**
 * The pedal line's stretches on the page that shows steps `first` to `first + count` of `total`, from its marks. A
 * change with the pedal up starts it, as "Ped." does; a stretch still down after the last mark is held to the end.
 */
export function pedalSpans(marks: { step: number; mark: PedalMark }[], first: number, count: number, total: number): PedalSpan[] {
  const whole: { from: number; start: 'ped' | 'notch'; to: number | 'end'; stop: 'up' | 'notch' | 'end' }[] = [];
  let open: { from: number; start: 'ped' | 'notch' } | null = null;
  for (const { step, mark } of [...marks].sort((a, b) => a.step - b.step)) {
    if (mark !== 'down' && open) whole.push({ ...open, to: step, stop: mark === 'up' ? 'up' : 'notch' });
    if (mark === 'up') open = null;
    else open = { from: step, start: mark === 'change' && open ? 'notch' : 'ped' };
  }
  if (open) whole.push({ ...open, to: 'end', stop: 'end' });
  const last = first + count;
  return whole.flatMap((s) => {
    const to = s.to === 'end' ? total - 1 : s.to;
    if (s.from >= last || to < first) return [];
    const runsOn = s.to === 'end' ? total > last : to >= last;
    return [{
      from: s.from < first ? null : s.from,
      start: s.from < first ? null : s.start,
      to: runsOn ? null : s.to,
      stop: runsOn ? null : s.stop,
    }];
  });
}

/** What the pedal does at a step, in words: "pedal down", "pedal up", "pedal changed". */
export const PEDAL_WORD: Record<PedalMark, string> = { down: 'pedal down', up: 'pedal up', change: 'pedal changed' };
