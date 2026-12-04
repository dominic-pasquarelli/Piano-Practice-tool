import { describe, expect, it } from 'vitest';
import { type KeyValue, ProgressStore, STALE_AFTER_MS } from './index';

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
});
