import { describe, expect, it } from 'vitest';
import { DrillRun, type Exercise, type RunEvent, clicksIn, rampTempo } from './index';

const note = (midi: number) => ({ midi, hand: 'R' as const, finger: 1 as const, spelling: { letter: 0, accidental: 0, octave: 4 } });
const ex: Exercise = {
  id: 't', skill: 't', title: 't', subtitle: '', kind: 'chords', context: [],
  steps: [
    { expect: [note(60), note(64)], dur: 2, label: 'a' },
    { expect: [note(62)], dur: 1, label: 'b' },
    { expect: [note(64)], dur: 1, label: 'c' },
  ],
};
const types = (e: RunEvent[]) => e.map((x) => x.type);

describe('wait mode', () => {
  it('advances only when every expected note is down', () => {
    const r = new DrillRun(ex, { mode: 'wait', bpm: 60, loop: false });
    expect(r.noteOn(60, 0)).toEqual([]);
    expect(r.step).toBe(0);
    expect(types(r.noteOn(64, 0))).toEqual(['step']);
    expect(r.step).toBe(1);
    expect(r.restPlayhead).toBe(2);
  });
  it('counts wrong notes and marks the step as not clean', () => {
    const r = new DrillRun(ex, { mode: 'wait', bpm: 60, loop: false });
    expect(types(r.noteOn(61, 0))).toEqual(['wrong']);
    r.noteOn(60, 0); r.noteOn(64, 0);
    expect([r.wrong, r.clean, r.results[0].clean]).toEqual([1, 0, false]);
  });
  it('never counts an ornament\'s or grace note\'s keys wrong, at its step or just after it', () => {
    // A grace note D before the E; a trill on the D (E and E flat above it, the D again).
    const orn: Exercise = { ...ex, steps: [ex.steps[0], { ...ex.steps[1], spare: [62, 63, 64] }, { ...ex.steps[2], spare: [62] }] };
    const r = new DrillRun(orn, { mode: 'wait', bpm: 60, loop: false });
    r.noteOn(60, 0); r.noteOn(64, 0);
    r.noteOff(60); r.noteOff(64);
    expect(r.noteOn(64, 0)).toEqual([]);                       // the trill's upper note, before the D
    expect(types(r.noteOn(62, 0))).toEqual(['step']);          // the D
    expect(r.noteOn(63, 0)).toEqual([]);                       // the trill goes on while the E is due
    expect(types(r.noteOn(61, 0))).toEqual(['wrong']);         // a key no ornament has
    expect(r.results[0].clean).toBe(true);
  });
  it('needs notes held together unless latched', () => {
    const r = new DrillRun(ex, { mode: 'wait', bpm: 60, loop: false });
    r.noteOn(60, 0); r.noteOff(60); r.noteOn(64, 0);
    expect(r.step).toBe(0);
    r.noteOff(64);
    r.noteOn(60, 0, true); r.noteOn(64, 0, true);
    expect(r.step).toBe(1);
  });
  it('finishes after the last step', () => {
    const r = new DrillRun(ex, { mode: 'wait', bpm: 60, loop: false });
    r.noteOn(60, 0); r.noteOn(64, 0); r.noteOn(62, 0);
    expect(types(r.noteOn(64, 0))).toEqual(['step', 'finish']);
    expect([r.finished, r.clean, r.judged]).toEqual([true, 3, 3]);
    expect(r.noteOn(61, 0)).toEqual([]);
  });
  it('loops instead of finishing', () => {
    const r = new DrillRun(ex, { mode: 'wait', bpm: 60, loop: true });
    r.noteOn(60, 0); r.noteOn(64, 0); r.noteOn(62, 0); r.noteOff(64);
    expect(types(r.noteOn(64, 0))).toEqual(['step', 'pass']);
    expect([r.finished, r.pass, r.step, r.base, r.lastPassClean]).toEqual([false, 1, 0, 4, 3]);
    r.loop = false;
    r.noteOn(60, 0); r.noteOn(62, 0); r.noteOff(64);
    expect(types(r.noteOn(64, 0))).toEqual(['step', 'finish']);
    expect(r.judged).toBe(6);
  });
});

