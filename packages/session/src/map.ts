import { CURRICULUM, KEY_ORDER, STAGES, type SkillRef, drillById, keysOf, prerequisites, skillOf } from '@ppt/curriculum';
import { type Mastery, type ProgressView, masteryOf } from '@ppt/progress';

/** A skill's standing on the map: its mastery, or 'locked' while a prerequisite is not yet solid. */
export type MapState = Mastery | 'locked';

export const isLearned = (m: Mastery): boolean => m === 'solid' || m === 'stale';

/** Whether a stage's new skills may be offered yet (the stage tests decide; see packages/gates). */
export type StageOpen = (stage: number) => boolean;
const allOpen: StageOpen = () => true;

/** True when the skill's stage is open and every prerequisite of the skill is solid (or was, and has gone stale). */
export function isUnlocked(ref: SkillRef, progress: ProgressView, now: number, stageOpen: StageOpen = allOpen): boolean {
  const d = drillById(ref.drill);
  return (!d || stageOpen(d.stage)) && prerequisites(ref).every((p) => isLearned(masteryOf(progress.get(skillOf(p)), now)));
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
export function buildSkillMap(progress: ProgressView, now: number, stageOpen: StageOpen = allOpen): SkillMapModel {
  const cell = (ref: SkillRef): MapCell => {
    const skill = skillOf(ref), mastery = masteryOf(progress.get(skill), now);
    return { ...ref, skill, state: mastery === 'new' && !isUnlocked(ref, progress, now, stageOpen) ? 'locked' : mastery };
  };
  return {
    keys: KEY_ORDER,
    stages: STAGES.map((s) => ({
      n: s.n,
      title: s.title,
      rows: CURRICULUM.filter((d) => d.stage === s.n).map((d) => ({
        drill: d.id,
        title: d.title,
        cells: KEY_ORDER.map((key) => (keysOf(d).includes(key) ? d.hands.map((hand) => cell({ drill: d.id, key, hand })) : [])),
      })),
    })).filter((s) => s.rows.length),
  };
}
