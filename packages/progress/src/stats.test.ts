import { describe, expect, it } from 'vitest';
import type { DayLog, PracticeDays } from './practice';
import { skillProgress, solidBefore, weekOf, weeklySeries } from './stats';

const MIN = 60_000;
/** Sunday 4 January 2026, as a day number. */
const SUN = Date.UTC(2026, 0, 4) / 86_400_000;
const log = (ms: number, extra: Partial<DayLog> = {}): DayLog => ({ ms, notes: 1, areas: {}, runs: 0, good: 0, ...extra });

describe('weekly stats', () => {
  it('finds the start of the week for either first weekday', () => {
    expect(weekOf(SUN + 3, 0)).toBe(SUN);
    expect(weekOf(SUN + 3, 1)).toBe(SUN + 1);
    expect(weekOf(SUN, 1)).toBe(SUN - 6);
  });

  it('adds up weeks, averages accuracy by run and carries the solid count forward', () => {
    const days: PracticeDays = {
      [SUN - 20]: log(5 * MIN, { solid: 2 }),                                        // before the window
      [SUN + 1]: log(10 * MIN, { runs: 3, good: 2, skills: { a: { runs: 3, total: 2.4, best: 1, recall: 1 } }, solid: 3 }),
      [SUN + 2]: log(20 * MIN, { runs: 1, good: 1, skills: { b: { runs: 1, total: 1, best: 1 } } }),
      [SUN + 14]: log(15 * MIN, { runs: 2, good: 0 }),                               // runs saved before the log kept skills
    };
    const weeks = weeklySeries(days, SUN + 15, 3);
    expect(weeks.map((w) => w.start)).toEqual([SUN, SUN + 7, SUN + 14]);
    expect(weeks[0]).toEqual({ start: SUN, ms: 30 * MIN, days: 2, runs: 4, good: 3, accuracy: 0.85, solid: 3, recall: 1 });
    expect(weeks[1]).toMatchObject({ ms: 0, days: 0, accuracy: null, solid: 3 });
    expect(weeks[2]).toMatchObject({ ms: 15 * MIN, runs: 2, accuracy: null, solid: 3 });
    expect(weeklySeries(days, SUN + 15, 1, 0)[0].start).toBe(SUN + 14);
    expect(weeklySeries({}, SUN, 2)[1]).toMatchObject({ solid: null, accuracy: null, ms: 0 });
    expect([solidBefore(days, SUN), solidBefore(days, SUN + 2), solidBefore(days, SUN - 20)]).toEqual([2, 3, null]);
  });

  it('skips days after today', () => {
    const days = { [SUN + 5]: log(MIN) };
    expect(weeklySeries(days, SUN + 3, 1)[0].ms).toBe(0);
  });
});

describe('skill progress', () => {
  it('compares each skill’s first day with its latest, most improved first', () => {
    const days: PracticeDays = {
      [SUN]: log(MIN, { skills: { a: { runs: 2, total: 1.2, best: 0.7 }, b: { runs: 1, total: 0.9, best: 0.9, bestBpm: 60 } } }),
      [SUN + 3]: log(MIN, { skills: { b: { runs: 2, total: 1.9, best: 1, bestBpm: 72, recall: 2 } } }),
      [SUN + 5]: log(MIN, { skills: { a: { runs: 1, total: 0.95, best: 0.95 } } }),
    };
    const [a, b] = skillProgress(days);
    expect(a).toMatchObject({ skill: 'a', runs: 3, days: 2, firstDay: SUN, lastDay: SUN + 5, first: 0.6, latest: 0.95, recall: 0 });
    expect(a.change).toBeCloseTo(0.35);
    expect(b).toMatchObject({ skill: 'b', runs: 3, days: 2, first: 0.9, latest: 0.95, firstBpm: 60, bestBpm: 72, recall: 2 });
  });
});
