/** What the player has practised and how well. Knows nothing about UI. */
import { DAY_MS, localDay } from './time';

export { DAY_MS, dateOfDay, dayStart, localDay } from './time';

export type Mastery = 'new' | 'learning' | 'solid' | 'stale';

export interface SkillRecord {
  skill: string;
  attempts: number;
  /** Accuracy (0-1) of the most recent attempts, newest last; at most RECENT_KEPT. */
  recent: number[];
  /** When each attempt in `recent` was played (ms since epoch). Missing on records saved before it existed. */
  recentAt?: number[];
  best: number;
  /** Fastest tempo at which a tempo-mode attempt reached SOLID_ACCURACY. */
  bestBpm: number | null;
  lastPlayed: number;
  /** Index into REVIEW_DAYS for the current review interval. Missing on records saved before reviews existed. */
  step?: number;
  /** When the skill is next due for review (ms since epoch). Missing on old records: see `dueAt`. */
  due?: number;
  /** Practice from looping parts of the drill, in full-run equivalents (see `Attempt.weight`). */
  partPractice?: number;
  /** When a part of the drill was last looped. */
  lastPart?: number;
  /** When it was last practised with help on the keys (lit keys, waterfall): stage tests wait a while after it. */
  lastGuided?: number;
  /** The tempo the skill counts as learned at (a piece's marked tempo), from its latest attempt. See `Attempt.target`. */
  target?: number;
  /** The first and the latest good tempo-mode run at `target` or faster since the last poor one there. */
  targetFrom?: number;
  targetTo?: number;
}

export interface Attempt {
  /** Clean (or in-time) steps divided by steps judged. */
  accuracy: number;
  mode: 'wait' | 'tempo' | 'recall';
  bpm?: number;
  /** ms since epoch */
  at: number;
  /**
   * 1 (the default) for a run of the whole drill. Less for a looped part: its share of the drill's steps,
   * at most PART_WEIGHT_MAX. A part counts as practice but cannot make a skill solid or move its review.
   */
  weight?: number;
  /** Played with help on the keys (lit keys, waterfall), not from the staff or from memory. */
  guided?: boolean;
  /**
   * A tempo the skill counts as learned at (a piece's marked tempo). With one, the skill is solid only after good
   * tempo-mode runs at this tempo or faster on two different days, with no poor run at that tempo in between; slower
   * runs count as practice and never undo it.
   */
  target?: number;
}

export const PART_WEIGHT_MAX = 0.5;
/** Weight of a part of `partSteps` out of `totalSteps` steps. */
export const partWeight = (partSteps: number, totalSteps: number): number =>
  Math.min(PART_WEIGHT_MAX, totalSteps > 0 ? partSteps / totalSteps : 0);

export const RECENT_KEPT = 5;
export const SOLID_ACCURACY = 0.9;
export const SOLID_RUN = 3;
/** A solid skill goes stale after this long unplayed... */
export const STALE_AFTER_MS = 14 * DAY_MS;
/** ...but never before its review has been due for this long, so a skill on a long review interval is not stale while it waits. */
export const STALE_GRACE_MS = 7 * DAY_MS;
/** Expanding review intervals in days. A good run that was due moves one step out; a poor run goes back to the first. */
export const REVIEW_DAYS = [1, 3, 7, 16];

/** When a skill is next due. Records saved before review scheduling count as due a day after they were played. */
export function dueAt(r: SkillRecord): number {
  return r.due ?? r.lastPlayed + REVIEW_DAYS[0] * DAY_MS;
}

export const isDue = (r: SkillRecord, now: number): boolean => dueAt(r) <= now;

/**
 * Next review step after an attempt. Practising early (before the skill is due) keeps the
 * interval where it is, so several passes in one sitting do not push the review weeks away.
 */
function nextStep(prev: SkillRecord | undefined, a: Attempt): number {
  if (a.accuracy < SOLID_ACCURACY || !prev || prev.step == null) return 0;
  return a.at >= dueAt(prev) ? Math.min(prev.step + 1, REVIEW_DAYS.length - 1) : prev.step;
}