describe('tempo mode', () => {
  it('counts in a bar and accents the first beat of each bar in the exercise\'s meter', () => {
    const accents = (r: DrillRun): number[] => Array.from({ length: 12 }, (_, k) => k - r.countIn).filter((b) => r.clickAt(b)?.accent);
    const four = new DrillRun(ex, { mode: 'tempo', bpm: 60, loop: true });
    expect([four.meter, four.countIn]).toEqual([4, 4]);
    expect(accents(four)).toEqual([-4, 0, 4]);
    const three = new DrillRun({ ...ex, time: { top: 3, bottom: 4 } }, { mode: 'tempo', bpm: 60, loop: true });
    expect([three.countIn, ...accents(three)]).toEqual([3, -3, 0, 3, 6]);
    const two = new DrillRun({ ...ex, time: { top: 2, bottom: 4 } }, { mode: 'tempo', bpm: 60, loop: true });
    expect([two.countIn, ...accents(two)]).toEqual([4, -4, -2, 0, 2, 4, 6]);    // two bars of 2/4 to count in
    three.start(0);
    expect(three.tick(0)).toEqual([{ type: 'beat', beat: -3, accent: true }]);
    expect(three.tick(1000)).toEqual([{ type: 'beat', beat: -2, accent: false }]);
  });
  it('counts in less an upbeat, so the music comes in on the beats it fills, and accents bars from the first bar line', () => {
    const accents = (r: DrillRun): number[] => clicksIn(r, { from: -r.countIn, to: 8 }).filter((c) => c.accent).map((c) => c.beat);
    const up = new DrillRun({ ...ex, pickup: 1 }, { mode: 'tempo', bpm: 60, loop: true });
    expect([up.countIn, ...accents(up)]).toEqual([3, -3, 1, 5]);                  // "1, 2, 3", the upbeat on 4, bar 1 at beat 1
    const waltz = new DrillRun({ ...ex, time: { top: 3, bottom: 4 }, pickup: 2 }, { mode: 'tempo', bpm: 60, loop: true });
    expect(waltz.countIn).toBe(4);                                                // one beat would be too short: a bar more
    expect(accents(waltz)).toEqual([-4, -1, 2, 5]);                               // "1, 2, 3, 1", the upbeat on 2 and 3
    const eighth = new DrillRun({ ...ex, pickup: 0.5 }, { mode: 'tempo', bpm: 60, loop: true });
    expect([eighth.countIn, eighth.phase]).toEqual([3.5, 0.5]);
    expect(clicksIn(eighth, { from: -3.5, to: 1 }).map((c) => c.beat)).toEqual([-3.5, -2.5, -1.5, -0.5, 0.5]);
    eighth.start(0);
    expect(eighth.tick(0)).toEqual([{ type: 'beat', beat: -3.5, accent: true }]);
    // A part looped on its own is counted from its first note, a whole bar.
    const part = new DrillRun({ ...ex, pickup: 1 }, { mode: 'tempo', bpm: 60, loop: true, range: { from: 1, to: 2 } });
    expect([part.countIn, part.pickup]).toEqual([4, 0]);
  });
  it('counts 6/8 in two: a click every dotted quarter, a bar of count-in', () => {
    const six = new DrillRun({ ...ex, time: { top: 6, bottom: 8 } }, { mode: 'tempo', bpm: 60, loop: true });
    expect([six.meter, six.pulse, six.countIn]).toEqual([3, 1.5, 3]);
    expect(clicksIn(six, { from: -3, to: 6 })).toEqual([
      { beat: -3, accent: true }, { beat: -1.5, accent: false }, { beat: 0, accent: true }, { beat: 1.5, accent: false },
      { beat: 3, accent: true }, { beat: 4.5, accent: false },
    ]);
    six.start(0);
    expect(six.tick(0)).toEqual([{ type: 'beat', beat: -3, accent: true }]);
    expect(six.tick(1000)).toEqual([]);                                          // a quarter in: no click
    expect(six.tick(1500)).toEqual([{ type: 'beat', beat: -1.5, accent: false }]);
  });

  const opts = { mode: 'tempo' as const, bpm: 60, loop: false, countIn: 2 };   // 1 beat = 1000 ms; step 0 due at 2000 ms
  it('ignores input before start and during the count-in', () => {
    const r = new DrillRun(ex, opts);
    expect(r.noteOn(61, 0)).toEqual([]);
    r.start(0);
    expect(types(r.tick(0))).toEqual(['beat']);
    expect(r.noteOn(61, 500)).toEqual([]);
    expect(r.wrong).toBe(0);
  });
  it('reports timing offsets for hits', () => {
    const r = new DrillRun(ex, opts);
    r.start(0); r.noteOn(60, 2050);
    const e = r.noteOn(64, 2080);
    expect(e[0]).toMatchObject({ type: 'step', result: { status: 'hit' } });
    expect(Math.round(r.lastOffsetMs!)).toBe(80);
  });
  it('accepts notes held slightly early once the window opens', () => {
    const r = new DrillRun(ex, opts);
    r.start(0); r.noteOn(60, 1300); r.noteOn(64, 1300);
    expect(r.step).toBe(0);
    expect(types(r.tick(1600))).toContain('step');
    expect(Math.round(r.lastOffsetMs!)).toBe(-400);
  });
  it('marks a step missed after the late window and moves on', () => {
    const r = new DrillRun(ex, opts);
    r.start(0);
    const e = r.tick(2700);
    expect(e.find((x) => x.type === 'step')).toMatchObject({ result: { status: 'miss' } });
    expect([r.step, r.hits]).toEqual([1, 0]);
  });
  it('loops on the beat with no new count-in', () => {
    const r = new DrillRun(ex, { ...opts, loop: true });
    r.start(0); r.noteOn(60, 2000); r.noteOn(64, 2000); r.noteOn(62, 4000); r.noteOff(64); r.noteOn(64, 5000);
    expect([r.pass, r.base, r.due]).toEqual([1, 4, 4]);          // next pass's first step is due at beat 4 = 6000 ms
    r.noteOff(60); r.noteOn(60, 6010);
    expect(r.step).toBe(1);
  });
});

