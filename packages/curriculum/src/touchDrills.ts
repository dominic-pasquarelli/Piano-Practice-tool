import type { Expression, Step } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';

/**
 * Touch drills: a line of notes (a scale, up and down) played with marks for how, as technique practice for what
 * sight-reading asks (`sightMarks`). Pure, so it can be tested and reused; `expand` adds the marks to a drill whose
 * template names a pattern, and the drill is judged by `judgeTouch` like any marked exercise.
 *
 * - `legatoStaccato`: smooth under one slur up to the top, then staccato down (the last note held).
 * - `terrace`: forte up to the top, then piano down, each half under its own slur: the sudden change of level that
 *   reading at stage 2 asks for (terraced dynamics).
 * - `accents3`, `accents4`: legato all through, with an accent on the first of each group of three or four notes, the
 *   classic exercise for even fingers and a controlled accent.
 * - `swell`: piano, a crescendo up to forte at the top, then a diminuendo back down to piano.
 * - `brokenChords`: for a broken-chord bass (`bassLine` 'broken', four notes to a chord): each chord smooth under its
 *   own slur, its root accented. The hand moves between chords, so the slur stops there.
 * - `pedal`: legato pedalling, for a line of chords: the pedal pressed as the first chord sounds, then let up as each
 *   new chord sounds and pressed again (a change), so one chord joins the next with no blur; held to the end.
 */
export type TouchPattern = 'legatoStaccato' | 'terrace' | 'accents3' | 'accents4' | 'swell' | 'brokenChords' | 'pedal';

/**
 * A pattern in words: its name, added to the drill's title so a touch drill is told apart from the plain one ("C major
 * scale, accents in threes"), and what it asks, for the subtitle.
 */
export const TOUCH_TEXT: Record<TouchPattern, { name: string; what: string }> = {
  legatoStaccato: { name: 'legato and staccato', what: 'legato up, staccato down' },
  terrace: { name: 'forte and piano', what: 'forte up, piano down' },
  accents3: { name: 'accents in threes', what: 'legato, accenting the first of each three' },
  accents4: { name: 'accents in fours', what: 'legato, accenting the first of each four' },
  swell: { name: 'crescendo and diminuendo', what: 'p, louder to f at the top, softer back to p' },
  brokenChords: { name: 'roots accented', what: 'each chord smooth, its root accented' },
  pedal: { name: 'legato pedal', what: 'the pedal changed as each chord sounds' },
};

/** Notes to a chord in a broken-chord bass: root, fifth, octave, fifth. */
const CHORD_NOTES = 4;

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
    case 'terrace':
      marks.dynamics = [{ step: 0, mark: 'f' }];
      marks.slurs = hands.map((hand) => ({ hand, from: 0, to: top }));
      if (top < last) {
        marks.dynamics.push({ step: top + 1, mark: 'p' });
        if (top + 1 < last) marks.slurs.push(...hands.map((hand) => ({ hand, from: top + 1, to: last })));
      }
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
    case 'brokenChords': {
      const starts = range(0, last).filter((i) => i % CHORD_NOTES === 0);
      marks.slurs = starts.filter((i) => i < last).flatMap((from) => hands.map((hand) => ({ hand, from, to: Math.min(from + CHORD_NOTES - 1, last) })));
      marks.accents = each(starts);
      break;
    }
    case 'pedal':
      marks.pedal = steps.map((_, step) => ({ step, mark: step ? 'change' : 'down' }));
      break;
  }
  return marks;
}
