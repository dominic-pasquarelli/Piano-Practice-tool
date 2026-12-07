import { describe, expect, it } from 'vitest';
import { spellMidi } from '@ppt/theory';
import { DrillRun } from './run';
import { ACCENT_GAP, DYNAMIC_STEP, HAIRPIN_GAP, LEGATO_GAP_MS, STACCATO_WAIT_MS, TouchLog, judgeTouch } from './touch';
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
  hairpins: [], accents: [],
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
  it('hears each change of dynamic by the keys\' velocity, more for a bigger change', () => {
    const ex = tune(MARKS);
    const loud = judgeTouch(ex, play(ex, (i) => (i < 3 ? 0.8 : 0.4), () => 520).notes, null);
    expect(loud.dynamics).toHaveLength(1);
    expect(loud.dynamics[0]).toMatchObject({ step: 3, from: 'f', to: 'p', ok: true });
    expect(loud.dynamics[0].before).toBeCloseTo(0.8);
    expect(loud.dynamics[0].after).toBeCloseTo(0.4);
    // f to p is three steps: it needs three times DYNAMIC_STEP.
    expect(judgeTouch(ex, play(ex, (i) => (i < 3 ? 0.6 : 0.6 - 2.5 * DYNAMIC_STEP), () => 520).notes, null).dynamics[0].ok).toBe(false);
    // Louder where it should be softer is wrong, however big.
    expect(judgeTouch(ex, play(ex, (i) => (i < 3 ? 0.4 : 0.9), () => 520).notes, null).dynamics[0].ok).toBe(false);
    // mp to mf is one step.
    const near = tune({ ...MARKS, dynamics: [{ step: 0, mark: 'mp' }, { step: 3, mark: 'mf' }] });
    expect(judgeTouch(near, play(near, (i) => (i < 3 ? 0.5 : 0.5 + 1.2 * DYNAMIC_STEP), () => 520).notes, null).dynamics[0]).toMatchObject({ from: 'mp', to: 'mf', ok: true });
    // No velocity (a computer keyboard), or one dynamic all through: nothing to tell.
    expect(judgeTouch(ex, play(ex, () => null, () => 520).notes, null).dynamics).toEqual([]);
    const one = tune({ ...MARKS, dynamics: [{ step: 0, mark: 'p' }] });
    expect(judgeTouch(one, play(one, () => 0.5, () => 520).notes, null).dynamics).toEqual([]);
  });

  it('wants a crescendo to rise and a diminuendo to fall, and an accent to stand out from its neighbours', () => {
    const shaped = tune({
      dynamics: [{ step: 0, mark: 'p' }, { step: 4, mark: 'f' }], slurs: [], staccato: [],
      hairpins: [{ hand: 'R', from: 1, to: 3, kind: 'cresc' }], accents: [{ hand: 'R', step: 5 }],
    });
    // C D E F rising into forte, then G and an accented A.
    const good = judgeTouch(shaped, play(shaped, (i) => [0.3, 0.35, 0.45, 0.55, 0.8, 0.95][i], () => 520).notes, null);
    expect(good.hairpins).toEqual({ right: 1, of: 1, missed: [] });
    expect(good.accents).toEqual({ right: 1, of: 1, missed: [] });
    // The forte part is G alone (A is accented): p (C, without the crescendo's D E F) against f (G).
    expect(good.dynamics[0]).toMatchObject({ before: 0.3, after: 0.8, ok: true });
    const flat = judgeTouch(shaped, play(shaped, (i) => [0.3, 0.4, 0.4 + HAIRPIN_GAP / 2, 0.4, 0.8, 0.8 + ACCENT_GAP / 2][i], () => 520).notes, null);
    expect(flat.hairpins).toEqual({ right: 0, of: 1, missed: [1] });
    expect(flat.accents).toEqual({ right: 0, of: 1, missed: [5] });
    const dim = tune({ ...shaped.expression!, hairpins: [{ hand: 'R', from: 1, to: 3, kind: 'dim' }] });
    expect(judgeTouch(dim, play(dim, (i) => [0.3, 0.6, 0.5, 0.4, 0.8, 0.9][i], () => 520).notes, null).hairpins.right).toBe(1);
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
    const none = { right: 0, of: 0, missed: [] };
    expect(judgeTouch({ ...ex, expression: undefined }, play(ex, () => null, () => 100).notes, null)).toEqual({
      notes: 6, withVelocity: 0, dynamics: [], hairpins: none, accents: none, staccato: none, legato: none,
    });
  });

  it('judges an accent against plain notes at its own dynamic, and leaves a staccato note still held at the end of a pass', () => {
    // f C D E, then p F (accented) G A: E is louder for being forte, not a neighbour of the accent.
    const ex = tune({ dynamics: [{ step: 0, mark: 'f' }, { step: 3, mark: 'p' }], slurs: [], staccato: [], hairpins: [], accents: [{ hand: 'R', step: 3 }] });
    const r = judgeTouch(ex, play(ex, (i) => [0.8, 0.8, 0.8, 0.5, 0.3, 0.3][i], () => 520).notes, null);
    expect(r.accents).toEqual({ right: 1, of: 1, missed: [] });
    // A looped part, steps 1 to 5, judged as the last key goes down: its staccato G, still down, cannot be told yet.
    const part = tune(MARKS), log = new TouchLog();
    part.steps.slice(0, 5).forEach((st, i) => {
      const m = st.expect[0].midi;
      log.keyDown(m, i * 500, 0.6);
      log.stepHit(i, [m]);
      if (i < 4) log.keyUp(m, i * 500 + 100);
    });
    expect(judgeTouch(part, log.notes, null, 2000).staccato).toEqual({ right: 1, of: 1, missed: [] });
    // Held on through the next note, it is not short; nor is a key still down without a time to judge it by.
    log.keyDown(69, 2500, 0.6); log.stepHit(5, [69]);
    expect(judgeTouch(part, log.notes, null, 2500).staccato).toEqual({ right: 1, of: 2, missed: [4] });
    expect(judgeTouch(part, log.notes, null).staccato).toEqual({ right: 1, of: 2, missed: [4] });
  });

  it('lists a step missed in both hands once', () => {
    const steps = [60, 62, 64, 65].map((midi): Step => ({
      expect: [{ midi: midi - 12, hand: 'L', finger: 1, spelling: spellMidi(midi - 12) }, { midi, hand: 'R', finger: 1, spelling: spellMidi(midi) }], dur: 1, label: '',
    }));
    const ex: Exercise = { ...tune(MARKS), steps, expression: { dynamics: [], slurs: [], staccato: [], hairpins: [], accents: [{ hand: 'R', step: 2 }, { hand: 'L', step: 2 }] } };
    const log = new TouchLog();
    steps.forEach((s, i) => {
      for (const n of s.expect) log.keyDown(n.midi, i * 500, 0.6);
      log.stepHit(i, s.expect.map((n) => n.midi));
    });
    expect(judgeTouch(ex, log.notes, null).accents).toEqual({ right: 0, of: 2, missed: [2] });
  });

  it('judges a mark in one of a hand\'s two voices on that voice\'s note', () => {
    // The lower voice holds B2 for two beats; over it the upper voice plays G3 staccato, then A3 and B3 under a slur.
    const note = (midi: number, voice: 1 | 2, beats?: number) => ({ midi, hand: 'L' as const, finger: 1 as const, spelling: spellMidi(midi), voice, ...(beats ? { beats } : {}) });
    const steps: Step[] = [
      { expect: [note(47, 2, 2), note(55, 1)], dur: 1, label: '' },
      { expect: [note(57, 1)], dur: 1, label: '' },
      { expect: [note(59, 1)], dur: 1, label: '' },
    ];
    const ex: Exercise = { ...tune(MARKS), steps, expression: { dynamics: [], slurs: [{ hand: 'L', voice: 1, from: 1, to: 2 }], staccato: [{ hand: 'L', voice: 1, step: 0 }], hairpins: [], accents: [] } };
    const log = new TouchLog();
    log.keyDown(47, 0, 0.6); log.keyDown(55, 0, 0.6); log.stepHit(0, [47, 55]); log.keyUp(55, 150);
    log.keyDown(57, 500, 0.6); log.stepHit(1, [57]);
    log.keyDown(59, 1000, 0.6); log.stepHit(2, [59]); log.keyUp(57, 1010); log.keyUp(47, 1100); log.keyUp(59, 1400);
    const r = judgeTouch(ex, log.notes, null);
    expect([r.staccato, r.legato]).toEqual([{ right: 1, of: 1, missed: [] }, { right: 1, of: 1, missed: [] }]);   // B2 held long is not the staccato note
  });

  it('logs a key held on into a later step once, as the note it was played as', () => {
    const log = new TouchLog();
    log.keyDown(48, 0, 0.7);
    log.stepHit(0, [48]);
    log.stepHit(1, [48]);                                                   // tempo mode counting a held key again
    log.keyUp(48, 900);
    expect(log.notes).toEqual([{ step: 0, midi: 48, on: 0, off: 900, velocity: 0.7 }]);
    log.keyDown(48, 1000, 0.5);                                             // played again: a new note
    log.stepHit(2, [48]);
    expect(log.notes.map((n) => n.step)).toEqual([0, 2]);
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