describe('range', () => {
  it('plays only the chosen steps and loops back to the first of them', () => {
    const r = new DrillRun(ex, { mode: 'wait', bpm: 60, loop: true, range: { from: 1, to: 2 } });
    expect([r.step, r.stepCount, r.passBeats, r.restPlayhead, r.isRange]).toEqual([1, 2, 2, 0, true]);
    r.noteOn(62, 0);
    expect(types(r.noteOn(64, 0))).toEqual(['step', 'pass']);
    expect([r.step, r.pass, r.base, r.restPlayhead, r.lastPassClean]).toEqual([1, 1, 0, 2, 2]);   // base moved one pass (2 beats) from -2
    r.loop = false;
    r.noteOn(62, 0); r.noteOff(64);
    expect(types(r.noteOn(64, 0))).toEqual(['step', 'finish']);
    expect(r.restPlayhead).toBe(4);
  });
  it('makes the first step of the range due right after the count-in', () => {
    const r = new DrillRun(ex, { mode: 'tempo', bpm: 60, loop: false, countIn: 2, range: { from: 1, to: 1 } });
    r.start(0);
    expect(r.due).toBe(0);
    expect(types(r.noteOn(62, 2000))).toEqual(['step', 'finish']);
    expect(r.results[0]).toMatchObject({ stepIndex: 1, status: 'hit', timingMs: 0 });
  });
  it('clamps a range that runs off the end', () => {
    const r = new DrillRun(ex, { mode: 'wait', bpm: 60, loop: false, range: { from: 2, to: 9 } });
    expect([r.first, r.last]).toEqual([2, 2]);
  });
});

describe('tempo changes', () => {
  it('keeps the playhead when the tempo changes mid-run', () => {
    const r = new DrillRun(ex, { mode: 'tempo', bpm: 60, loop: true, countIn: 2 });
    r.start(0);
    r.tick(3000);                                    // playhead 1
    r.setBpm(120, 3000);
    r.tick(3500);
    expect(r.playhead).toBe(2);                      // half a second is now a whole beat
  });
  it('speeds up after three clean passes in a row, and only then', () => {
    let t = { bpm: 60, streak: 0 };
    const seq = [true, true, false, true, true, true, true].map((clean) => (t = rampTempo(t.bpm, t.streak, clean)).bpm);
    expect(seq).toEqual([60, 60, 60, 60, 60, 65, 65]);
    expect(rampTempo(158, 2, true).bpm).toBe(160);
    expect(rampTempo(160, 2, true).bpm).toBe(160);
  });
});
