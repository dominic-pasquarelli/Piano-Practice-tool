import { describe, expect, it } from 'vitest';
import { DAY_MS, type KeyValue, ProgressStore, STALE_AFTER_MS, type SkillRecord, applyAttempt, dueAt, isDue } from './index';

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
    for (let i = 0; i < 3; i++) s.record('x', { accuracy: 0.95, mode: 'tempo', bpm: 60 + i * 10, at: 10 });
    expect(s.mastery('x', 11)).toBe('solid');
    expect(s.get('x')).toMatchObject({ attempts: 5, best: 1, bestBpm: 80 });
    expect(s.mastery('x', 11 + STALE_AFTER_MS)).toBe('stale');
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
});
