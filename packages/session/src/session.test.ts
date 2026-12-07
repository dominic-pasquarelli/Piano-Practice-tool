import { describe, expect, it } from 'vitest';
import { DAY_MS, type KeyValue, ProgressStore, type SkillRecord, applyAttempt } from '@ppt/progress';
import { planMore, planSession } from './index';

const mem = (): KeyValue => {
  const data: Record<string, string> = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
};
const NOW = 100 * DAY_MS;
/**
 * Progress with each skill played `times` times at `accuracy`, the last time `daysAgo` days before NOW.
 * The attempts are dated a day apart, as solid needs good runs on two days; the review schedule is the
 * one recorded with the attempts a minute apart, so `daysAgo` alone sets how due a skill is.
 */
function store(entries: [skill: string, accuracy: number, daysAgo: number, times?: number][]): ProgressStore {
  const kv = mem(), records: Record<string, SkillRecord> = {};
  for (const [skill, accuracy, daysAgo, times = 3] of entries) {
    let r: SkillRecord | undefined;
    for (let i = times - 1; i >= 0; i--) r = applyAttempt(r, skill, { accuracy, mode: 'wait', at: NOW - daysAgo * DAY_MS - i * 60_000 });
    records[skill] = { ...r!, recentAt: r!.recentAt!.map((t, k, all) => t - (all.length - 1 - k) * DAY_MS) };
  }
  kv.setItem('ppt.progress.v1', JSON.stringify(records));
  return new ProgressStore(kv);
}
const plan = (s: ProgressStore, size?: number) => planSession(s, { now: NOW, size }).map((i) => `${i.reason}:${i.skill}`);

describe('planSession', () => {
  it('offers no new skills from a stage that is not open yet, and puts refresh items first in their condition', () => {
    const s = store([]);
    const onlyZero = planSession(s, { now: NOW, stageOpen: (n) => n === 0, size: 12 });
    expect(onlyZero.every((i) => i.drill.startsWith('orient.'))).toBe(true);
    const p = planSession(s, { now: NOW, refresh: [{ skill: 'scale.up.G.L', see: 'staff' }, { skill: 'five.major.C.R', see: 'memory' }, { skill: 'five.minor.C.R', see: 'memory' }] });
    expect(p.slice(0, 3).map((i) => [i.reason, i.skill, i.see])).toEqual([
      ['refresh', 'scale.up.G.L', 'staff'], ['refresh', 'five.major.C.R', 'memory'], ['new', 'orient.fingers.C.R', undefined],
    ]);
    // A skill missed twice (from memory and from the staff) is one item, and the next missed skill still comes in.
    const twice = planSession(s, { now: NOW, refresh: [{ skill: 'five.major.C.R', see: 'memory' }, { skill: 'five.major.C.R', see: 'staff' }, { skill: 'five.minor.C.R', see: 'memory' }] });
    expect(twice.filter((i) => i.reason === 'refresh').map((i) => [i.skill, i.see])).toEqual([['five.major.C.R', 'memory'], ['five.minor.C.R', 'memory']]);
  });

  it('leaves pieces out, however due or half-learned they are', () => {
    const s = store([['piece.ode-to-joy.C.R', 1, 30], ['piece.lightly-row.C.B', 0.5, 1], ['five.major.C.R', 1, 30]]);
    const p = planSession(s, { now: NOW, size: 12 });
    expect(p.some((i) => i.drill.startsWith('piece.'))).toBe(false);
    expect(p[0].skill).toBe('five.major.C.R');                    // the drill due as long is still reviewed
  });

  it('fills a first session with new skills in curriculum order', () => {
    expect(plan(store([]))).toEqual([
      'new:orient.fingers.C.R', 'new:orient.fingers.C.L', 'new:orient.fingers.G.R', 'new:orient.find.C.R', 'new:orient.fingers.G.L',
    ]);
  });
  it('puts due reviews first, then exactly one new skill when there is enough to review', () => {
    const s = store([
      ['five.major.C.R', 1, 2], ['five.major.C.L', 1, 3], ['five.major.G.R', 1, 2], ['five.minor.C.R', 1, 2],
      ['five.major.C.B', 1, 2], ['five.major.D.R', 1, 2],
    ]);
    const p = planSession(s, { now: NOW });
    expect(p.map((i) => i.reason)).toEqual(['review', 'review', 'review', 'review', 'new']);
    expect(p[0].skill).toBe('five.major.C.L');                   // most overdue first
    expect(p.filter((i) => i.reason === 'new')).toHaveLength(1);
  });
  it('only offers the strict new skill when its prerequisites are solid', () => {
    const p = plan(store([['orient.fingers.C.R', 1, 0]]));
    expect(p[0]).toBe('new:orient.fingers.C.L');                  // C.R is solid, so C.L is the strict new skill
    expect(p.every((x) => x.startsWith('new:'))).toBe(true);       // nothing due or learning: topped up with new skills
    expect(p).not.toContain('practice:orient.fingers.C.R');        // C.R is not due yet
  });
  it('practises skills still being learned, least recently played first', () => {
    const s = store([['five.major.C.R', 0.5, 0.1], ['five.major.C.L', 0.5, 0.2]]);
    expect(plan(s).filter((x) => x.startsWith('practice:'))).toEqual(['practice:five.major.C.L', 'practice:five.major.C.R']);
  });
  it('ignores progress for drills that no longer exist and records what mastery was', () => {
    const s = store([['retired.drill.C.R', 1, 5], ['five.major.C.R', 0.5, 0.1]]);
    const p = planSession(s, { now: NOW, size: 2 });
    expect(p.map((i) => i.skill)).not.toContain('retired.drill.C.R');
    expect(p.find((i) => i.skill === 'five.major.C.R')?.before).toBe('learning');
  });
  it('respects the size', () => {
    expect(plan(store([]), 2)).toHaveLength(2);
  });
  it('leaves out skipped skills, and still fills the session', () => {
    const p = planSession(store([]), { now: NOW, skip: ['orient.fingers.C.R', 'orient.fingers.C.L'] }).map((i) => i.skill);
    expect(p).toHaveLength(5);
    expect(p).not.toContain('orient.fingers.C.R');
    expect(p).not.toContain('orient.fingers.C.L');
  });
});

describe('planMore', () => {
  it('plans drills not yet played in the session', () => {
    const s = store([['five.major.C.R', 0.5, 0.1], ['five.major.C.L', 0.5, 0.2]]);
    const first = planSession(s, { now: NOW }).map((i) => i.skill);
    const more = planMore(s, first, { now: NOW }).map((i) => i.skill);
    expect(more).toHaveLength(5);
    expect(more.filter((x) => first.includes(x))).toEqual([]);
  });
  it('comes round to the same skills when nothing else is open', () => {
    const s = store([['orient.fingers.C.R', 0.5, 0.1]]);
    const open = (n: number): boolean => n < 0;                       // no stage open: only what has been played
    expect(planMore(s, ['orient.fingers.C.R'], { now: NOW, stageOpen: open }).map((i) => i.skill)).toEqual(['orient.fingers.C.R']);
  });
});
