import { describe, expect, it } from 'vitest';
import { days, duration, goalText, trend, versus } from './practiceText';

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
});
