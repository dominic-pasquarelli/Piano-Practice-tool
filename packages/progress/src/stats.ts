import { type PracticeDays, type SkillDay } from './practice';
import { dateOfDay } from './time';

/**
 * Improvement over time, from the practice log: weekly totals and averages for the stats charts, and
 * each skill's first day against its latest. Pure; the log keeps runs by skill from the day it began to.
 */

/** One calendar week of practice. */
export interface WeekStats {
  /** First day of the week (local day number). */
  start: number;
  /** Time spent playing, in ms. */
  ms: number;
  /** Days with any playing. */
  days: number;
  runs: number;
  good: number;
  /** Mean accuracy of the week's whole runs (0 to 1), or null if none were logged by skill. */
  accuracy: number | null;
  /** Skills solid by the end of the week, carried over from earlier weeks; null before any was logged. */
  solid: number | null;
  /** Whole runs played from memory (recall mode). */
  recall: number;
}

/** The first day of the week holding `day`, for weeks that start on `weekStart` (0 Sunday to 6 Saturday). */
export const weekOf = (day: number, weekStart = 0): number => day - ((dateOfDay(day).weekday - weekStart + 7) % 7);

/** The latest solid count logged before `day`, or null if none was. */
export function solidBefore(days: PracticeDays, day: number): number | null {
  let solid: number | null = null, at = -Infinity;
  for (const [k, d] of Object.entries(days)) {
    const n = Number(k);
    if (n < day && n > at && d.solid != null) { solid = d.solid; at = n; }
  }
  return solid;
}

/** The last `weeks` calendar weeks, oldest first, this week (to today) last. */
export function weeklySeries(days: PracticeDays, today: number, weeks: number, weekStart = 0): WeekStats[] {
  const first = weekOf(today, weekStart) - (weeks - 1) * 7;
  let solid = solidBefore(days, first);
  const out: WeekStats[] = [];
  for (let w = 0; w < weeks; w++) {
    const start = first + w * 7;
    const week: WeekStats = { start, ms: 0, days: 0, runs: 0, good: 0, accuracy: null, solid, recall: 0 };
    let total = 0, scored = 0;
    for (let day = start; day < start + 7 && day <= today; day++) {
      const d = days[day];
      if (!d) continue;
      week.ms += d.ms; week.runs += d.runs; week.good += d.good;
      if (d.ms > 0 || d.notes > 0) week.days++;
      for (const s of Object.values(d.skills ?? {})) { total += s.total; scored += s.runs; week.recall += s.recall ?? 0; }
      if (d.solid != null) solid = d.solid;
    }
    week.accuracy = scored ? total / scored : null;
    week.solid = solid;
    out.push(week);
  }
  return out;
}

/** How one skill has come along: its first logged day against its latest. */
export interface SkillTrend {
  skill: string;
  runs: number;
  /** Days it was played on. */
  days: number;
  firstDay: number;
  lastDay: number;
  /** Mean accuracy on the first and on the latest day (0 to 1). */
  first: number;
  latest: number;
  /** latest − first. */
  change: number;
  /** Fastest good tempo-mode run on the first day it had one, and the fastest ever. */
  firstBpm?: number;
  bestBpm?: number;
  /** Runs played from memory. */
  recall: number;
}

const mean = (s: SkillDay): number => (s.runs ? s.total / s.runs : 0);

/** Every skill in the log, most improved first (then most played). */
export function skillProgress(days: PracticeDays): SkillTrend[] {
  const bySkill = new Map<string, SkillTrend>();
  for (const day of Object.keys(days).map(Number).sort((a, b) => a - b)) {
    for (const [skill, s] of Object.entries(days[day].skills ?? {})) {
      const t = bySkill.get(skill);
      if (!t) {
        bySkill.set(skill, {
          skill, runs: s.runs, days: 1, firstDay: day, lastDay: day, first: mean(s), latest: mean(s), change: 0,
          ...(s.bestBpm != null ? { firstBpm: s.bestBpm, bestBpm: s.bestBpm } : {}), recall: s.recall ?? 0,
        });
        continue;
      }
      t.runs += s.runs; t.days++; t.lastDay = day; t.latest = mean(s); t.change = t.latest - t.first; t.recall += s.recall ?? 0;
      if (s.bestBpm != null) { t.firstBpm ??= s.bestBpm; t.bestBpm = Math.max(t.bestBpm ?? 0, s.bestBpm); }
    }
  }
  return [...bySkill.values()].sort((a, b) => b.change - a.change || b.runs - a.runs);
}
