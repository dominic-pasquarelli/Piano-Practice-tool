import { describe, expect, it } from 'vitest';
import { spellMidi } from '@ppt/theory';
import { PEDAL_EARLY_MS, PEDAL_SETTLE_MS, PedalLog, judgePedal } from './pedal';
import { type PlayedNote, judgeTouch } from './touch';
import type { Exercise, PedalMark, Step } from './types';

/** Four chords' roots, a second apart (C F G C), each a step, with pedal marks. */
const chords = (pedal: { step: number; mark: PedalMark }[]): Exercise => ({
  id: 'p', skill: 'p', title: 'p', subtitle: '', kind: 'chords', context: [],
  steps: [48, 53, 55, 48].map((midi): Step => ({ expect: [{ midi, hand: 'L', finger: 5, spelling: spellMidi(midi) }], dur: 2, label: '' })),
  expression: { dynamics: [], slurs: [], staccato: [], hairpins: [], accents: [], pedal },
});
/** Each step played, `every` ms apart from 0. */
const played = (ex: Exercise, every = 1000): PlayedNote[] =>
  ex.steps.map((s, step) => ({ step, midi: s.expect[0].midi, on: step * every, off: step * every + every - 50, velocity: 0.6 }));
/** A pedal log from moves: [time, down]. */
const pedal = (...moves: [number, boolean][]): PedalLog => {
  const log = new PedalLog();
  moves.forEach(([t, d]) => log.set(d, t));
  return log;
};
const LEGATO: { step: number; mark: PedalMark }[] = [{ step: 0, mark: 'down' }, { step: 1, mark: 'change' }, { step: 2, mark: 'change' }, { step: 3, mark: 'up' }];

describe('the pedal log', () => {
  it('keeps moves only, not repeats of the same state, and knows a pedal was heard', () => {
    const log = new PedalLog();
    expect(log.heard).toBe(false);
    log.set(false, 5);                                          // a pedal sending "up" while up: heard, no move
    log.set(true, 10); log.set(true, 12); log.set(false, 20);
    expect(log.heard).toBe(true);
    expect(log.events).toEqual([{ time: 10, down: true }, { time: 20, down: false }]);
  });
  it('starts with the pedal as it is, and keeps it there when a pass starts again', () => {
    const log = new PedalLog(true);
    expect(log.events).toEqual([{ time: -Infinity, down: true }]);
    log.set(false, 30); log.set(true, 40); log.clear();
    expect(log.events).toEqual([{ time: -Infinity, down: true }]);
  });
});

describe('judging the pedal', () => {
  it('passes legato pedalling: down, let up as each new chord sounds and down again, up at the end', () => {
    const ex = chords(LEGATO);
    const log = pedal([50, true], [1030, false], [1120, true], [2010, false], [2090, true], [3020, false]);
    expect(judgePedal(ex, played(ex), log)).toEqual({ right: 4, of: 4, missed: [], heard: true });
  });
  it('misses a change never made, one made too early, and a pedal never let up', () => {
    const ex = chords(LEGATO);
    // Step 1: no lift. Step 2: lifted well before its notes. Step 3: held to the end.
    const log = pedal([50, true], [2000 - PEDAL_EARLY_MS - 100, false], [2050, true]);
    expect(judgePedal(ex, played(ex), log, 3000 + PEDAL_SETTLE_MS)).toEqual({ right: 1, of: 4, missed: [1, 2, 3], heard: true });
  });
  it('counts a lift just before the new notes as a change, and checks the last mark a moment after its notes', () => {
    const ex = chords([{ step: 3, mark: 'change' }]);
    const log = pedal([100, true], [3000 - PEDAL_EARLY_MS + 10, false], [3000 + PEDAL_SETTLE_MS - 10, true]);
    expect(judgePedal(ex, played(ex), log)!.right).toBe(1);
    // Pressed again too late: after the check.
    const late = pedal([100, true], [2950, false], [3000 + PEDAL_SETTLE_MS + 10, true]);
    expect(judgePedal(ex, played(ex), late)!.missed).toEqual([3]);
  });
  it('does not judge a step not played, says when no pedal was heard, and has nothing to say without marks', () => {
    const ex = chords(LEGATO);
    const some = played(ex).filter((n) => n.step !== 1);
    expect(judgePedal(ex, some, new PedalLog())).toEqual({ right: 1, of: 3, missed: [0, 2], heard: false });
    expect(judgePedal(chords([]), played(ex), new PedalLog())).toBeUndefined();
  });
  it('is part of the touch report when the pedal history is given', () => {
    const ex = chords(LEGATO);
    expect(judgeTouch(ex, played(ex), null, Infinity).pedal).toBeUndefined();
    expect(judgeTouch(ex, played(ex), null, Infinity, { history: pedal([10, true]), now: Infinity }).pedal).toEqual({ right: 1, of: 4, missed: [1, 2, 3], heard: true });
    // Judged at its own time: the last change is made a moment after the last chord sounds, after the keys are judged.
    const held = chords([...LEGATO.slice(0, 3), { step: 3, mark: 'change' }]);
    const log = pedal([50, true], [1030, false], [1120, true], [2010, false], [2090, true], [3020, false], [3100, true]);
    expect(judgeTouch(held, played(held), null, 3000, { history: log, now: 3000 + PEDAL_SETTLE_MS }).pedal!.right).toBe(4);
    expect(judgeTouch(held, played(held), null, 3000, { history: log, now: 3000 }).pedal!.missed).toEqual([3]);
  });
});