/** The last SOLID_RUN whole runs were all good. */
const goodRun = (r: SkillRecord): boolean => {
  const run = r.recent.slice(-SOLID_RUN);
  return run.length === SOLID_RUN && run.every((a) => a >= SOLID_ACCURACY);
};

/**
 * Those good runs were played on at least two different days. Skills are kept better when they are
 * played well again after a break (spacing research: see docs/06-research.md), so one sitting is not
 * enough. Records saved before attempt times were kept count as spread out.
 */
const onTwoDays = (r: SkillRecord, dayOf: (ms: number) => number): boolean => {
  if (!r.recentAt || r.recentAt.length !== r.recent.length) return true;
  const days = r.recentAt.slice(-SOLID_RUN).map(dayOf);
  return days.some((d) => d !== days[0]);
};

/** A skill with a target tempo: its good runs there span two days. */
const atTarget = (r: SkillRecord, dayOf: (ms: number) => number): boolean =>
  r.targetFrom != null && r.targetTo != null && dayOf(r.targetFrom) !== dayOf(r.targetTo);

/** When a solid skill goes stale, unless it is played first. */
export const staleAt = (r: SkillRecord): number => Math.max(r.lastPlayed + STALE_AFTER_MS, dueAt(r) + STALE_GRACE_MS);

/** Played at all: whole runs, or looped parts. */
export const isStarted = (r: SkillRecord | undefined): r is SkillRecord => !!r && (r.attempts > 0 || !!r.partPractice);

export function masteryOf(r: SkillRecord | undefined, now: number, dayOf: (ms: number) => number = localDay): Mastery {
  if (!isStarted(r)) return 'new';
  if (!learnedBy(r, dayOf)) return 'learning';
  return now > staleAt(r) ? 'stale' : 'solid';
}

/** Good enough to be solid (or stale): good runs on two days, at its target tempo if it has one. */
const learnedBy = (r: SkillRecord, dayOf: (ms: number) => number): boolean =>
  r.target != null ? atTarget(r, dayOf) : goodRun(r) && onTwoDays(r, dayOf);

/**
 * How far along a skill is toward solid, 0 to 1: 0 new, 1 solid (or stale), and in between while learning, by its good
 * runs (with a target tempo: a day of good runs there counts half way).
 */
export function skillLevel(r: SkillRecord | undefined, dayOf: (ms: number) => number = localDay): number {
  if (!isStarted(r)) return 0;
  if (learnedBy(r, dayOf)) return 1;
  const share = r.target != null ? (r.targetFrom != null ? 0.5 : 0) : r.recent.slice(-SOLID_RUN).filter((a) => a >= SOLID_ACCURACY).length / SOLID_RUN;
  return LEARNING_FROM + (LEARNING_TO - LEARNING_FROM) * share;
}
/** A skill being learned is this far along with no good runs, and this far with every run good but on one day. */
export const LEARNING_FROM = 0.3;
export const LEARNING_TO = 0.7;

/** Good enough to be solid, but every good run was on one day (at its target tempo, if it has one): play it again on another day. */
export function solidAfterAnotherDay(r: SkillRecord | undefined, dayOf: (ms: number) => number = localDay): boolean {
  if (!r) return false;
  return r.target != null ? r.targetFrom != null && !atTarget(r, dayOf) : goodRun(r) && !onTwoDays(r, dayOf);
}

/** The run of good tempo-mode runs at the target tempo, after this attempt: a poor one there ends it, a slower one leaves it. */
function targetRun(r: Partial<SkillRecord>, a: Attempt): Pick<SkillRecord, 'target' | 'targetFrom' | 'targetTo'> {
  const target = a.target ?? r.target;
  if (target == null) return {};
  // A new target tempo starts the run again.
  const kept = r.target === target && r.targetFrom != null ? { targetFrom: r.targetFrom, targetTo: r.targetTo } : {};
  if (a.mode !== 'tempo' || a.bpm == null || a.bpm < target) return { target, ...kept };
  return a.accuracy >= SOLID_ACCURACY ? { target, targetFrom: kept.targetFrom ?? a.at, targetTo: a.at } : { target };
}

