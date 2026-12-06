import type { KeyValue } from './index';
import { dateOfDay, localDay } from './time';

/**
 * Practice time, per local calendar day: what streaks, the practice calendar, the daily goal and the
 * day-to-day comparisons are built from. Time counts only while the player plays: the gap between two
 * notes is added unless it is longer than IDLE_MS, so leaving the app open does not count.
 * Kept apart from skill progress. Everything but the store is pure.
 */

/** Where the time was spent. */
export type PracticeArea = 'practice' | 'jam' | 'explore';

export interface DayLog {
  /** Time spent playing, in ms. */
  ms: number;
  notes: number;
  /** Time spent playing, by area. */
  areas: Partial<Record<PracticeArea, number>>;
  /** Whole runs of a drill finished, and how many were good (SOLID_ACCURACY or better). */
  runs: number;
  good: number;
  /** Runs by skill. Missing on days saved before it existed. */
  skills?: Record<string, SkillDay>;
  /** Skills solid after the day's last run. */
  solid?: number;
}

/** One skill's whole runs on one day. */
export interface SkillDay {
  runs: number;
  /** Sum of the runs' accuracy (0 to 1), for the day's average. */
  total: number;
  best: number;
  /** Fastest tempo-mode run at SOLID_ACCURACY or better. */
  bestBpm?: number;
  /** Runs from memory (nothing shown). */
  recall?: number;
  /** Runs read from the staff alone. */
  reading?: number;
}

/** What a run showed: lit keys (guided), the staff alone (reading), or nothing (from memory). */
export type Sight = 'keys' | 'staff' | 'memory';

/** A whole run of a drill, as the log keeps it. */
export interface RunInfo {
  skill: string;
  accuracy: number;
  timing: 'wait' | 'tempo';
  /** How it was shown; 'listening' for a listening drill, which is heard. */
  see: Sight | 'listening';
  bpm?: number;
  /** Skills solid after this run, if known. */
  solid?: number;
}

/** Days by local day number (see `localDay`). */
export type PracticeDays = Record<number, DayLog>;

/** A pause longer than this between two notes does not count as practice. */
export const IDLE_MS = 30_000;
/** A day keeps the streak going with at least this much playing. */
export const STREAK_MIN_MS = 60_000;
/** Minutes from which a calendar day is drawn one step darker: any playing, 5, 15 and 30 minutes. */
export const LEVEL_MINUTES = [0, 5, 15, 30];
const GOOD_RUN = 0.9;

export const emptyDay = (): DayLog => ({ ms: 0, notes: 0, areas: {}, runs: 0, good: 0 });

/** How much of the time since the previous note counts as playing. */
export function playedGap(last: number | null, at: number): number {
  if (last == null) return 0;
  const gap = at - last;
  return gap > 0 && gap <= IDLE_MS ? gap : 0;
}

/** Days with one more note, played at `at` (ms since epoch), the previous one having been at `last`. */
export function addNote(days: PracticeDays, last: number | null, at: number, area: PracticeArea, dayOf = localDay): PracticeDays {
  const day = dayOf(at), prev = days[day] ?? emptyDay(), gap = playedGap(last, at);
  return {
    ...days,
    [day]: { ...prev, ms: prev.ms + gap, notes: prev.notes + 1, areas: { ...prev.areas, [area]: (prev.areas[area] ?? 0) + gap } },
  };
}

/** Days with one more whole run of a drill. */
export function addRun(days: PracticeDays, at: number, run: RunInfo, dayOf = localDay): PracticeDays {
  const day = dayOf(at), prev = days[day] ?? emptyDay(), good = run.accuracy >= GOOD_RUN;
  const was = prev.skills?.[run.skill] ?? { runs: 0, total: 0, best: 0 };
  const fast = run.timing === 'tempo' && good && run.bpm != null ? Math.max(run.bpm, was.bestBpm ?? 0) : was.bestBpm;
  const count = (had: number | undefined, now: boolean): number | undefined => (now || had ? (had ?? 0) + (now ? 1 : 0) : undefined);
  const recall = count(was.recall, run.see === 'memory'), reading = count(was.reading, run.see === 'staff');
  const skill: SkillDay = {
    runs: was.runs + 1, total: was.total + run.accuracy, best: Math.max(was.best, run.accuracy),
    ...(fast != null ? { bestBpm: fast } : {}),
    ...(recall != null ? { recall } : {}),
    ...(reading != null ? { reading } : {}),
  };
  return {
    ...days,
    [day]: {
      ...prev, runs: prev.runs + 1, good: prev.good + (good ? 1 : 0),
      skills: { ...prev.skills, [run.skill]: skill },
      ...(run.solid != null ? { solid: run.solid } : {}),
    },
  };
}

const msOn = (days: PracticeDays, day: number): number => days[day]?.ms ?? 0;

export interface Streak {
  /** Days in a row with practice, up to today (or yesterday, until today's practice is done). */
  current: number;
  /** The longest such run ever. */
  best: number;
  /** Today already counts. */
  today: boolean;
}

