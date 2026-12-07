import type { Expression, Step } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';

/**
 * Touch drills: a line of notes (a scale, up and down) played with marks for how, as technique practice for what
 * sight-reading asks (`sightMarks`). Pure, so it can be tested and reused; `expand` adds the marks to a drill whose
 * template names a pattern, and the drill is judged by `judgeTouch` like any marked exercise.
 *
 * - `legatoStaccato`: smooth under one slur up to the top, then staccato down (the last note held).
 * - `accents3`, `accents4`: legato all through, with an accent on the first of each group of three or four notes, the
 *   classic exercise for even fingers and a controlled accent.
 * - `swell`: piano, a crescendo up to forte at the top, then a diminuendo back down to piano.
 */
export type TouchPattern = 'legatoStaccato' | 'accents3' | 'accents4' | 'swell';

/** What a pattern asks, for the drill's subtitle. */
export const TOUCH_WHAT: Record<TouchPattern, string> = {
  legatoStaccato: 'legato up, staccato down',
  accents3: 'legato, accenting the first of each three',
  accents4: 'legato, accenting the first of each four',
  swell: 'p, louder to f at the top, softer back to p',
};

/** The marks for a pattern on a line of steps, in every hand that plays it (a hairpin in one hand: the right). */
export function touchMarks(steps: Step[], pattern: TouchPattern): Expression {
  const hands = (['R', 'L'] as Hand[]).filter((h) => steps.some((s) => s.expect.some((n) => n.hand === h)));
  const last = steps.length - 1;
  // The turn: the highest note of the line (the last, for a line that only goes up).
  const pitch = (i: number): number => Math.max(...steps[i].expect.map((n) => n.midi));
  const top = steps.reduce((best, _, i) => (pitch(i) > pitch(best) ? i : best), 0);
  const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from + 1) }, (_, k) => from + k);
  const each = (at: number[]): { hand: Hand; step: number }[] => hands.flatMap((hand) => at.map((step) => ({ hand, step })));
  const marks: Expression = { dynamics: [], slurs: [], staccato: [], hairpins: [], accents: [] };
  switch (pattern) {
    case 'legatoStaccato':
      marks.slurs = hands.map((hand) => ({ hand, from: 0, to: top }));
      marks.staccato = each(range(top + 1, last - 1));
      break;
    case 'accents3':
    case 'accents4': {
      const group = pattern === 'accents3' ? 3 : 4;
      marks.slurs = hands.map((hand) => ({ hand, from: 0, to: last }));
      marks.accents = each(range(0, last).filter((i) => i % group === 0));
      break;
    }
    case 'swell': {
      // Each hairpin runs between the notes its dynamics stand on, so the wedge and the letters do not meet.
      const hand = hands[0];
      marks.dynamics = [{ step: 0, mark: 'p' }, { step: top, mark: 'f' }];
      if (top >= 3) marks.hairpins.push({ hand, from: 1, to: top - 1, kind: 'cresc' });
      if (last - top >= 3) {
        marks.hairpins.push({ hand, from: top + 1, to: last - 1, kind: 'dim' });
        marks.dynamics.push({ step: last, mark: 'p' });
      }
      break;
    }
  }
  return marks;
}
