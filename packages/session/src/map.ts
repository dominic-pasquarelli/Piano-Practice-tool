import { CURRICULUM, KEY_ORDER, STAGES, type SkillRef, prerequisites, skillOf } from '@ppt/curriculum';
import { type Mastery, type ProgressView, masteryOf } from '@ppt/progress';

/** A skill's standing on the map: its mastery, or 'locked' while a prerequisite is not yet solid. */
export type MapState = Mastery | 'locked';

export const isLearned = (m: Mastery): boolean => m === 'solid' || m === 'stale';

/** True when every prerequisite of a skill is solid (or was, and has gone stale). */
export function isUnlocked(ref: SkillRef, progress: ProgressView, now: number): boolean {
  return prerequisites(ref).every((p) => isLearned(masteryOf(progress.get(skillOf(p)), now)));
}

export interface MapCell extends SkillRef {
  skill: string;
  state: MapState;
}

export interface MapRow {
  drill: string;
  title: string;
  /** One entry per key in KEY_ORDER; each holds the drill's hands in unlock order. */
  cells: MapCell[][];
}

export interface SkillMapModel {
  keys: string[];
  stages: { n: number; title: string; rows: MapRow[] }[];
}

/** The whole curriculum as a stage → drill × key grid, each skill with its current state. */
export function buildSkillMap(progress: ProgressView, now: number): SkillMapModel {
  const cell = (ref: SkillRef): MapCell => {
    const skill = skillOf(ref), mastery = masteryOf(progress.get(skill), now);
    return { ...ref, skill, state: mastery === 'new' && !isUnlocked(ref, progress, now) ? 'locked' : mastery };
  };
  return {
    keys: KEY_ORDER,
    stages: STAGES.map((s) => ({
      n: s.n,
      title: s.title,
      rows: CURRICULUM.filter((d) => d.stage === s.n).map((d) => ({
        drill: d.id,
        title: d.title,
        cells: KEY_ORDER.map((key) => d.hands.map((hand) => cell({ drill: d.id, key, hand }))),
      })),
    })).filter((s) => s.rows.length),
  };
}