/** Practice streaks: days in a row with at least `minMs` of playing. */
export function streakOf(days: PracticeDays, today: number, minMs = STREAK_MIN_MS): Streak {
  const counts = (d: number): boolean => msOn(days, d) >= minMs;
  const done = counts(today);
  let current = 0;
  for (let d = done ? today : today - 1; counts(d); d--) current++;
  let best = 0, run = 0, prev: number | null = null;
  for (const d of Object.keys(days).map(Number).filter(counts).sort((a, b) => a - b)) {
    run = prev != null && d === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { current, best: Math.max(best, current), today: done };
}

export interface Comparison {
  today: number;
  yesterday: number;
  /** Mean per day over the 7 days before today. */
  weekAverage: number;
  /** The last 7 days, today included, and the 7 days before them. */
  last7: number;
  previous7: number;
}

const sumDays = (days: PracticeDays, from: number, to: number): number => {
  let ms = 0;
  for (let d = from; d <= to; d++) ms += msOn(days, d);
  return ms;
};

/** Today against yesterday and against the week before, in ms of playing. */
export function compareDays(days: PracticeDays, today: number): Comparison {
  return {
    today: msOn(days, today),
    yesterday: msOn(days, today - 1),
    weekAverage: sumDays(days, today - 7, today - 1) / 7,
    last7: sumDays(days, today - 6, today),
    previous7: sumDays(days, today - 13, today - 7),
  };
}

export interface PracticeTotals {
  ms: number;
  /** Days with any playing. */
  days: number;
  notes: number;
  runs: number;
  good: number;
}

export function practiceTotals(days: PracticeDays): PracticeTotals {
  const t = { ms: 0, days: 0, notes: 0, runs: 0, good: 0 };
  for (const d of Object.values(days)) {
    t.ms += d.ms; t.notes += d.notes; t.runs += d.runs; t.good += d.good;
    if (d.ms > 0 || d.notes > 0) t.days++;
  }
  return t;
}

/** Step 0 (no playing) to 4 for a day's playing time. */
export function levelOf(ms: number): 0 | 1 | 2 | 3 | 4 {
  if (ms <= 0) return 0;
  const min = ms / 60_000;
  let level = 1;
  for (let i = 1; i < LEVEL_MINUTES.length; i++) if (min >= LEVEL_MINUTES[i]) level = i + 1;
  return level as 1 | 2 | 3 | 4;
}

export interface CalendarDay {
  day: number;
  ms: number;
  level: 0 | 1 | 2 | 3 | 4;
  /** A daily goal is set and was reached. */
  goalMet: boolean;
  /** After today: drawn empty. */
  future: boolean;
}

/**
 * A calendar of practice, GitHub style: `weeks` columns ending with the week that holds `today`, each
 * of 7 days starting on `weekStart` (0 = Sunday, 1 = Monday).
 */
export function calendarWeeks(days: PracticeDays, today: number, weeks: number, opts: { weekStart?: number; goalMs?: number } = {}): CalendarDay[][] {
  const { weekStart = 0, goalMs = 0 } = opts;
  const lastWeekStart = today - ((dateOfDay(today).weekday - weekStart + 7) % 7);
  return Array.from({ length: weeks }, (_, w) => {
    const start = lastWeekStart - (weeks - 1 - w) * 7;
    return Array.from({ length: 7 }, (_, i) => {
      const day = start + i, ms = msOn(days, day);
      return { day, ms, level: levelOf(ms), goalMet: goalMs > 0 && ms >= goalMs, future: day > today };
    });
  });
}

/** Practice days, saved. Writes at most every `saveEveryMs` while notes come in; call `flush` when leaving. */
export class PracticeLogStore {
  private log: PracticeDays = {};
  private last: number | null = null;
  private dirty = false;
  private savedAt = 0;
  private listeners = new Set<() => void>();

  constructor(private kv: KeyValue | null, private key = 'ppt.practice.v1', private saveEveryMs = 5000) {
    try {
      const raw = kv?.getItem(key);
      if (raw) this.log = JSON.parse(raw);
    } catch { /* corrupt or unavailable storage: start empty */ }
  }

  get days(): PracticeDays { return this.log; }

  /** A note was played at `at` (ms since epoch). */
  note(at: number, area: PracticeArea): void {
    this.log = addNote(this.log, this.last, at, area);
    this.last = at;
    this.dirty = true;
    if (at - this.savedAt >= this.saveEveryMs) this.flush(at);
  }

  /** A whole run of a drill finished. Saved at once. */
  run(at: number, run: RunInfo): void {
    this.log = addRun(this.log, at, run);
    this.dirty = true;
    this.flush(at);
  }

  /** Save now if anything changed, and tell listeners. */
  flush(now = Date.now()): void {
    if (!this.dirty) return;
    this.dirty = false;
    this.savedAt = now;
    try { this.kv?.setItem(this.key, JSON.stringify(this.log)); } catch { /* storage full or unavailable */ }
    this.listeners.forEach((l) => l());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
