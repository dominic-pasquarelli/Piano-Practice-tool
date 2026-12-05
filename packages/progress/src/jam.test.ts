import { describe, expect, it } from 'vitest';
import { JamStatsStore, MIN_ECHO_CALLS, applyJamRun, emptyRun, runEcho } from './index';

const run = (over: Partial<ReturnType<typeof emptyRun>>) => ({ ...emptyRun(), ...over });

describe('jam stats', () => {
  it('adds up time, dots-off time and calls across runs', () => {
    const a = applyJamRun(undefined, 'jam.1564.C', run({ ms: 60_000, dotsOffMs: 20_000, calls: 4, answered: 3 }), 1);
    const b = applyJamRun(a, 'jam.1564.C', run({ ms: 30_000, dotsOffMs: 30_000, calls: 2, answered: 2 }), 2);
    expect(b).toMatchObject({ runs: 2, ms: 90_000, dotsOffMs: 50_000, calls: 6, answered: 5, bestEcho: null, lastPlayed: 2 });
  });

  it('keeps the best echo score of runs with enough echo calls', () => {
    expect(runEcho(run({ echoCalls: MIN_ECHO_CALLS - 1, echoMatched: 3, echoTotal: 3 }))).toBeNull();
    const a = applyJamRun(undefined, 'j', run({ echoCalls: 4, echoMatched: 12, echoTotal: 16 }), 1);
    expect(a.bestEcho).toBe(0.75);
    const b = applyJamRun(a, 'j', run({ echoCalls: 4, echoMatched: 8, echoTotal: 16 }), 2);
    expect(b.bestEcho).toBe(0.75);
    const c = applyJamRun(b, 'j', run({ echoCalls: 1, echoMatched: 4, echoTotal: 4 }), 3);   // too short to count
    expect(c.bestEcho).toBe(0.75);
  });

  it('persists, and survives corrupt storage', () => {
    const mem: Record<string, string> = {};
    const kv = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
    const store = new JamStatsStore(kv);
    let heard = 0;
    store.subscribe(() => heard++);
    store.record('jam.251.F', run({ ms: 1000 }), 5);
    expect(new JamStatsStore(kv).get('jam.251.F')?.ms).toBe(1000);
    expect(heard).toBe(1);
    mem['ppt.jamStats.v1'] = '{oops';
    expect(new JamStatsStore(kv).all()).toEqual([]);
  });
});
