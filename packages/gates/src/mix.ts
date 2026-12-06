/**
 * Practice mixes: open-ended practice that keeps changing. One stage (individual practice), or everything
 * from the stages whose test was taken (global practice). Items are picked by need (weak, missed in a test,
 * not played for a while) and rotate through ways of playing, so the same drill comes back read from the
 * staff, from memory, or at tempo. Pure: progress, the test record and random numbers are passed in.
 */
import { DRILLS, GATES, type GateSpec, type HandChoice, KEY_ORDER, STAGES, type SkillRef, drillById, isListening, isSightReading, skillOf } from '@ppt/curriculum';
import { DAY_MS, type ProgressView } from '@ppt/progress';
import { needWeight, shuffle, weightedPick } from './build';
import { type GateBook, PASS_MARK } from './rules';

/** How a mix item is shown: lit keys, the staff alone, or nothing; listening drills are heard. */
export type MixSight = 'keys' | 'staff' | 'memory' | 'listening';

/** Ways of playing a mix rotates through. */
export const MIX_FORMATS: { see: MixSight; timing: 'wait' | 'tempo' }[] = [
  { see: 'staff', timing: 'wait' }, { see: 'memory', timing: 'wait' }, { see: 'keys', timing: 'tempo' },
  { see: 'memory', timing: 'tempo' }, { see: 'staff', timing: 'tempo' }, { see: 'keys', timing: 'wait' },
];
export const MIX_SIZE = 8;

/** Why an item is in the mix. */
export type MixWhy = 'missed' | 'weak' | 'idle' | 'variety';

export interface MixItem extends SkillRef {
  skill: string;
  see: MixSight;
  timing: 'wait' | 'tempo';
  stage: number;
  why: MixWhy;
}

export type MixScope = { kind: 'stage'; stage: number } | { kind: 'global' };

/** Stages whose test was taken: global practice covers these. */
export const testedStages = (book: GateBook, gates: GateSpec[] = GATES): number[] =>
  gates.filter((g) => book.gates[g.stage]?.history.length).map((g) => g.stage);

/** The skills a mix draws from: every skill of the stage(s) that has been played at least once. */
export function mixPool(scope: MixScope, book: GateBook, progress: ProgressView): (SkillRef & { skill: string; stage: number })[] {
  const stages = scope.kind === 'stage' ? [scope.stage] : testedStages(book);
  const out: (SkillRef & { skill: string; stage: number })[] = [];
  for (const d of DRILLS) {
    if (!stages.includes(d.stage)) continue;
    for (const key of KEY_ORDER) for (const hand of d.hands) {
      const skill = skillOf({ drill: d.id, key, hand });
      if (progress.get(skill)) out.push({ drill: d.id, key, hand, skill, stage: d.stage });
    }
  }
  return out;
}

const average = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function whyOf(skill: string, book: GateBook, progress: ProgressView, now: number): MixWhy {
  if (book.refresh.some((f) => f.skill === skill)) return 'missed';
  const r = progress.get(skill);
  if (r && r.recent.length && average(r.recent) < PASS_MARK) return 'weak';
  if (r && now - r.lastPlayed > 14 * DAY_MS) return 'idle';
  return 'variety';
}

/**
 * The next `size` items: weighted by need, each in the next way of playing (a refresh item in the way it was
 * missed), never the same drill twice in a row. `turn` is where in MIX_FORMATS to start, so batches carry on
 * through the formats.
 */
export function buildMix(pool: (SkillRef & { skill: string; stage: number })[], book: GateBook, progress: ProgressView, now: number, rand: () => number, turn = 0, size = MIX_SIZE): MixItem[] {
  const picked = weightedPick(pool.map((s) => ({ item: s, weight: needWeight(s.skill, 'memory', s.stage, book, progress, now) })), size, rand);
  const order = interleave(shuffle(picked, rand));
  return order.map((s, i) => {
    const missed = book.refresh.find((f) => f.skill === s.skill && (f.see === 'memory' || f.see === 'staff'));
    const f = MIX_FORMATS[(turn + i) % MIX_FORMATS.length], d = drillById(s.drill);
    const ear = !!d && isListening(d);
    const see: MixSight = ear ? 'listening' : d?.recall ? 'memory' : d && isSightReading(d) ? 'staff' : missed ? (missed.see as MixSight) : f.see;
    return { drill: s.drill, key: s.key, hand: s.hand, skill: s.skill, stage: s.stage, see, timing: ear || d?.recall ? 'wait' : f.timing, why: whyOf(s.skill, book, progress, now) };
  });
}

/**
 * The same items, ordered so a drill does not follow itself where that can be helped: each step takes the next
 * item of a different drill, from the drill with the most items left.
 */
export function interleave<T extends { drill: string }>(items: T[]): T[] {
  const left = [...items], out: T[] = [];
  while (left.length) {
    const prev = out[out.length - 1]?.drill;
    const count = (d: string): number => left.filter((x) => x.drill === d).length;
    let best = -1;
    left.forEach((x, i) => { if (x.drill !== prev && (best < 0 || count(x.drill) > count(left[best].drill))) best = i; });
    out.push(left.splice(Math.max(0, best), 1)[0]);
  }
  return out;
}

/** A group of skills that needs work: one drill and hand in one stage, with its average recent accuracy. */
export interface WeakArea {
  stage: number;
  stageTitle: string;
  drill: string;
  hand: HandChoice;
  accuracy: number;
  /** Skills in the group, and how many are on the refresh list. */
  skills: number;
  missed: number;
}

/** The weakest groups in a pool, weakest first: below PASS_MARK on average, or with items missed in tests. */
export function weakAreas(pool: SkillRef[], book: GateBook, progress: ProgressView, limit = 3): WeakArea[] {
  const groups = new Map<string, { drill: string; hand: HandChoice; acc: number[]; missed: number; skills: number }>();
  for (const s of pool) {
    const r = progress.get(skillOf(s));
    if (!r?.recent.length) continue;
    const k = `${s.drill}|${s.hand}`, g = groups.get(k) ?? { drill: s.drill, hand: s.hand, acc: [], missed: 0, skills: 0 };
    g.acc.push(average(r.recent)); g.skills++;
    if (book.refresh.some((f) => f.skill === skillOf(s))) g.missed++;
    groups.set(k, g);
  }
  return [...groups.values()]
    .map((g) => { const stage = drillById(g.drill)?.stage ?? 0; return { stage, stageTitle: STAGES.find((x) => x.n === stage)?.title ?? '', drill: g.drill, hand: g.hand, accuracy: average(g.acc), skills: g.skills, missed: g.missed }; })
    .filter((a) => a.accuracy < PASS_MARK || a.missed > 0)
    .sort((a, b) => b.missed - a.missed || a.accuracy - b.accuracy)
    .slice(0, limit);
}
