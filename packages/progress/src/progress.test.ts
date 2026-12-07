import { describe, expect, it } from 'vitest';
import { DAY_MS, type KeyValue, PART_WEIGHT_MAX, ProgressStore, STALE_AFTER_MS, type SkillRecord, applyAttempt, dueAt, isDue, masteryOf, partWeight, solidAfterAnotherDay, solidCount } from './index';

const mem = (): KeyValue & { data: Record<string, string> } => {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
};

describe('progress', () => {
  it('moves from new to learning to solid, then stale', () => {
    const s = new ProgressStore(mem());
    expect(s.mastery('x', 0)).toBe('new');
    s.record('x', { accuracy: 1, mode: 'wait', at: 1 });
    s.record('x', { accuracy: 0.5, mode: 'wait', at: 2 });
    expect(s.mastery('x', 3)).toBe('learning');
    for (let i = 0; i < 3; i++) s.record('x', { accuracy: 0.95, mode: 'tempo', bpm: 60 + i * 10, at: 10 + i * DAY_MS });
    const last = 10 + 2 * DAY_MS;
    expect(s.mastery('x', last + 1)).toBe('solid');
    expect(s.get('x')).toMatchObject({ attempts: 5, best: 1, bestBpm: 80 });
    expect(s.mastery('x', last + STALE_AFTER_MS + 1)).toBe('stale');
    s.record('y', { accuracy: 1, mode: 'wait', at: last });
    expect(solidCount(s, last + 1)).toBe(1);                                // y is still learning
    expect(solidCount(s, last + STALE_AFTER_MS + 1)).toBe(1);               // due a refresh still counts
  });
  it('needs the good runs on at least two days before a skill is solid', () => {
    const day = (d: number, hour: number): number => new Date(2026, 0, 5 + d, hour).getTime();   // local time
    const s = new ProgressStore(mem());
    for (const h of [18, 19, 20]) s.record('x', { accuracy: 1, mode: 'wait', at: day(0, h) });
    expect(s.mastery('x', day(0, 21))).toBe('learning');
    expect(solidAfterAnotherDay(s.get('x'))).toBe(true);
    s.record('x', { accuracy: 1, mode: 'wait', at: day(1, 8) });                                 // next morning
    expect(s.mastery('x', day(1, 9))).toBe('solid');
    expect(solidAfterAnotherDay(s.get('x'))).toBe(false);
  });
  it('with a target tempo, is solid after good tempo runs at that tempo or faster on two days', () => {
    const day = (d: number, hour: number): number => new Date(2026, 0, 5 + d, hour).getTime();   // local time
    const s = new ProgressStore(mem()), at100 = { mode: 'tempo' as const, bpm: 100, target: 100 };
    for (const h of [18, 19, 20]) s.record('p', { accuracy: 1, mode: 'wait', at: day(0, h), target: 100 });
    s.record('p', { accuracy: 1, mode: 'tempo', bpm: 80, at: day(1, 9), target: 100 });        // good, but slower
    expect(s.mastery('p', day(1, 10))).toBe('learning');                                         // the drill rule would say solid
    expect(solidAfterAnotherDay(s.get('p'))).toBe(false);
    s.record('p', { ...at100, accuracy: 0.95, at: day(1, 11) });
    expect(s.mastery('p', day(1, 12))).toBe('learning');
    expect(solidAfterAnotherDay(s.get('p'))).toBe(true);                                         // once more, on another day
    s.record('p', { accuracy: 0.4, mode: 'tempo', bpm: 60, at: day(1, 13), target: 100 });       // a poor slow run is only practice
    s.record('p', { ...at100, bpm: 110, accuracy: 1, at: day(2, 9) });
    expect(s.mastery('p', day(2, 10))).toBe('solid');
    expect(s.get('p')).toMatchObject({ target: 100, targetFrom: day(1, 11), targetTo: day(2, 9) });
  });
  it('with a target tempo, a poor run at that tempo starts the two days again, and so does a new target', () => {
    const day = (d: number): number => new Date(2026, 0, 5 + d, 18).getTime();
    let r = applyAttempt(undefined, 'p', { accuracy: 1, mode: 'tempo', bpm: 100, target: 100, at: day(0) });
    r = applyAttempt(r, 'p', { accuracy: 0.5, mode: 'tempo', bpm: 100, target: 100, at: day(1) });
    r = applyAttempt(r, 'p', { accuracy: 1, mode: 'tempo', bpm: 100, target: 100, at: day(2) });
    expect(masteryOf(r, day(2) + 1)).toBe('learning');
    r = applyAttempt(r, 'p', { accuracy: 1, mode: 'tempo', bpm: 100, at: day(3) });              // the target is kept
    expect(masteryOf(r, day(3) + 1)).toBe('solid');
    r = applyAttempt(r, 'p', { accuracy: 1, mode: 'tempo', bpm: 120, target: 120, at: day(4) });
    expect(masteryOf(r, day(4) + 1)).toBe('learning');
    expect(r).toMatchObject({ target: 120, targetFrom: day(4), targetTo: day(4) });
  });
  it('remembers when a skill was last practised with help on the keys, from whole runs and parts', () => {
    let r = applyAttempt(undefined, 'x', { accuracy: 1, mode: 'wait', at: 100, guided: true });
    r = applyAttempt(r, 'x', { accuracy: 1, mode: 'recall', at: 200 });
    expect(r.lastGuided).toBe(100);
    r = applyAttempt(r, 'x', { accuracy: 1, mode: 'wait', at: 300, weight: 0.3, guided: true });
    expect(r.lastGuided).toBe(300);
    expect(applyAttempt(undefined, 'y', { accuracy: 1, mode: 'wait', at: 1 }).lastGuided).toBeUndefined();
  });
  it('keeps records saved before attempt times were kept as they were', () => {
    const old: SkillRecord = { skill: 'x', attempts: 3, recent: [1, 1, 1], best: 1, bestBpm: null, lastPlayed: 10 };
    expect(masteryOf(old, 11)).toBe('solid');
    const next = applyAttempt(old, 'x', { accuracy: 1, mode: 'wait', at: 10 + 3 * DAY_MS });
    expect(next.recentAt).toEqual([10, 10, 10, 10 + 3 * DAY_MS]);
    expect(masteryOf(next, 11 + 3 * DAY_MS)).toBe('solid');
  });
  it('does not call a skill stale while it waits for a long review, only once that review is a week overdue', () => {
    let r: SkillRecord | undefined;
    for (const day of [0, 1, 4, 11]) r = applyAttempt(r, 'x', { accuracy: 1, mode: 'wait', at: day * DAY_MS });
    expect(dueAt(r!) - r!.lastPlayed).toBe(16 * DAY_MS);
    const at = (days: number): number => r!.lastPlayed + days * DAY_MS;
    expect(masteryOf(r, at(15))).toBe('solid');                                 // beyond 14 days, review not yet due
    expect(masteryOf(r, at(22))).toBe('solid');                                 // due 6 days ago
    expect(masteryOf(r, at(24))).toBe('stale');                                 // due 8 days ago
  });
  it('persists and reloads, and survives corrupt storage', () => {
    const kv = mem();
    new ProgressStore(kv).record('x', { accuracy: 1, mode: 'wait', at: 1 });
    expect(new ProgressStore(kv).get('x')?.attempts).toBe(1);
    kv.data['ppt.progress.v1'] = '{not json';
    expect(new ProgressStore(kv).all()).toEqual([]);
  });
  it('schedules reviews at expanding intervals and resets after a poor run', () => {
    let r: SkillRecord | undefined;
    const play = (day: number, accuracy: number): number => {
      r = applyAttempt(r, 'x', { accuracy, mode: 'wait', at: day * DAY_MS });
      return (dueAt(r) - r.lastPlayed) / DAY_MS;
    };
    expect(play(0, 1)).toBe(1);
    expect(play(1, 1)).toBe(3);
    expect(play(4, 0.95)).toBe(7);
    expect(play(11, 1)).toBe(16);
    expect(play(27, 1)).toBe(16);           // capped
    expect(play(43, 0.5)).toBe(1);          // poor run: back to a day
  });
  it('does not stretch the interval when practised before it is due', () => {
    let r = applyAttempt(undefined, 'x', { accuracy: 1, mode: 'wait', at: 0 });
    for (let i = 1; i <= 5; i++) r = applyAttempt(r, 'x', { accuracy: 1, mode: 'wait', at: i * 60_000 });
    expect(r.step).toBe(0);
    expect(isDue(r, 5 * 60_000 + DAY_MS - 1)).toBe(false);
    expect(isDue(r, 5 * 60_000 + DAY_MS)).toBe(true);
  });
  it('treats records saved before scheduling as due a day after they were played', () => {
    const old: SkillRecord = { skill: 'x', attempts: 1, recent: [1], best: 1, bestBpm: null, lastPlayed: 5 };
    expect(dueAt(old)).toBe(5 + DAY_MS);
    expect(applyAttempt(old, 'x', { accuracy: 1, mode: 'wait', at: 5 + DAY_MS }).step).toBe(0);
  });
  it('counts looped parts as practice at a lower weight, without making a skill solid', () => {
    const at = 1_000_000;
    expect(partWeight(2, 8)).toBe(0.25);
    expect(partWeight(7, 8)).toBe(PART_WEIGHT_MAX);
    let r = applyAttempt(undefined, 's', { accuracy: 1, mode: 'wait', at, weight: 0.25 });
    expect([masteryOf(r, at), r.attempts, r.partPractice, dueAt(r)]).toEqual(['learning', 0, 0.25, at + DAY_MS]);
    for (let i = 0; i < 5; i++) r = applyAttempt(r, 's', { accuracy: 1, mode: 'wait', at, weight: 0.5 });
    expect([masteryOf(r, at), r.recent, r.partPractice]).toEqual(['learning', [], 2.75]);
    r = applyAttempt(r, 's', { accuracy: 1, mode: 'wait', at: at + 10 });          // a whole run keeps the part practice
    expect([r.attempts, r.recent, r.partPractice, r.lastPart]).toEqual([1, [1], 2.75, at]);
  });
  it('leaves accuracy and the review schedule alone after a poor part', () => {
    const at = 1_000_000;
    const solid = [1, 1, 1].reduce<SkillRecord | undefined>((r, acc, i) => applyAttempt(r, 's', { accuracy: acc, mode: 'wait', at: at + i * 3 * DAY_MS }), undefined)!;
    const after = applyAttempt(solid, 's', { accuracy: 0.2, mode: 'wait', at: at + 7 * DAY_MS, weight: 0.5 });
    expect([after.recent, after.step, after.due, after.lastPlayed]).toEqual([solid.recent, solid.step, solid.due, solid.lastPlayed]);
    expect(masteryOf(after, at + 7 * DAY_MS)).toBe('solid');
  });
});
