import { describe, expect, it } from 'vitest';
import type { DayLog, PracticeDays } from './practice';
import { MILESTONE_HOURS, personalBests } from './records';

const MIN = 60_000, HOUR = 60 * MIN;
/** Sunday 4 January 2026, as a day number. */
const SUN = Date.UTC(2026, 0, 4) / 86_400_000;
const log = (ms: number): DayLog => ({ ms, notes: 1, areas: {}, runs: 0, good: 0 });
const days = (entries: [day: number, ms: number][]): PracticeDays => Object.fromEntries(entries.map(([d, ms]) => [d, log(ms)]));

describe('personal bests', () => {
  it('finds the best day, best week, longest streak and time in all', () => {
    const p = personalBests(days([[SUN, 10 * MIN], [SUN + 1, 30 * MIN], [SUN + 2, 5 * MIN], [SUN + 8, 20 * MIN], [SUN + 9, 20 * MIN]]), SUN + 9);
    expect(p.bestDay).toEqual({ day: SUN + 1, ms: 30 * MIN });
    expect(p.bestWeek).toEqual({ start: SUN, ms: 45 * MIN });
    expect(p.bestStreak).toBe(3);
    expect(p.totalMs).toBe(85 * MIN);
    expect(p.reached).toEqual([1]);
    expect(p.next).toBe(5);
  });

  it('weeks follow the first weekday, and days under a minute do not make a streak', () => {
    // Saturday and Sunday: one week if weeks start on Monday, two if they start on Sunday.
    const d = days([[SUN - 1, 20 * MIN], [SUN, 20 * MIN], [SUN + 1, 30 * 1000]]);
    expect(personalBests(d, SUN + 1, 1).bestWeek).toEqual({ start: SUN - 6, ms: 40 * MIN });
    expect(personalBests(d, SUN + 1, 0).bestWeek?.ms).toBe(20 * MIN + 30 * 1000);
    expect(personalBests(d, SUN + 1).bestStreak).toBe(2);
  });

  it('marks today only for records it sets, and only once there is an earlier one to beat', () => {
    // The very first day beats nothing.
    expect(personalBests(days([[SUN, 50 * MIN]]), SUN).today).toEqual({ day: false, week: false, streak: false, milestones: [] });
    // A longer day than any before; a week beating the one before; a streak past the earlier one.
    const d = days([[SUN - 7, 10 * MIN], [SUN - 6, 10 * MIN], [SUN + 1, 5 * MIN], [SUN + 2, 5 * MIN], [SUN + 3, 15 * MIN]]);
    expect(personalBests(d, SUN + 3).today).toEqual({ day: true, week: true, streak: true, milestones: [] });
    // A tie is not a record; nor is a streak equal to the best.
    const tie = days([[SUN - 7, 10 * MIN], [SUN - 6, 10 * MIN], [SUN + 2, 5 * MIN], [SUN + 3, 10 * MIN]]);
    expect(personalBests(tie, SUN + 3).today).toEqual({ day: false, week: false, streak: false, milestones: [] });
    // Nothing played today: no records today, even in a record week.
    expect(personalBests(d, SUN + 4).today).toEqual({ day: false, week: false, streak: false, milestones: [] });
  });

  it('marks the milestones today crossed', () => {
    const d = days([[SUN, 50 * MIN], [SUN + 1, 4 * HOUR + 20 * MIN]]);
    const p = personalBests(d, SUN + 1);
    expect(p.today.milestones).toEqual([1, 5]);
    expect(p.reached).toEqual([1, 5]);
    expect(p.next).toBe(10);
    // After the last milestone there is no next one.
    expect(personalBests(days([[SUN, (MILESTONE_HOURS[MILESTONE_HOURS.length - 1] + 1) * HOUR]]), SUN).next).toBeNull();
  });

  it('ignores days after today', () => {
    expect(personalBests(days([[SUN, 10 * MIN], [SUN + 5, 90 * MIN]]), SUN).bestDay).toEqual({ day: SUN, ms: 10 * MIN });
  });
});
