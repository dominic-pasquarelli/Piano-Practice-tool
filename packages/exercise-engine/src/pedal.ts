import type { MarkCount, PlayedNote } from './touch';
import type { Exercise } from './types';

/**
 * The sustain pedal: `PedalLog` records it going down and up while a drill is played, and `judgePedal` holds that
 * against the exercise's pedal marks. Pure, so it can be tested and reused; the app feeds it the keyboard's
 * sustain controller (MIDI CC 64).
 */

/** The pedal went down or up, at a time (ms, the key events' clock). */
export interface PedalEvent {
  time: number;
  down: boolean;
}

/** What `judgePedal` reads: the pedal's moves, and whether a pedal has been heard at all. */
export interface PedalHistory {
  events: PedalEvent[];
  heard: boolean;
}

export class PedalLog implements PedalHistory {
  readonly events: PedalEvent[] = [];
  heard: boolean;
  private down: boolean;

  /** `down`: the pedal is down as the log starts. `heard`: a pedal has already been heard on this keyboard. */
  constructor(down = false, heard = false) {
    this.down = down;
    this.heard = heard || down;
    if (down) this.events.push({ time: -Infinity, down: true });
  }

  /** The pedal is down or up. A repeat of the state it is in (a pedal sending in-between values) is not a move. */
  set(down: boolean, time: number): void {
    this.heard = true;
    if (down === this.down) return;
    this.down = down;
    this.events.push({ time, down });
  }

  /** Start again (a new pass of a looped drill): the pedal stays where it is. */
  clear(): void {
    this.events.length = 0;
    if (this.down) this.events.push({ time: -Infinity, down: true });
  }
}

/** A lift this long (ms) before a change's notes are played still counts: the old notes are cleared either way. */
export const PEDAL_EARLY_MS = 200;
/** A mark with no step played after it is checked this long (ms) after its notes: time to press the pedal again. */
export const PEDAL_SETTLE_MS = 600;

/** Pedal marks followed, and whether a pedal was heard at all (if not, it is likely not plugged in). */
export interface PedalReport extends MarkCount {
  heard: boolean;
}

/**
 * Holds the pedal's moves against the exercise's pedal marks, each judged where its step was played (a step not
 * played is not judged). Each mark is checked when the next step is played, or `PEDAL_SETTLE_MS` after it (by `now`,
 * at the latest): `down` wants the pedal down then, `up` wants it up, and `change` wants it let up (from just before
 * the step's notes) and down again. Undefined for an exercise with no pedal marks.
 */
export function judgePedal(exercise: Exercise, notes: PlayedNote[], pedal: PedalHistory, now = Infinity): PedalReport | undefined {
  const marks = exercise.expression?.pedal ?? [];
  if (!marks.length) return undefined;
  const onset = new Map<number, number>();
  for (const n of notes) onset.set(n.step, Math.min(onset.get(n.step) ?? Infinity, n.on));
  const played = [...onset.keys()].sort((a, b) => a - b);
  const downAt = (t: number): boolean => pedal.events.reduce((d, e) => (e.time <= t ? e.down : d), false);
  const report: PedalReport = { right: 0, of: 0, missed: [], heard: pedal.heard };
  for (const { step, mark } of [...marks].sort((a, b) => a.step - b.step)) {
    const at = onset.get(step);
    if (at == null) continue;
    const next = played.find((s) => s > step);
    const check = next != null ? onset.get(next)! : Math.min(at + PEDAL_SETTLE_MS, now);
    const ok = mark === 'down' ? downAt(check)
      : mark === 'up' ? !downAt(check)
      : downAt(check) && pedal.events.some((e) => !e.down && e.time >= at - PEDAL_EARLY_MS && e.time <= check);
    report.of++;
    if (ok) report.right++; else report.missed.push(step);
  }
  return report;
}
