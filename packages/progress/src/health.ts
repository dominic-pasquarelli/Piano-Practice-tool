import { type KeyValue, type ProgressView, type SkillRecord, dueAt, isStarted, skillLevel, staleAt } from './index';
import { DAY_MS, localDay } from './time';

/**
 * How well a skill is kept, 0 to 1, as it goes unplayed: the tree's colours (docs/09-tracks.md). Tied to the timings
 * of mastery, so a stale skill is never strong and a solid one never weak: 1 until its review is due; then down in a
 * straight line to HEALTH_AT_STALE by the time it goes stale; then halving its distance to HEALTH_FLOOR every
 * HEALTH_HALF_LIFE_MS. A skill being learned fades by the same rule. Null for a skill never played.
 */
export function skillHealth(r: SkillRecord | undefined, now: number): number | null {
  if (!isStarted(r)) return null;
  const due = dueAt(r), stale = staleAt(r);
  if (now <= due) return 1;
  if (now <= stale) return 1 - (1 - HEALTH_AT_STALE) * (now - due) / (stale - due);
  return HEALTH_FLOOR + (HEALTH_AT_STALE - HEALTH_FLOOR) * 0.5 ** ((now - stale) / HEALTH_HALF_LIFE_MS);
}
export const HEALTH_AT_STALE = 0.7;
export const HEALTH_FLOOR = 0.3;
export const HEALTH_HALF_LIFE_MS = 14 * DAY_MS;

/** Strong: well kept. Fading: due a refresh. Weak: much of it may be forgotten, and what is built on it is at risk. */
export type HealthBand = 'strong' | 'fading' | 'weak';
/** The lowest health of each band. */
export const HEALTH_BANDS: Record<HealthBand, number> = { strong: 0.8, fading: 0.55, weak: 0 };
export const bandOf = (health: number): HealthBand => (health >= HEALTH_BANDS.strong ? 'strong' : health >= HEALTH_BANDS.fading ? 'fading' : 'weak');

/** A group of skills taken together (one drill's keys and hands, a piece's hands). */
export interface GroupHealth {
  /** Mean level of all its skills: how much of it is learned. */
  level: number;
  /** Mean health of the skills started: how well what was learned is kept. Null when none is started. */
  health: number | null;
  /** The started skill with the least health: the one to refresh. */
  weakest?: string;
  started: number;
  /** Skills solid or stale. */
  learned: number;
  total: number;
}

export function groupHealth(skills: string[], view: ProgressView, now: number, dayOf: (ms: number) => number = localDay): GroupHealth {
  let level = 0, sum = 0, started = 0, learned = 0, least = Infinity, weakest: string | undefined;
  for (const skill of skills) {
    const r = view.get(skill), l = skillLevel(r, dayOf), h = skillHealth(r, now);
    level += l;
    if (l === 1) learned++;
    if (h == null) continue;
    started++; sum += h;
    if (h < least) { least = h; weakest = skill; }
  }
  return {
    level: skills.length ? level / skills.length : 0, health: started ? sum / started : null,
    ...(weakest ? { weakest } : {}), started, learned, total: skills.length,
  };
}

/**
 * The tree's level and health, a day at a time, so the way each part has grown and faded can be shown: records keep
 * only the present. By local day, then by node id: [level, health], rounded to two places (health null when nothing
 * of it is started). Nodes with nothing started are left out.
 */
export type HealthDays = Record<number, Record<string, [number, number | null]>>;
export const HEALTH_KEPT_DAYS = 120;

const round2 = (x: number): number => Math.round(x * 100) / 100;

/** The log with `day`'s entry set to these nodes (replacing what it had), and days older than `keep` dropped. */
export function withHealthDay(log: HealthDays, day: number, nodes: Record<string, { level: number; health: number | null }>, keep = HEALTH_KEPT_DAYS): HealthDays {
  const entry: Record<string, [number, number | null]> = {};
  for (const [id, n] of Object.entries(nodes)) if (n.level > 0 || n.health != null) entry[id] = [round2(n.level), n.health == null ? null : round2(n.health)];
  const out: HealthDays = {};
  for (const d of Object.keys(log).map(Number)) if (d > day - keep && d !== day) out[d] = log[d];
  out[day] = entry;
  return out;
}

/** Change in a node's level and health since its latest entry `back` days ago or more; none without one. */
export function healthTrend(log: HealthDays, id: string, today: number, now: { level: number; health: number | null }, back = 7): { level: number; health: number } | undefined {
  const day = Object.keys(log).map(Number).filter((d) => d <= today - back && log[d][id]).sort((a, b) => b - a)[0];
  if (day == null) return undefined;
  const [level, health] = log[day][id];
  return { level: now.level - level, health: now.health != null && health != null ? now.health - health : 0 };
}

/** A change this big or bigger in a week is shown as growing or fading. */
export const TREND_SHOWN = 0.05;

/** The health log, saved. */
export class HealthLogStore {
  private log: HealthDays = {};

  constructor(private kv: KeyValue | null, private key = 'ppt.health.v1') {
    try {
      const raw = kv?.getItem(key);
      if (raw) this.log = JSON.parse(raw);
    } catch { /* corrupt or unavailable storage: start empty */ }
  }

  get days(): HealthDays { return this.log; }

  /** Set today's entry and save. */
  record(day: number, nodes: Record<string, { level: number; health: number | null }>): void {
    this.log = withHealthDay(this.log, day, nodes);
    try { this.kv?.setItem(this.key, JSON.stringify(this.log)); } catch { /* storage full or unavailable */ }
  }
}
