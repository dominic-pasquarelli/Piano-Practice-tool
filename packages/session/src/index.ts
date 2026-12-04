/**
 * What to practise today. Combines the curriculum's unlock graph with the player's progress.
 * Pure: time and progress are passed in, nothing here touches storage or the UI.
 */
import { SKILL_ORDER, type SkillRef, parseSkill, prerequisites, skillOf } from '@ppt/curriculum';
import { type Mastery, type ProgressView, type SkillRecord, dueAt, isDue, masteryOf } from '@ppt/progress';

/** Why an item is in the session. */
export type Reason = 'review' | 'new' | 'practice';

export interface SessionItem extends SkillRef {
  skill: string;
  reason: Reason;
  /** Mastery when the session was planned, so the end-of-session summary can show what moved. */
  before: Mastery;
}

export interface PlanOptions {
  now: number;
  /** Target number of drills. */
  size?: number;
}

export const SESSION_SIZE = 5;

const learned = (m: Mastery): boolean => m === 'solid' || m === 'stale';

/**
 * Plan a session, in playing order:
 * 1. due reviews, most overdue first (at most size - 1, so there is always room for something new);
 * 2. one new skill whose prerequisites are all solid;
 * 3. skills still being learned, least recently played first;
 * 4. if still short, more new skills, where a prerequisite only has to have been tried or be earlier in this session;
 * 5. if still short, solid skills soonest due (an early review).
 */
export function planSession(progress: ProgressView, { now, size = SESSION_SIZE }: PlanOptions): SessionItem[] {
  const known = progress.all()
    .map((r) => ({ r, ref: parseSkill(r.skill) }))
    .filter((x): x is { r: SkillRecord; ref: SkillRef } => x.ref != null);
  const mastery = (skill: string): Mastery => masteryOf(progress.get(skill), now);
  const plan: SessionItem[] = [];
  const has = (skill: string): boolean => plan.some((p) => p.skill === skill);
  const add = (ref: SkillRef, reason: Reason): void => {
    const skill = skillOf(ref);
    if (plan.length < size && !has(skill)) plan.push({ ...ref, skill, reason, before: mastery(skill) });
  };
  const byDue = (a: { r: SkillRecord }, b: { r: SkillRecord }): number => dueAt(a.r) - dueAt(b.r);
  const firstNew = (ready: (prereq: string) => boolean): SkillRef | undefined =>
    SKILL_ORDER.find((ref) => !progress.get(skillOf(ref)) && !has(skillOf(ref)) && prerequisites(ref).every((p) => ready(skillOf(p))));

  known.filter((x) => isDue(x.r, now)).sort(byDue).slice(0, size - 1).forEach((x) => add(x.ref, 'review'));

  const fresh = firstNew((p) => learned(mastery(p)));
  if (fresh) add(fresh, 'new');

  known.filter((x) => mastery(x.r.skill) === 'learning').sort((a, b) => a.r.lastPlayed - b.r.lastPlayed).forEach((x) => add(x.ref, 'practice'));

  for (let extra = firstNew((p) => !!progress.get(p) || has(p)); extra && plan.length < size; extra = firstNew((p) => !!progress.get(p) || has(p))) {
    add(extra, 'new');
  }

  known.filter((x) => learned(mastery(x.r.skill))).sort(byDue).forEach((x) => add(x.ref, 'practice'));
  return plan;
}

/** Skills that will be due by `until`, for "due next time" on the session summary. */
export function dueBy(progress: ProgressView, until: number): number {
  return progress.all().filter((r) => parseSkill(r.skill) && dueAt(r) <= until).length;
}
