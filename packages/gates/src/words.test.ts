import { describe, expect, it } from 'vitest';
import { statusWords } from './words';

const when = { date: (ms: number) => `D${ms}`, time: (ms: number) => `T${ms}` };
const H = 3600 * 1000;

describe('stage test status in words', () => {
  it('says what is missing, what to wait for and what can be taken now', () => {
    expect(statusWords({ state: 'locked', missing: 12, total: 30 }, when, 0)).toEqual({ text: 'Opens when 12 more of its 30 skills are solid.', canTake: false });
    expect(statusWords({ state: 'blocked', by: 1 }, when, 0).text).toBe('Waits for the stage 1 retest.');
    expect(statusWords({ state: 'ready', passes: 0, retest: false }, when, 0)).toEqual({ text: 'Ready. 2 passes on different days needed.', canTake: true });
    expect(statusWords({ state: 'ready', passes: 1, retest: true }, when, 0).text).toBe('Ready. Retest: pass 1 of 2 done.');
    expect(statusWords({ state: 'wait', until: 5 * H, reason: 'today', passes: 1, retest: false }, when, 0).text)
      .toBe('Pass 1 of 2 done. Ready tomorrow. One attempt a day.');
    expect(statusWords({ state: 'passed', at: 1, checkDue: 2 }, when, 0).text).toBe('Passed D1. Next spot check D2.');
    expect(statusWords({ state: 'passed', at: 1, checkDue: Infinity }, when, 0).text).toBe('Passed D1.');
    expect(statusWords({ state: 'check', due: 0 }, when, 0)).toEqual({ text: 'A short spot check is due.', canTake: true });
  });
});
