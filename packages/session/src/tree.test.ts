import { describe, expect, it } from 'vitest';
import { CURRICULUM, LESSONS, PIECES } from '@ppt/curriculum';
import { DAY_MS, type KeyValue, ProgressStore, withHealthDay } from '@ppt/progress';
import { buildSkillMap, buildSkillTree, isUnlocked, lineage, planSession, readyLessons, treeHealth } from './index';

const mem = (): KeyValue => {
  const data: Record<string, string> = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
};
const NOW = new Date(2026, 5, 1, 12).getTime();
/** Good runs on two days, the last `ago` ms before NOW: solid then, and left since. */
const learn = (p: ProgressStore, skill: string, ago = 0): void => {
  for (const [i, at] of [NOW - ago - 2 * DAY_MS, NOW - ago - DAY_MS - 1000, NOW - ago - DAY_MS].entries()) p.record(skill, { accuracy: 1, mode: 'wait', at: at + i });
};
const nodeOf = (m: ReturnType<typeof buildSkillTree>, id: string) => m.nodes.find((n) => n.id === id)!;

describe('buildSkillTree', () => {
  it('has a node for every drill in its track, pieces in their own column, and stages in order', () => {
    const m = buildSkillTree(new ProgressStore(mem()), NOW);
    expect(m.nodes.filter((n) => n.kind === 'drill')).toHaveLength(CURRICULUM.length);
    expect(m.nodes.filter((n) => n.kind === 'piece')).toHaveLength(PIECES.length);
    expect(m.nodes.filter((n) => n.kind === 'lesson')).toHaveLength(LESSONS.length);
    expect(m.columns.map((c) => c.id)).toEqual(['technique', 'theory', 'reading', 'listening', 'rhythm', 'touch', 'pieces']);
    expect(m.stages.map((s) => s.n)).toEqual([0, 1, 2, 3, 4, 5, 6, 8]);
    expect(nodeOf(m, 'scale.up')).toMatchObject({ column: 'technique', stage: 2, upstream: ['five.minor'] });
    expect(nodeOf(m, 'five.minor').downstream).toContain('scale.up');
  });

  it('shows a new player the first drill open, the next skill to practise, and the rest locked', () => {
    const m = buildSkillTree(new ProgressStore(mem()), NOW);
    expect(nodeOf(m, 'orient.fingers')).toMatchObject({ state: 'new', level: 0, health: null, band: null, next: 'orient.fingers.C.R' });
    expect(nodeOf(m, 'orient.find')).toMatchObject({ state: 'locked' });
    expect(nodeOf(m, 'orient.find').next).toBeUndefined();
  });

  it('keeps pieces locked until they are open, unless already played', () => {
    const shut = buildSkillTree(new ProgressStore(mem()), NOW, { pieceOpen: () => false });
    expect(nodeOf(shut, PIECES[0].id).state).toBe('locked');
    const p = new ProgressStore(mem());
    p.record(`piece.${PIECES[0].id}.${PIECES[0].key}.R`, { accuracy: 0.5, mode: 'wait', at: NOW - 1000 });
    expect(nodeOf(buildSkillTree(p, NOW, { pieceOpen: () => false }), PIECES[0].id).state).toBe('started');
  });

  it('gives each node its level and health, and the skill to refresh', () => {
    const p = new ProgressStore(mem());
    learn(p, 'orient.fingers.C.R');
    learn(p, 'orient.fingers.C.L', 30 * DAY_MS);                    // left a month: weak
    const n = nodeOf(buildSkillTree(p, NOW), 'orient.fingers');
    expect(n).toMatchObject({ state: 'started', learned: 2, started: 2, total: 24, weakest: 'orient.fingers.C.L', level: 2 / 24 });   // 12 keys, 2 hands
    expect(n.health).toBeGreaterThan(0.55);
    expect(n.band).toBe('fading');
  });

  it('marks what is built on a weak node at risk, on through nodes that are not strong, and counts it by column', () => {
    const p = new ProgressStore(mem());
    learn(p, 'orient.fingers.C.R', 60 * DAY_MS);
    learn(p, 'orient.fingers.C.L', 60 * DAY_MS);
    const m = buildSkillTree(p, NOW);
    expect(nodeOf(m, 'orient.fingers').band).toBe('weak');
    expect(nodeOf(m, 'orient.find')).toMatchObject({ state: 'new', risk: ['orient.fingers'] });      // open, built on it
    expect(nodeOf(m, 'orient.octaves')).toMatchObject({ state: 'locked', risk: [] });                // not open: no risk shown
    expect(nodeOf(m, 'orient.fingers').risk).toEqual([]);
    expect(m.columns.find((c) => c.id === 'technique')).toMatchObject({ weak: 1, atRisk: 1 });
    expect(lineage(m, 'orient.fingers', 'downstream')).toContain('scale.up');
    expect(lineage(m, 'scale.up', 'upstream')).toContain('orient.fingers');
  });

  it('carries the risk through a node that is fading, and stops it at one that is strong', () => {
    const p = new ProgressStore(mem());
    for (const h of ['R', 'L']) learn(p, `orient.fingers.C.${h}`, 60 * DAY_MS);
    learn(p, 'orient.find.C.R', 12 * DAY_MS);                    // fading
    learn(p, 'orient.octaves.C.B');                              // strong, built on the fading one
    learn(p, 'five.major.C.R');                                  // built on the strong one
    const m = buildSkillTree(p, NOW);
    expect([nodeOf(m, 'orient.find').band, nodeOf(m, 'orient.octaves').band]).toEqual(['fading', 'strong']);
    expect(nodeOf(m, 'orient.octaves').risk).toEqual(['orient.fingers']);
    expect(nodeOf(m, 'five.major').risk).toEqual([]);
  });

  it('shows how a node has grown or faded over the last week, from the health log', () => {
    const p = new ProgressStore(mem());
    learn(p, 'orient.fingers.C.R');
    const today = buildSkillTree(p, NOW);
    const weekAgo = Math.round(new Date(2026, 4, 20).getTime() / DAY_MS);
    const log = withHealthDay({}, weekAgo, { 'orient.fingers': { level: 0, health: null } });
    expect(nodeOf(buildSkillTree(p, NOW, { log }), 'orient.fingers').trend).toBeUndefined();        // nothing then
    const fadedThen = withHealthDay({}, weekAgo, { 'orient.fingers': { level: 0.04, health: 0.8 } });
    expect(nodeOf(buildSkillTree(p, NOW, { log: fadedThen }), 'orient.fingers').trend?.health).toBeCloseTo(0.2);
    const small = withHealthDay({}, weekAgo, { 'orient.fingers': { level: 0.04, health: 0.98 } });
    expect(nodeOf(buildSkillTree(p, NOW, { log: small }), 'orient.fingers').trend).toBeUndefined();  // too small to show
    expect(nodeOf(buildSkillTree(p, NOW, { log: {} }), 'orient.fingers').trend).toBeUndefined();
    expect(treeHealth(today)['orient.fingers']).toEqual({ level: 1 / 24, health: 1 });
  });

  it('puts lessons in their tracks: a drill a lesson opens is built on it, and stays shut until it is done', () => {
    const p = new ProgressStore(mem());
    learn(p, 'orient.fingers.C.R');
    const unread = buildSkillTree(p, NOW, { lessonDone: () => false });
    expect(nodeOf(unread, 'lesson.keys')).toMatchObject({ kind: 'lesson', column: 'theory', stage: 0, state: 'new', downstream: ['orient.find'] });
    expect(nodeOf(unread, 'orient.find')).toMatchObject({ state: 'locked', upstream: ['lesson.keys', 'orient.fingers'] });
    expect(nodeOf(unread, 'lesson.inversions').state).toBe('locked');                    // the triads lesson comes first
    expect(readyLessons(unread, p, NOW)).toEqual([{ lesson: 'lesson.keys', opens: ['orient.find'] }]);
    const read = buildSkillTree(p, NOW, { lessonDone: (id) => id === 'lesson.keys' });
    expect(nodeOf(read, 'lesson.keys')).toMatchObject({ state: 'done', level: 1 });
    expect(nodeOf(read, 'orient.find')).toMatchObject({ state: 'new', next: 'orient.find.C.R' });
    expect(readyLessons(read, p, NOW)).toEqual([]);
    expect(Object.keys(treeHealth(read))).not.toContain('lesson.keys');
  });

  it('keeps a drill a lesson opens out of sessions and locked on the map until the lesson is done', () => {
    const p = new ProgressStore(mem());
    learn(p, 'orient.fingers.C.R');
    learn(p, 'orient.fingers.C.L');
    const ref = { drill: 'orient.find', key: 'C', hand: 'R' as const };
    expect(isUnlocked(ref, p, NOW, undefined, () => false)).toBe(false);
    expect(isUnlocked(ref, p, NOW)).toBe(true);
    const fresh = (lessonDone: (id: string) => boolean) => planSession(p, { now: NOW, lessonDone }).filter((i) => i.reason === 'new').map((i) => i.skill);
    expect(fresh(() => false)).not.toContain('orient.find.C.R');
    expect(fresh(() => true)).toContain('orient.find.C.R');
    const find = buildSkillMap(p, NOW, undefined, () => false).stages[0].rows.find((r) => r.drill === 'orient.find')!;
    expect(find.cells[0][0].state).toBe('locked');
  });

  it('never shuts a drill already started: a lesson added after it was played does not lock its next keys', () => {
    const p = new ProgressStore(mem());
    for (const s of ['orient.fingers.C.R', 'orient.fingers.C.L', 'orient.find.C.R']) learn(p, s);
    const unread = () => false;
    expect(isUnlocked({ drill: 'orient.find', key: 'C', hand: 'L' }, p, NOW, undefined, unread)).toBe(true);
    expect(nodeOf(buildSkillTree(p, NOW, { lessonDone: unread }), 'orient.find').next).toBe('orient.find.G.R');
    expect(planSession(p, { now: NOW, lessonDone: unread }).filter((i) => i.reason === 'new').map((i) => i.skill)).toContain('orient.find.G.R');
  });
});
