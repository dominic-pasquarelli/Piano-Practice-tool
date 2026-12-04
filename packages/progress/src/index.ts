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
}

export interface Attempt {
  /** Clean (or in-time) steps divided by steps judged. */
  accuracy: number;
  mode: 'wait' | 'tempo';
  bpm?: number;
  /** ms since epoch */
  at: number;
}

export const RECENT_KEPT = 5;
export const SOLID_ACCURACY = 0.9;
export const SOLID_RUN = 3;
export const STALE_AFTER_MS = 14 * 24 * 3600 * 1000;

export function masteryOf(r: SkillRecord | undefined, now: number): Mastery {
  if (!r || r.attempts === 0) return 'new';
  const run = r.recent.slice(-SOLID_RUN);
  if (run.length < SOLID_RUN || run.some((a) => a < SOLID_ACCURACY)) return 'learning';
  return now - r.lastPlayed > STALE_AFTER_MS ? 'stale' : 'solid';
}

export function applyAttempt(prev: SkillRecord | undefined, skill: string, a: Attempt): SkillRecord {
  const r = prev ?? { skill, attempts: 0, recent: [], best: 0, bestBpm: null, lastPlayed: 0 };
  const fast = a.mode === 'tempo' && a.bpm != null && a.accuracy >= SOLID_ACCURACY ? a.bpm : null;
  return {
    skill,
    attempts: r.attempts + 1,
    recent: [...r.recent, a.accuracy].slice(-RECENT_KEPT),
    best: Math.max(r.best, a.accuracy),
    bestBpm: fast == null ? r.bestBpm : Math.max(r.bestBpm ?? 0, fast),
    lastPlayed: a.at,
  };
}

/** The subset of the Web Storage API we need, so tests and other backends can supply their own. */
export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export class ProgressStore {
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
