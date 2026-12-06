/**
 * Personal bests over all practice: the best day, the best week, the longest streak and the time played in all,
 * with milestones of hours. Records are marked on the day they are set, once there is an earlier one to beat, so
 * the first days of practice do not each claim a record.
 */
import { type PracticeDays, STREAK_MIN_MS } from './practice';
import { weekOf } from './stats';

/** Hours of practice in all that are marked when they are reached. */
export const MILESTONE_HOURS = [1, 5, 10, 25, 50, 100, 250, 500, 1000];
const HOUR_MS = 3_600_000;

export interface PersonalBests {
  /** The day with the most playing (the earlier one on a tie). */
  bestDay: { day: number; ms: number } | null;
  /** The week with the most playing, by its first day. */
  bestWeek: { start: number; ms: number } | null;
  /** The longest run of days in a row with practice. */
  bestStreak: number;
  /** Time played in all, in ms. */
  totalMs: number;
  /** Milestones reached, in hours, and the next one (null after the last). */
  reached: number[];
  next: number | null;
  /** Records that today's playing set or raised, and milestones it crossed. */
  today: { day: boolean; week: boolean; streak: boolean; milestones: number[] };
}

/** Runs of days in a row, as [first day, last day], oldest first. */
function runsOf(sortedDays: number[]): [number, number][] {
  const runs: [number, number][] = [];
  for (const d of sortedDays) {
    const last = runs[runs.length - 1];
    if (last && d === last[1] + 1) last[1] = d;
    else runs.push([d, d]);
  }
  return runs;
}

/**
 * Personal bests up to `today`. A day counts for a streak from `minMs` of playing, as in `streakOf`; weeks start on
 * `weekStart` (0 Sunday to 6 Saturday).
 */
export function personalBests(days: PracticeDays, today: number, weekStart = 0, minMs = STREAK_MIN_MS): PersonalBests {
  const ms = (d: number): number => days[d]?.ms ?? 0;
  const played = Object.keys(days).map(Number).filter((d) => d <= today && ms(d) > 0).sort((a, b) => a - b);

  let bestDay: PersonalBests['bestDay'] = null;
  for (const d of played) if (!bestDay || ms(d) > bestDay.ms) bestDay = { day: d, ms: ms(d) };

  const weeks = new Map<number, number>();
  for (const d of played) { const w = weekOf(d, weekStart); weeks.set(w, (weeks.get(w) ?? 0) + ms(d)); }
  let bestWeek: PersonalBests['bestWeek'] = null;
  for (const [start, total] of [...weeks].sort((a, b) => a[0] - b[0])) if (!bestWeek || total > bestWeek.ms) bestWeek = { start, ms: total };

  const runs = runsOf(played.filter((d) => ms(d) >= minMs));
  const length = ([a, b]: [number, number]): number => b - a + 1;
  const bestStreak = Math.max(0, ...runs.map(length));

  const totalMs = played.reduce((a, d) => a + ms(d), 0);
  const reached = MILESTONE_HOURS.filter((h) => totalMs >= h * HOUR_MS);
  const next = MILESTONE_HOURS.find((h) => totalMs < h * HOUR_MS) ?? null;

  // Today: only what today's playing did, and only against something earlier.
  const todayMs = ms(today);
  const earlierDays = played.filter((d) => d < today);
  const thisWeek = weekOf(today, weekStart);
  const earlierWeeks = [...weeks].filter(([w]) => w < thisWeek).map(([, v]) => v);
  const current = runs.length && runs[runs.length - 1][1] === today ? runs[runs.length - 1] : null;
  const earlierRuns = current ? runs.slice(0, -1).map(length) : [];
  const before = totalMs - todayMs;
  return {
    bestDay, bestWeek, bestStreak, totalMs, reached, next,
    today: {
      day: todayMs > 0 && earlierDays.length > 0 && earlierDays.every((d) => ms(d) < todayMs),
      week: todayMs > 0 && earlierWeeks.length > 0 && earlierWeeks.every((v) => v < (weeks.get(thisWeek) ?? 0)),
      streak: !!current && earlierRuns.length > 0 && earlierRuns.every((n) => n < length(current)),
      milestones: MILESTONE_HOURS.filter((h) => before < h * HOUR_MS && h * HOUR_MS <= totalMs),
    },
  };
}
