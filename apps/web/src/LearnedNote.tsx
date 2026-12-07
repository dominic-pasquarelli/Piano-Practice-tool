import type { ReactElement } from 'react';
import { type SkillRecord, masteryOf, solidAfterAnotherDay } from '@ppt/progress';

/**
 * What is left before a drill counts as solid, said after a whole run: another day's good run, or for a drill with
 * a target tempo (a piece), clean runs in Tempo mode at that tempo on two days.
 */
export function LearnedNote({ record, target, now }: { record?: SkillRecord; target?: number; now: number }): ReactElement | null {
  if (target == null) {
    return solidAfterAnotherDay(record)
      ? <p className="another-day">Three good runs in a row. Play it well once more on another day and it counts as solid: skills stick better with a night in between.</p>
      : null;
  }
  const m = masteryOf(record, now);
  if (m === 'solid' || m === 'stale') return null;
  return (
    <p className="another-day">
      {solidAfterAnotherDay(record)
        ? `Clean at ${target} bpm. Play it at this tempo once more on another day and it counts as learned.`
        : `It counts as learned after clean runs in Tempo mode at ${target} bpm or faster, on two different days. Slower runs are practice on the way.`}
    </p>
  );
}
