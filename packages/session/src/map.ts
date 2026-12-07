import { CURRICULUM, KEY_ORDER, STAGES, type SkillRef, drillById, keysOf, lessonsOpening, prerequisites, skillOf } from '@ppt/curriculum';
import { type Mastery, type ProgressView, isStarted, masteryOf } from '@ppt/progress';

/** A skill's standing on the map: its mastery, or 'locked' while a prerequisite is not yet solid. */
export type MapState = Mastery | 'locked';

export const isLearned = (m: Mastery): boolean => m === 'solid' || m === 'stale';

/** Whether a stage's new skills may be offered yet (the stage tests decide; see packages/gates). */
export type StageOpen = (stage: number) => boolean;
const allOpen: StageOpen = () => true;
/** Whether a lesson has been read and its questions answered (see packages/progress, LessonStore). */
export type LessonDone = (lesson: string) => boolean;
const allRead: LessonDone = () => true;

/**
 * A drill's stage is open and every lesson that opens it is done: its skills may unlock as their prerequisites allow.
 * Given progress, a drill already started is never shut again by a lesson (one added after it was played).
 */
export const drillOpen = (drill: string, stageOpen: StageOpen = allOpen, lessonDone: LessonDone = allRead, progress?: ProgressView): boolean => {
  const d = drillById(drill);
  if (!d) return true;
  if (!stageOpen(d.stage)) return false;
  const started = (): boolean => !!progress && keysOf(d).some((key) => d.hands.some((hand) => isStarted(progress.get(skillOf({ drill, key, hand })))));
  return lessonsOpening(d.id).every((l) => lessonDone(l.id)) || started();
};

/**
 * True when the skill's drill is open (its stage, and the lessons that open it) and every prerequisite of the skill is
 * solid (or was, and has gone stale).
 */
export function isUnlocked(ref: SkillRef, progress: ProgressView, now: number, stageOpen: StageOpen = allOpen, lessonDone: LessonDone = allRead): boolean {
  return drillOpen(ref.drill, stageOpen, lessonDone, progress) && prerequisites(ref).every((p) => isLearned(masteryOf(progress.get(skillOf(p)), now)));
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
export function buildSkillMap(progress: ProgressView, now: number, stageOpen: StageOpen = allOpen, lessonDone: LessonDone = allRead): SkillMapModel {
  const cell = (ref: SkillRef): MapCell => {
    const skill = skillOf(ref), mastery = masteryOf(progress.get(skill), now);
    return { ...ref, skill, state: mastery === 'new' && !isUnlocked(ref, progress, now, stageOpen, lessonDone) ? 'locked' : mastery };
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