export function applyAttempt(prev: SkillRecord | undefined, skill: string, a: Attempt): SkillRecord {
  if ((a.weight ?? 1) < 1) return applyPart(prev, skill, a);
  const r = prev ?? { skill, attempts: 0, recent: [], best: 0, bestBpm: null, lastPlayed: 0 };
  const fast = a.mode === 'tempo' && a.bpm != null && a.accuracy >= SOLID_ACCURACY ? a.bpm : null;
  const step = nextStep(prev, a);
  return {
    skill,
    attempts: r.attempts + 1,
    recent: [...r.recent, a.accuracy].slice(-RECENT_KEPT),
    // Older records have no times: date their attempts to when they were last played.
    recentAt: [...(r.recentAt?.length === r.recent.length ? r.recentAt : r.recent.map(() => r.lastPlayed)), a.at].slice(-RECENT_KEPT),
    best: Math.max(r.best, a.accuracy),
    bestBpm: fast == null ? r.bestBpm : Math.max(r.bestBpm ?? 0, fast),
    lastPlayed: a.at,
    step,
    due: a.at + REVIEW_DAYS[step] * DAY_MS,
    ...(r.partPractice ? { partPractice: r.partPractice, lastPart: r.lastPart } : {}),
    ...guidedAt(r, a),
    ...targetRun(r, a),
  };
}

/** The time of the last guided practice, after this attempt. */
const guidedAt = (r: Partial<SkillRecord>, a: Attempt): { lastGuided?: number } =>
  a.guided ? { lastGuided: a.at } : r.lastGuided != null ? { lastGuided: r.lastGuided } : {};

/**
 * A looped part: adds to `partPractice` only. Accuracy, mastery, staleness and the review schedule follow
 * whole runs, so looping one easy bar cannot stand in for the drill. A skill first met as a part is due
 * for review the next day, like any skill just started.
 */
function applyPart(prev: SkillRecord | undefined, skill: string, a: Attempt): SkillRecord {
  const r = prev ?? { skill, attempts: 0, recent: [], best: 0, bestBpm: null, lastPlayed: 0, due: a.at + REVIEW_DAYS[0] * DAY_MS };
  return { ...r, partPractice: (r.partPractice ?? 0) + Math.max(0, a.weight ?? 0), lastPart: a.at, ...guidedAt(r, a) };
}

/** Skills that are solid now, counting those solid but due a refresh. */
export function solidCount(view: ProgressView, now: number, dayOf: (ms: number) => number = localDay): number {
  return view.all().filter((r) => { const m = masteryOf(r, now, dayOf); return m === 'solid' || m === 'stale'; }).length;
}

/** Read access to progress: what the session builder and the skill map need. `ProgressStore` provides it. */
export interface ProgressView {
  get(skill: string): SkillRecord | undefined;
  all(): SkillRecord[];
}

/** The subset of the Web Storage API we need, so tests and other backends can supply their own. */
export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export class ProgressStore implements ProgressView {
  private records: Record<string, SkillRecord> = {};
  private listeners = new Set<() => void>();

  constructor(private kv: KeyValue | null, private key = 'ppt.progress.v1') {
    try {
      const raw = kv?.getItem(key);
      if (raw) this.records = JSON.parse(raw);
    } catch { /* corrupt or unavailable storage: start empty */ }
  }

  get(skill: string): SkillRecord | undefined { return this.records[skill]; }
  all(): SkillRecord[] { return Object.values(this.records); }
  mastery(skill: string, now = Date.now()): Mastery { return masteryOf(this.records[skill], now); }

  record(skill: string, attempt: Attempt): SkillRecord {
    const next = applyAttempt(this.records[skill], skill, attempt);
    this.records = { ...this.records, [skill]: next };
    try { this.kv?.setItem(this.key, JSON.stringify(this.records)); } catch { /* storage full or unavailable */ }
    this.listeners.forEach((l) => l());
    return next;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
export * from './jam';
export * from './practice';
export * from './stats';
export * from './records';
export * from './health';
export * from './lessons';
export * from './setup';
