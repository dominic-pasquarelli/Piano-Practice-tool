import { describe, expect, it } from 'vitest';
import { spellMidi } from '@ppt/theory';
import { DrillRun } from './run';
import { DYNAMIC_GAP, LEGATO_GAP_MS, STACCATO_WAIT_MS, TouchLog, judgeTouch } from './touch';
import type { Exercise, Expression, Step } from './types';

/** A right-hand tune of quarter notes, C D E F G A, with marks. */
const tune = (expression: Expression): Exercise => ({
  id: 't', skill: 't', title: 't', subtitle: '', kind: 'sequence', context: [],
  steps: [60, 62, 64, 65, 67, 69].map((midi): Step => ({ expect: [{ midi, hand: 'R', finger: 1, spelling: spellMidi(midi) }], dur: 1, label: '' })),
  expression,
});
const MARKS: Expression = {
  dynamics: [{ step: 0, mark: 'f' }, { step: 3, mark: 'p' }],
  slurs: [{ hand: 'R', from: 0, to: 2 }],
  staccato: [{ hand: 'R', step: 3 }, { hand: 'R', step: 4 }],
};

/** Play the tune into a log: each note's velocity, how long it is held (ms), and the time to the next note (ms). */
function play(ex: Exercise, velocity: (i: number) => number | null, held: (i: number) => number, every = 500): TouchLog {
  const log = new TouchLog();
  ex.steps.forEach((s, i) => {
    const m = s.expect[0].midi, at = i * every;
    log.keyDown(m, at, velocity(i));
    log.stepHit(i, [m]);
    log.keyUp(m, at + held(i));
  });
  return log;
}

describe('touch', () => {
  it('judges forte against piano by the keys\' velocity, needing a clear difference', () => {
    const ex = tune(MARKS);
    const loud = judgeTouch(ex, play(ex, (i) => (i < 3 ? 0.8 : 0.4), () => 520).notes, null);
    expect(loud.dynamics).toMatchObject({ ok: true });
    expect(loud.dynamics!.loud).toBeCloseTo(0.8);
    expect(loud.dynamics!.soft).toBeCloseTo(0.4);
    const even = judgeTouch(ex, play(ex, (i) => (i < 3 ? 0.6 : 0.6 - DYNAMIC_GAP / 2), () => 520).notes, null);
    expect(even.dynamics).toMatchObject({ ok: false });
    // No velocity (a computer keyboard): dynamics cannot be told.
    expect(judgeTouch(ex, play(ex, () => null, () => 520).notes, null).dynamics).toBeNull();
    // A piece all at one dynamic is not judged for loudness.
    const one = tune({ ...MARKS, dynamics: [{ step: 0, mark: 'p' }] });
    expect(judgeTouch(one, play(one, () => 0.5, () => 520).notes, null).dynamics).toBeNull();
  });

  it('wants staccato notes short and slurred notes joined, in Wait mode by the clock and in tempo by the beat', () => {
    const ex = tune(MARKS);
    // Every note held into the next: the slur is joined, the staccato notes are not short.
    const smooth = judgeTouch(ex, play(ex, () => 0.6, () => 520).notes, null);
    expect(smooth.legato).toEqual({ right: 2, of: 2, missed: [] });
    expect(smooth.staccato).toEqual({ right: 0, of: 2, missed: [3, 4] });
    // Every note short: the staccato notes are right, the slur is broken.
    const short = judgeTouch(ex, play(ex, () => 0.6, () => STACCATO_WAIT_MS - 50).notes, null);
    expect(short.staccato).toEqual({ right: 2, of: 2, missed: [] });
    expect(short.legato).toEqual({ right: 0, of: 2, missed: [0, 1] });
    // A small gap still counts as joined.
    expect(judgeTouch(ex, play(ex, () => 0.6, () => 500 - LEGATO_GAP_MS + 10).notes, null).legato).toMatchObject({ right: 2, of: 2 });
    // In tempo at 60 bpm (a beat 1000 ms), a quarter note held 450 ms is short; 600 ms is not.
    expect(judgeTouch(ex, play(ex, () => 0.6, () => 450, 1000).notes, 1000).staccato).toMatchObject({ right: 2, of: 2 });
    expect(judgeTouch(ex, play(ex, () => 0.6, () => 600, 1000).notes, 1000).staccato).toMatchObject({ right: 0, of: 2 });
  });

  it('skips steps not played and repeated keys under a slur, and keeps a note still held as joined', () => {
    const ex = tune(MARKS);
    const log = new TouchLog();
    log.keyDown(60, 0, 0.7); log.stepHit(0, [60]);                        // C held, never released
    log.keyDown(62, 400, 0.7); log.stepHit(1, [62]); log.keyUp(62, 900);
    const r = judgeTouch(ex, log.notes, null);
    expect(r.legato).toEqual({ right: 1, of: 1, missed: [] });              // C to D joined; E was not played
    expect(r.staccato).toEqual({ right: 0, of: 0, missed: [] });
    expect([r.notes, r.withVelocity]).toEqual([2, 2]);
    const same = { ...ex, steps: ex.steps.map((s) => ({ ...s, expect: [{ ...s.expect[0], midi: 60 }] })) };
    expect(judgeTouch(same, play(same, () => 0.6, () => 100).notes, null).legato).toMatchObject({ right: 0, of: 0 });
    expect(judgeTouch({ ...ex, expression: undefined }, play(ex, () => null, () => 100).notes, null)).toEqual({
      notes: 6, withVelocity: 0, dynamics: null, staccato: { right: 0, of: 0, missed: [] }, legato: { right: 0, of: 0, missed: [] },
    });
  });

  it('works beside a drill run: a step\'s notes are logged when the run counts it', () => {
    const ex = tune(MARKS), run = new DrillRun(ex, { mode: 'wait', bpm: 60, loop: false }), log = new TouchLog();
    ex.steps.forEach((s, i) => {
      const m = s.expect[0].midi;
      log.keyDown(m, i * 500, 0.7);
      for (const e of run.noteOn(m, i * 500)) if (e.type === 'step' && e.result.status === 'hit') log.stepHit(e.result.stepIndex, e.notes);
      run.noteOff(m);
      log.keyUp(m, i * 500 + 200);
    });
    expect(run.finished).toBe(true);
    expect(log.notes.map((n) => n.step)).toEqual([0, 1, 2, 3, 4, 5]);
    log.clear();
    expect(log.notes).toEqual([]);
  });
});
