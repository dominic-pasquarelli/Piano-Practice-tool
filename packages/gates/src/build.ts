/**
 * Building a stage test or a spot check: items drawn at random from the test set, in mixed order, with about
 * a quarter from earlier passed stages, weighted towards what is weak or least recently played. Pure: the
 * random numbers come from `rand`, so a test can be rebuilt from a seed.
 */
import { GATES, type GateSection, type GateSpec, type SkillRef, drillById, isListening } from '@ppt/curriculum';
import { DAY_MS, type ProgressView } from '@ppt/progress';
import { CHECK_ITEMS, type GateBook, GUIDED_WAIT_MS, testSet } from './rules';

/** Share of each section drawn from earlier stages, once there are any. */
export const EARLIER_SHARE = 0.25;

/** One item of a test, ready to play. */
export interface TestItem extends SkillRef {
  skill: string;
  see: GateSection;
  /** The stage whose test set it comes from. */
  stage: number;
  timing: 'wait' | 'tempo';
  bpm?: number;
}

/** A small seeded random number generator (mulberry32): the same seed gives the same test. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Can this drill be tested this way? Listening drills go in the listening section only, and only they do.
 * Drills that are always played from the name have no staff to read.
 */
export function fits(drill: string, see: GateSection): boolean {
  const d = drillById(drill);
  if (!d) return false;
  if (see === 'listening' || isListening(d)) return see === 'listening' && isListening(d);
  return see !== 'staff' || !d.recall;
}

/** Listening drills and drills played from the name alone are never played at tempo. */
const untimed = (drill: string): boolean => { const d = drillById(drill); return !d || !!d.recall || isListening(d); };

/**
 * How much an item needs checking: more for low recent accuracy, a long time since it was played, a place on
 * the refresh list, and for stages with a strike against them.
 */
export function needWeight(skill: string, see: GateSection, stage: number, book: GateBook, progress: ProgressView, now: number): number {
  const r = progress.get(skill);
  const recent = r?.recent.length ? r.recent.reduce((a, b) => a + b, 0) / r.recent.length : 0.5;
  const idleDays = r ? Math.max(0, (now - r.lastPlayed) / DAY_MS) : 30;
  const refresh = book.refresh.some((f) => f.skill === skill && f.see === see) ? 3 : 0;
  const struck = (book.gates[stage]?.strikes.length ?? 0) > 0 ? 1 : 0;
  return 1 + (1 - recent) * 4 + Math.min(idleDays, 60) / 15 + refresh + struck;
}

/** `n` items drawn without replacement, each with chance in proportion to its weight. */
export function weightedPick<T>(pool: { item: T; weight: number }[], n: number, rand: () => number): T[] {
  const left = [...pool], out: T[] = [];
  while (out.length < n && left.length) {
    const total = left.reduce((a, p) => a + p.weight, 0);
    let x = rand() * total, i = 0;
    while (i < left.length - 1 && x >= left[i].weight) { x -= left[i].weight; i++; }
    out.push(left[i].item);
    left.splice(i, 1);
  }
  return out;
}

/** Spread picks over drills and hands: take one per drill-and-hand before a second from any. */
function spread<T extends SkillRef>(items: T[], n: number): T[] {
  const out: T[] = [], seen = new Map<string, number>();
  for (let round = 0; out.length < n && round < items.length; round++) {
    for (const it of items) {
      if (out.length >= n || out.includes(it)) continue;
      const k = `${it.drill}|${it.hand}`;
      if ((seen.get(k) ?? 0) === round) { out.push(it); seen.set(k, round + 1); }
    }
  }
  return out;
}

const playAs = (spec: GateSpec | undefined, drill: string): { timing: 'wait' | 'tempo'; bpm?: number } =>
  spec?.bpm && !untimed(drill) ? { timing: 'tempo', bpm: spec.bpm } : { timing: 'wait' };

/** Earlier stages whose test was taken: their items are mixed in. */
const earlierSpecs = (stage: number, book: GateBook, gates: GateSpec[]): GateSpec[] =>
  gates.filter((g) => g.stage < stage && book.gates[g.stage]?.history.length);

/** A stage test: each section's items, a quarter from earlier stages, all in one mixed order. */
export function buildTest(spec: GateSpec, book: GateBook, progress: ProgressView, now: number, rand: () => number, gates: GateSpec[] = GATES): TestItem[] {
  const own = testSet(spec), earlier = earlierSpecs(spec.stage, book, gates);
  const recentlyGuided = (skill: string): boolean => { const g = progress.get(skill)?.lastGuided; return g != null && now < g + GUIDED_WAIT_MS; };
  const items: TestItem[] = [];
  const taken = (skill: string, see: GateSection): boolean => items.some((i) => i.skill === skill && i.see === see);
  for (const { see, items: n } of spec.sections) {
    const pool = earlier.flatMap((g) => testSet(g).filter((s) => fits(s.drill, see) && !recentlyGuided(s.skill)).map((s) => ({ s, g })));
    const fromEarlier = pool.length ? Math.max(1, Math.round(n * EARLIER_SHARE)) : 0;
    const old = weightedPick(pool.filter(({ s }) => !taken(s.skill, see)).map((p) => ({ item: p, weight: needWeight(p.s.skill, see, p.g.stage, book, progress, now) })), fromEarlier, rand);
    old.forEach(({ s, g }) => items.push({ ...s, see, stage: g.stage, ...playAs(g, s.drill) }));
    const mine = spread(shuffle(own.filter((s) => fits(s.drill, see) && !taken(s.skill, see)), rand), n - old.length);
    mine.forEach((s) => items.push({ ...s, see, stage: spec.stage, ...playAs(spec, s.drill) }));
  }
  return shuffle(items, rand);
}

/** A spot check of a passed stage: a few of its items, weakest most likely, in any section. */
export function buildCheck(spec: GateSpec, book: GateBook, progress: ProgressView, now: number, rand: () => number, size = CHECK_ITEMS): TestItem[] {
  const sees = spec.sections.map((s) => s.see);
  const pool = testSet(spec).flatMap((s) => sees.filter((see) => fits(s.drill, see)).map((see) => ({ s, see })));
  const picked = weightedPick(pool.map((p) => ({ item: p, weight: needWeight(p.s.skill, p.see, spec.stage, book, progress, now) })), size, rand);
  return picked.map(({ s, see }) => ({ ...s, see, stage: spec.stage, ...playAs(spec, s.drill) }));
}
