/** What the player has practised and how well. Knows nothing about UI. */

export type Mastery = 'new' | 'learning' | 'solid' | 'stale';

export interface SkillRecord {
  skill: string;
  attempts: number;
  /** Accuracy (0-1) of the most recent attempts, newest last; at most RECENT_KEPT. */
  recent: number[];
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
}

export const PART_WEIGHT_MAX = 0.5;
/** Weight of a part of `partSteps` out of `totalSteps` steps. */
export const partWeight = (partSteps: number, totalSteps: number): number =>
  Math.min(PART_WEIGHT_MAX, totalSteps > 0 ? partSteps / totalSteps : 0);

export const RECENT_KEPT = 5;
export const SOLID_ACCURACY = 0.9;
export const SOLID_RUN = 3;
export const DAY_MS = 24 * 3600 * 1000;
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

export function masteryOf(r: SkillRecord | undefined, now: number): Mastery {
  if (!r || (r.attempts === 0 && !r.partPractice)) return 'new';
  const run = r.recent.slice(-SOLID_RUN);
  if (run.length < SOLID_RUN || run.some((a) => a < SOLID_ACCURACY)) return 'learning';
  return now > Math.max(r.lastPlayed + STALE_AFTER_MS, dueAt(r) + STALE_GRACE_MS) ? 'stale' : 'solid';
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
    best: Math.max(r.best, a.accuracy),
    bestBpm: fast == null ? r.bestBpm : Math.max(r.bestBpm ?? 0, fast),
    lastPlayed: a.at,
    step,
    due: a.at + REVIEW_DAYS[step] * DAY_MS,
    ...(r.partPractice ? { partPractice: r.partPractice, lastPart: r.lastPart } : {}),
  };
}

/**
 * A looped part: adds to `partPractice` only. Accuracy, mastery, staleness and the review schedule follow
 * whole runs, so looping one easy bar cannot stand in for the drill. A skill first met as a part is due
 * for review the next day, like any skill just started.
 */
function applyPart(prev: SkillRecord | undefined, skill: string, a: Attempt): SkillRecord {
  const r = prev ?? { skill, attempts: 0, recent: [], best: 0, bestBpm: null, lastPlayed: 0, due: a.at + REVIEW_DAYS[0] * DAY_MS };
  return { ...r, partPractice: (r.partPractice ?? 0) + Math.max(0, a.weight ?? 0), lastPart: a.at };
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
