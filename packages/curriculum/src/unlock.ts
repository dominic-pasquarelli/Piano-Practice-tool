import { MAJOR_KEYS } from '@ppt/theory';
import { DRILLS, drillById } from './catalog';
import { type DrillTemplate, HAND_LABEL, type HandChoice, describeSkill, handFree, inMinorKey, lineOf, skillId } from './recipes';

/**
 * Order in which keys are introduced: white-key tonics first (the stage 1 and 2 keys of the
 * curriculum doc), then keys whose tonic is a black key. Content data: change freely.
 */
export const KEY_ORDER: string[] = ['C', 'G', 'D', 'A', 'F', 'E', 'B', 'Bb', 'Eb', 'Ab', 'Db', 'F#'];
/**
 * Order in which minor keys are introduced, named by the major key whose parallel minor is played (Db is C♯ minor):
 * the exam boards' first minor keys, A, D and E minor, then by the number of sharps or flats. Content data.
 */
export const MINOR_KEY_ORDER: string[] = ['A', 'D', 'E', 'G', 'B', 'C', 'F#', 'F', 'Db', 'Bb', 'Ab', 'Eb'];

/** One drill, in one key, for one hand: the unit that progress tracks. */
export interface SkillRef {
  drill: string;
  key: string;
  hand: HandChoice;
}

export const skillOf = (r: SkillRef): string => skillId(r.drill, r.key, r.hand);

/** Drills in the order they are learned: by stage, then catalogue order. */
export const CURRICULUM: DrillTemplate[] = DRILLS.map((d, i) => ({ d, i })).sort((a, b) => a.d.stage - b.d.stage || a.i - b.i).map(({ d }) => d);

/** Keys a drill exists in, in unlock order: the drill's own `keys`, else all twelve, in minor key order for minor drills. */
export const keysOf = (d: DrillTemplate): string[] => d.keys ?? (inMinorKey(d) ? MINOR_KEY_ORDER : KEY_ORDER);
/** The key to play a drill in when `key` is chosen: that key if the drill has it, else the drill's first. */
export const keyFor = (d: DrillTemplate, key: string): string => (keysOf(d).includes(key) ? key : keysOf(d)[0]);

/** Read a skill id back into its parts, or null if it names nothing in the current catalogue. */
export function parseSkill(skill: string): SkillRef | null {
  const parts = skill.split('.');
  if (parts.length < 3) return null;
  const hand = parts.pop() as HandChoice, key = parts.pop()!, drill = parts.join('.');
  const d = drillById(drill);
  if (!d || !d.hands.includes(hand) || !(MAJOR_KEYS as readonly string[]).includes(key) || !keysOf(d).includes(key)) return null;
  return { drill, key, hand };
}

/** A skill in words, e.g. "C major scale, right hand"; the id itself if it names nothing in the current catalogue. */
export function skillTitle(skill: string): string {
  const r = parseSkill(skill), d = r ? drillById(r.drill) : undefined;
  if (!r || !d) return skill;
  const title = describeSkill(d, r.key, r.hand).title;
  return handFree(d) ? title : `${title}, ${HAND_LABEL[r.hand].toLowerCase()}`;
}

/**
 * What must be solid before a skill unlocks. Within a drill and key, hands unlock in the order
 * the drill lists them (right, left, both). The drill's first hand in a new key needs the key
 * before it in `keysOf` (KEY_ORDER, or MINOR_KEY_ORDER for minor drills). The first hand in the first key needs the drills it requires: by default
 * the drill before it on its own line, as playing, listening and sight-reading drills run side by side.
 */
export function prerequisites(ref: SkillRef): SkillRef[] {
  const d = drillById(ref.drill);
  if (!d) return [];
  const h = d.hands.indexOf(ref.hand);
  if (h > 0) return d.hands.slice(0, h).map((hand) => ({ drill: d.id, key: ref.key, hand }));
  const keys = keysOf(d), k = keys.indexOf(ref.key);
  if (k > 0) return [{ drill: d.id, key: keys[k - 1], hand: d.hands[0] }];
  return drillRequires(d).map(drillById).filter((r): r is DrillTemplate => !!r).map((r) => ({ drill: r.id, key: keysOf(r)[0], hand: r.hands[0] }));
}

/** The drills a drill needs before its first skill unlocks: its `requires`, else the drill before it on its own line. */
export function drillRequires(d: DrillTemplate): string[] {
  if (d.requires) return d.requires;
  const before = CURRICULUM.slice(0, CURRICULUM.indexOf(d)).filter((x) => lineOf(x) === lineOf(d)).pop();
  return before ? [before.id] : [];
}

/**
 * Every skill in the order new ones should be offered: nearest to the start of the curriculum
 * first, counting steps along drills, keys and hands alike. This interleaves new drills, keys
 * and hands instead of finishing all twelve keys of one drill before the next drill appears.
 */
export const SKILL_ORDER: SkillRef[] = CURRICULUM.flatMap((d, di) =>
  keysOf(d).flatMap((key, ki) => { return d.hands.map((hand, hi) => ({ ref: { drill: d.id, key, hand }, rank: [di + ki + hi, di, ki, hi] })); }),
).sort((a, b) => a.rank.reduce((acc, v, i) => acc || v - b.rank[i], 0)).map((x) => x.ref);
