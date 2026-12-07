/**
 * What to practise today. Combines the curriculum's unlock graph with the player's progress.
 * Pure: time and progress are passed in, nothing here touches storage or the UI.
 */
import { type GateSection, SKILL_ORDER, type SkillRef, drillById, isPiece, parseSkill, prerequisites, skillOf } from '@ppt/curriculum';
import { type Mastery, type ProgressView, type SkillRecord, dueAt, isDue, masteryOf } from '@ppt/progress';
import { type LessonDone, type StageOpen, drillOpen, isLearned } from './map';

export * from './map';
export * from './tree';

/**
 * Why an item is in the session: 'refresh' is an item missed in a stage test, played again the way it was tested;
 * 'mix' is from a practice mix (one stage, or everything tested), in the way of playing the mix chose.
 */
export type Reason = 'review' | 'new' | 'practice' | 'refresh' | 'mix';

export interface SessionItem extends SkillRef {
  skill: string;
  reason: Reason;
  /** Mastery when the session was planned, so the end-of-session summary can show what moved. */
  before: Mastery;
  /** Play it this way (lit keys, from the staff, from memory) instead of the player's choice. */
  see?: GateSection | 'keys';
  /** Play it in this timing instead of the player's choice. */
  timing?: 'wait' | 'tempo';
}

export interface PlanOptions {
  now: number;
  /** Target number of drills. */
  size?: number;
  /** Whether a stage's new skills may be offered yet. Default: all open. */
  stageOpen?: StageOpen;
  /** Whether a lesson is done: a drill a lesson opens offers no new skills until it is. Default: all done. */
  lessonDone?: LessonDone;
  /** Items missed in stage tests, oldest first, to play again the way they were tested. */
  refresh?: { skill: string; see: GateSection }[];
  /** Skills to leave out, such as those already played in this session. */
  skip?: string[];
}

/** Refresh items in one session at most, so there is room for reviews and something new. */
export const REFRESH_MAX = 2;

export const SESSION_SIZE = 5;

/**
 * Plan a session, in playing order:
 * 0. up to REFRESH_MAX items missed in stage tests, in the condition they were missed in;
 * 1. due reviews, most overdue first (at most size - 1, so there is always room for something new);
 * 2. one new skill whose prerequisites are all solid;
 * 3. skills still being learned, least recently played first;
 * 4. if still short, more new skills, where a prerequisite only has to have been tried or be earlier in this session;
 * 5. if still short, solid skills soonest due (an early review).
 */
export function planSession(progress: ProgressView, { now, size = SESSION_SIZE, stageOpen = () => true, lessonDone = () => true, refresh = [], skip = [] }: PlanOptions): SessionItem[] {
  // Pieces are rewards to learn when the player likes, so they never take a session's place.
  const known = progress.all()
    .map((r) => ({ r, ref: parseSkill(r.skill) }))
    .filter((x): x is { r: SkillRecord; ref: SkillRef } => x.ref != null && !isPiece(drillById(x.ref.drill)!));
  const mastery = (skill: string): Mastery => masteryOf(progress.get(skill), now);
  const plan: SessionItem[] = [];
  const skipped = new Set(skip);
  const has = (skill: string): boolean => skipped.has(skill) || plan.some((p) => p.skill === skill);
  const add = (ref: SkillRef, reason: Reason, see?: GateSection): void => {
    const skill = skillOf(ref);
    if (plan.length < size && !has(skill)) plan.push({ ...ref, skill, reason, before: mastery(skill), ...(see ? { see } : {}) });
  };
  const open = (ref: SkillRef): boolean => drillOpen(ref.drill, stageOpen, lessonDone, progress);
  const byDue = (a: { r: SkillRecord }, b: { r: SkillRecord }): number => dueAt(a.r) - dueAt(b.r);
  const firstNew = (ready: (prereq: string) => boolean): SkillRef | undefined =>
    SKILL_ORDER.find((ref) => !progress.get(skillOf(ref)) && !has(skillOf(ref)) && open(ref) && prerequisites(ref).every((p) => ready(skillOf(p))));

  // Up to REFRESH_MAX different skills: a test can miss one skill twice (from memory and from the staff), and that
  // must not crowd out the next missed skill. The first condition listed is the one practised.
  for (const f of refresh) {
    if (plan.length >= Math.min(REFRESH_MAX, size - 1)) break;
    const ref = parseSkill(f.skill);
    if (ref) add(ref, 'refresh', f.see);
  }
  known.filter((x) => isDue(x.r, now)).sort(byDue).slice(0, size - 1).forEach((x) => add(x.ref, 'review'));

  const fresh = firstNew((p) => isLearned(mastery(p)));
  if (fresh) add(fresh, 'new');

  known.filter((x) => mastery(x.r.skill) === 'learning').sort((a, b) => a.r.lastPlayed - b.r.lastPlayed).forEach((x) => add(x.ref, 'practice'));

  for (let extra = firstNew((p) => !!progress.get(p) || has(p)); extra && plan.length < size; extra = firstNew((p) => !!progress.get(p) || has(p))) {
    add(extra, 'new');
  }

  known.filter((x) => isLearned(mastery(x.r.skill))).sort(byDue).forEach((x) => add(x.ref, 'practice'));
  return plan;
}

/**
 * More drills for a session that keeps going: a plan without the skills already played in it, so the time goes to
 * something else. When nothing else is open yet, the same skills come round again.
 */
export function planMore(progress: ProgressView, played: string[], opts: Omit<PlanOptions, 'skip'>): SessionItem[] {
  const fresh = planSession(progress, { ...opts, skip: played });
  return fresh.length ? fresh : planSession(progress, opts);
}

/** Skills that will be due by `until`, for "due next time" on the session summary. */
export function dueBy(progress: ProgressView, until: number): number {
  return progress.all().filter((r) => parseSkill(r.skill) && dueAt(r) <= until).length;
}
