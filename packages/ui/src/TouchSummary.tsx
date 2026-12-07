import type { ReactElement } from 'react';
import { DYNAMIC_ORDER, type Dynamic, type DynamicChange, type Expression, type MarkCount, type TouchReport } from '@ppt/exercise-engine';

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
const DYNAMIC_NAME: Record<Dynamic, string> = { p: 'piano', mp: 'mezzo piano', mf: 'mezzo forte', f: 'forte' };
const capital = (s: string): string => s[0].toUpperCase() + s.slice(1);

/** A kind of mark: how many were followed, what to do about the rest, and where they were ("Not short: step 5"). */
function markLine(count: MarkCount, name: string, done: string, how: string, missed: string): TouchLine | null {
  if (!count.of) return null;
  const all = count.right === count.of;
  return {
    text: `${name}: ${count.right} of ${count.of} ${done}.${all ? '' : ` ${how} ${missed}: ${stepList(count.missed)}.`}`,
    ok: all,
  };
}

/** A change of dynamic: "Forte to piano: softer, as marked (key speed 102 to 51 of 127)." */
function dynamicLine(c: DynamicChange): TouchLine {
  const louder = DYNAMIC_ORDER.indexOf(c.to) > DYNAMIC_ORDER.indexOf(c.from), way = louder ? 'louder' : 'softer';
  const name = `${capital(DYNAMIC_NAME[c.from])} to ${DYNAMIC_NAME[c.to]}`;
  const speeds = `key speed ${velocity(c.before)} to ${velocity(c.after)} of 127`;
  return c.ok
    ? { text: `${name}: ${way}, as marked (${speeds}).`, ok: true }
    : { text: `${name} at step ${c.step + 1}: play it clearly ${way} (${speeds}).`, ok: false };
}

/**
 * The touch summary in words, for the end of a drill with marks for how to play (see `judgeTouch`). Pure, so it can
 * be tested and reused.
 */
export function touchLines(r: TouchReport): TouchLine[] {
  if (!r.notes) return [{ text: 'No notes were counted for touch: it is judged from the notes you play on keys (a mouse cannot hold or soften a note).', ok: false }];
  const lines: TouchLine[] = r.withVelocity
    ? r.dynamics.map(dynamicLine)
    : [{ text: 'Loud and soft are judged from a MIDI keyboard, which tells how hard each key is struck.', ok: false }];
  const rest = [
    markLine(r.hairpins, 'Crescendo and diminuendo', 'heard', 'Under a wedge, grow louder as it opens and softer as it closes.', 'Not heard from'),
    markLine(r.accents, 'Accents', 'stood out', 'Play a note marked > harder than the notes either side of it.', 'Not heard'),
    markLine(r.staccato, 'Staccato', 'short', 'Let go of a dotted note at once.', 'Not short'),
    markLine(r.legato, 'Legato', 'joined', 'Under a slur, hold each key until the next one is down.', 'Not joined after'),
  ];
  return [...lines, ...rest.filter((l): l is TouchLine => l != null)];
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

const DYNAMIC_MEANS: Record<Dynamic, string> = { p: 'soft', mp: 'fairly soft', mf: 'fairly loud', f: 'loud' };

/**
 * What the marks in an exercise mean, for a line under the staff: only the marks it has, dynamics soft to loud.
 * "p soft, f loud · a dot over or under a note: short (staccato) · …"
 */
export function marksKey(e: Expression): string {
  const dynamics = DYNAMIC_ORDER.filter((d) => e.dynamics.some((x) => x.mark === d)).map((d) => `${d} ${DYNAMIC_MEANS[d]}`);
  const kinds = new Set((e.hairpins ?? []).map((h) => h.kind));
  return [
    dynamics.join(', '),
    kinds.has('cresc') ? 'a wedge opening: louder little by little (crescendo)' : '',
    kinds.has('dim') ? 'a wedge closing: softer little by little (diminuendo)' : '',
    e.accents?.length ? '> over or under a note: play it harder (accent)' : '',
    e.staccato.length ? 'a dot over or under a note: short (staccato)' : '',
    e.slurs.length ? 'a curved line over or under notes: smooth, each key held until the next (legato)' : '',
  ].filter(Boolean).join(' · ');
}
