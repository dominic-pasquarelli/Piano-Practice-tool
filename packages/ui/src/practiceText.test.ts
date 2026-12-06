import { describe, expect, it } from 'vitest';
import { days, duration, goalText, trend, versus, hoursText, newRecordsText, nextMilestoneText } from './practiceText';

const MIN = 60_000;

describe('practice time in words', () => {
  it('says how long, in minutes and hours', () => {
    expect([0, 20_000, MIN, 12.4 * MIN, 60 * MIN, 65 * MIN, 125 * MIN].map(duration))
      .toEqual(['0 min', 'under a minute', '1 min', '12 min', '1 h', '1 h 5 min', '2 h 5 min']);
  });
  it('compares two amounts by whole minutes', () => {
    expect(versus(16 * MIN, 10 * MIN, 'yesterday')).toBe('6 min more than yesterday');
    expect(versus(10 * MIN, 75 * MIN, 'the week before')).toBe('1 h 5 min less than the week before');
    expect(versus(10 * MIN, 10.2 * MIN, 'yesterday')).toBe('about the same as yesterday');
    expect([trend(5 * MIN, 2 * MIN), trend(MIN, 3 * MIN), trend(MIN, MIN + 10_000)]).toEqual(['up', 'down', 'same']);
  });
  it('counts days and a goal', () => {
    expect([days(1), days(5)]).toEqual(['1 day', '5 days']);
    expect(goalText(12.7 * MIN, 15 * MIN)).toBe('12 of 15 min');
    expect(goalText(18 * MIN, 15 * MIN)).toBe('Goal reached: 18 min');
  });

  it('names the records today set, and the next milestone', () => {
    const values = { dayMs: 44 * 60_000, weekMs: 253 * 60_000, streak: 12 };
    expect(newRecordsText({ day: true, week: true, streak: true, milestones: [1, 5] }, values))
      .toEqual(['best day (44 min)', 'best week (4 h 13 min)', 'longest streak (12 days)', '1 hour in all', '5 hours in all']);
    expect(newRecordsText({ day: false, week: false, streak: false, milestones: [] }, values)).toEqual([]);
    expect(hoursText(25)).toBe('25 hours');
    expect(nextMilestoneText(25, 21 * 3_600_000 + 50 * 60_000)).toBe('25 hours in all, 3 h 10 min to go');
    expect(nextMilestoneText(null, 0)).toBeNull();
  });
});
