import { describe, expect, it } from 'vitest';
import {
  DAY_MS, HEALTH_FLOOR, HealthLogStore, type KeyValue, type ProgressView, type SkillRecord, applyAttempt, bandOf, groupHealth, healthTrend, masteryOf,
  skillHealth, skillLevel, staleAt, withHealthDay,
} from './index';

const day = (d: number, hour = 18): number => new Date(2026, 0, 5 + d, hour).getTime();   // local time
const play = (r: SkillRecord | undefined, at: number, accuracy = 1): SkillRecord => applyAttempt(r, 'x', { accuracy, mode: 'wait', at });
/** Three good runs on two days: solid, its review due a day after the last. */
const young = (): SkillRecord => play(play(play(undefined, day(0)), day(0, 19)), day(1));
const view = (records: SkillRecord[]): ProgressView => ({ get: (s) => records.find((r) => r.skill === s), all: () => records });

describe('skill health', () => {
  it('is full until the review is due, slips to 0.7 by the time the skill goes stale, then halves its way to 0.3 every two weeks', () => {
    const r = young();
    expect(skillHealth(undefined, day(1))).toBeNull();
    expect(skillHealth(r, day(2))).toBe(1);                                              // due now
    expect(skillHealth(r, staleAt(r))).toBeCloseTo(0.7);
    expect(masteryOf(r, staleAt(r) + 1)).toBe('stale');
    expect(skillHealth(r, staleAt(r) + 14 * DAY_MS)).toBeCloseTo(0.5);
    expect(skillHealth(r, staleAt(r) + 400 * DAY_MS)).toBeCloseTo(HEALTH_FLOOR);
  });

  it('bands it: a young skill fades after about 10 days unplayed and is weak after about 3½ weeks; a stale skill is never strong', () => {
    const r = young();
    expect(bandOf(skillHealth(r, day(1) + 9 * DAY_MS)!)).toBe('strong');
    expect(bandOf(skillHealth(r, day(1) + 11 * DAY_MS)!)).toBe('fading');
    expect(bandOf(skillHealth(r, day(1) + 23 * DAY_MS)!)).toBe('fading');
    expect(bandOf(skillHealth(r, day(1) + 25 * DAY_MS)!)).toBe('weak');
    expect(bandOf(skillHealth(r, staleAt(r) + 1)!)).not.toBe('strong');
  });

  it('fades more slowly once it has been reviewed on time, out to its 16-day interval', () => {
    let r = young();
    for (const d of [2, 5, 12, 28]) r = play(r, day(d));                                    // each review when due
    expect(r.step).toBe(3);
    const last = day(28);
    expect(bandOf(skillHealth(r, last + 20 * DAY_MS)!)).toBe('strong');
    expect(bandOf(skillHealth(r, last + 22 * DAY_MS)!)).toBe('fading');
    expect(bandOf(skillHealth(r, last + 31 * DAY_MS)!)).toBe('fading');
    expect(bandOf(skillHealth(r, last + 34 * DAY_MS)!)).toBe('weak');
  });

  it('fades a skill being learned too, once it is left', () => {
    const r = play(undefined, day(0), 0.5);
    expect(bandOf(skillHealth(r, day(5))!)).toBe('strong');
    expect(bandOf(skillHealth(r, day(30))!)).toBe('weak');
  });

  it('levels it: 0 new, 0.3 to 0.7 while learning by its good runs, 1 learned', () => {
    let r = play(undefined, day(0), 0.5);
    expect([skillLevel(undefined), skillLevel(r)]).toEqual([0, 0.3]);
    r = play(r, day(0, 19));
    expect(skillLevel(r)).toBeCloseTo(0.3 + 0.4 / 3);
    r = play(play(r, day(0, 20)), day(0, 21));
    expect(skillLevel(r)).toBeCloseTo(0.7);                                               // every run good, but on one day
    expect(skillLevel(play(r, day(1)))).toBe(1);
    expect(skillLevel(applyAttempt(undefined, 'p', { accuracy: 1, mode: 'tempo', bpm: 80, target: 80, at: day(0) }))).toBe(0.5);
  });
});

describe('group health', () => {
  it('takes the level over every skill, the health over those started, and names the weakest', () => {
    const a = young(), b = { ...play(undefined, day(0), 0.5), skill: 'y' };
    const g = groupHealth(['x', 'y', 'z', 'w'], view([a, b]), day(1) + 20 * DAY_MS);
    expect(g).toMatchObject({ started: 2, learned: 1, total: 4, weakest: 'y' });
    expect(g.level).toBeCloseTo((1 + 0.3) / 4);
    expect(g.health).toBeCloseTo((skillHealth(a, day(1) + 20 * DAY_MS)! + skillHealth(b, day(1) + 20 * DAY_MS)!) / 2);
    expect(groupHealth(['z'], view([]), 0)).toEqual({ level: 0, health: null, started: 0, learned: 0, total: 1 });
  });
});

describe('health log', () => {
  it('keeps a day\'s entry, replacing it the same day, leaves out what is not started, and drops old days', () => {
    let log = withHealthDay({}, 100, { a: { level: 0.123, health: 0.987 }, b: { level: 0, health: null } });
    expect(log).toEqual({ 100: { a: [0.12, 0.99] } });
    log = withHealthDay(log, 100, { a: { level: 0.2, health: 1 } });
    expect(log).toEqual({ 100: { a: [0.2, 1] } });
    log = withHealthDay(log, 250, { a: { level: 0.5, health: 1 } }, 120);
    expect(Object.keys(log)).toEqual(['250']);
  });

  it('gives the change since the latest entry a week back or more', () => {
    const log = { 90: { a: [0.2, 1] }, 93: { a: [0.4, 0.9] }, 98: { a: [0.5, 0.95] } } as const;
    const days = log as unknown as Parameters<typeof healthTrend>[0];
    const t = healthTrend(days, 'a', 100, { level: 0.6, health: 0.7 })!;
    expect([t.level, t.health].map((x) => Math.round(x * 100) / 100)).toEqual([0.2, -0.2]);   // against day 93
    expect(healthTrend(days, 'b', 100, { level: 0.6, health: 0.7 })).toBeUndefined();
    expect(healthTrend(days, 'a', 95, { level: 0.6, health: 0.7 })).toBeUndefined();
  });

  it('is saved', () => {
    const data: Record<string, string> = {};
    const kv: KeyValue = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
    new HealthLogStore(kv).record(5, { a: { level: 1, health: 1 } });
    expect(new HealthLogStore(kv).days).toEqual({ 5: { a: [1, 1] } });
  });
});
