import type { ReactElement } from 'react';
import type { MarkCount, TouchReport } from '@ppt/exercise-engine';

/** One line of the touch summary: what was judged, and whether it was all right. */
export interface TouchLine {
  text: string;
  ok: boolean;
}

/** "step 7", "steps 7 and 9", "steps 3, 7 and 9" (steps counted from 1). */
function stepList(steps: number[]): string {
  const n = steps.map((s) => String(s + 1));
  return n.length === 1 ? `step ${n[0]}` : `steps ${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
}

const velocity = (v: number): number => Math.round(v * 127);

function markLine(count: MarkCount, name: string, done: string, how: string, missedAs: string): TouchLine | null {
  if (!count.of) return null;
  const all = count.right === count.of;
  return {
    text: `${name}: ${count.right} of ${count.of} ${done}.${all ? '' : ` ${how} Not ${missedAs}: ${stepList(count.missed)}.`}`,
    ok: all,
  };
}

/**
 * The touch summary in words, for the end of a drill with marks for how to play (see `judgeTouch`). Pure, so it can
 * be tested and reused.
 */
export function touchLines(r: TouchReport): TouchLine[] {
  if (!r.notes) return [{ text: 'Touch is judged when you play on keys: a mouse cannot hold or soften a note.', ok: false }];
  const lines: TouchLine[] = [];
  if (r.dynamics) {
    const { loud, soft, ok } = r.dynamics;
    lines.push({
      text: ok
        ? `Forte and piano: the forte part clearly louder (key speed ${velocity(loud)} against ${velocity(soft)} of 127).`
        : `Forte and piano: play the forte part louder and the piano part softer (key speed ${velocity(loud)} against ${velocity(soft)} of 127).`,
      ok,
    });
  } else if (!r.withVelocity) {
    lines.push({ text: 'Forte and piano are judged from a MIDI keyboard, which tells how hard each key is struck.', ok: false });
  }
  const staccato = markLine(r.staccato, 'Staccato', 'short', 'Let go of a dotted note at once.', 'short');
  const legato = markLine(r.legato, 'Legato', 'joined', 'Under a slur, hold each key until the next one is down.', 'joined after');
  return [...lines, ...[staccato, legato].filter((l): l is TouchLine => l != null)];
}

/** The touch summary: how the marks for loud and soft, short and smooth were played. Driven by props only. */
export function TouchSummary({ report }: { report: TouchReport }): ReactElement {
  return (
    <div className="touch">
      <h3>Touch</h3>
      <ul>
        {touchLines(report).map((l) => <li key={l.text} className={l.ok ? 'ok' : 'todo'}><span aria-hidden="true">{l.ok ? '✓ ' : '· '}</span>{l.text}</li>)}
      </ul>
    </div>
  );
}

/** What the marks mean, for a drill that has them: a line under the staff. */
export const MARKS_KEY = 'f loud, p soft · a dot over or under a note: short (staccato) · a curved line over notes: smooth, each key held until the next (legato)';
