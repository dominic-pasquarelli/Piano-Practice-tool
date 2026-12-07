/**
 * Stage tests: when one opens, how a result is scored, and what it changes. Pure: time, progress and the
 * record of earlier tests are passed in. The reasons behind each number are in docs/07-gates.md.
 */
import { GATES, type GateSection, type GateSpec, type SkillRef, drillById, skillOf } from '@ppt/curriculum';
import { DAY_MS, type ProgressView, dayStart, localDay, masteryOf } from '@ppt/progress';

/** Share of notes right each section needs. */
export const PASS_MARK = 0.9;
/** Passes, on different days, for a stage to count as passed. */
export const PASSES_NEEDED = 2;
/** A test waits this long after the test set was last practised with lit keys. */
export const GUIDED_WAIT_MS = 20 * 3600 * 1000;
/** Misses of a stage's items, on different days, that send you back to retake its test. */
export const STRIKES_TO_REOPEN = 2;
/** Days from passing (or the last spot check) to the next spot check; the last one repeats. */
export const CHECK_DAYS = [30, 60, 120];
/** Items in a spot check. */
export const CHECK_ITEMS = 4;
/** Attempts kept per stage. */
export const HISTORY_KEPT = 20;

/** One item as played, for scoring. */
export interface ItemResult {
  skill: string;
  see: GateSection;
  /** The stage the item belongs to: earlier stages' items are mixed into every test. */
  stage: number;
  accuracy: number;
}

export interface Attempt {
  at: number;
  kind: 'test' | 'check';
  items: ItemResult[];
  passed: boolean;
}

export interface GateRecord {
  stage: number;
  /** Times of passing attempts since the test last opened (or reopened). */
  passes: number[];
  /** Passed now. False until two passes, and again after being sent back until it is passed again. */
  passed: boolean;
  /** When the stage was first passed: the next stage's new skills open from then on, even if sent back later. */
  passedAt?: number;
  /** Times this stage's items were missed (in its spot checks or in later tests), one a day at most. */
  strikes: number[];
  /** The next spot check while passed: CHECK_DAYS index and when it is due. */
  check?: { step: number; due: number };
  /** When it was last sent back. */
  reopenedAt?: number;
  /** When it was last attempted (test or spot check). */
  lastAttempt?: number;
  history: Attempt[];
}

/** A missed item to practise again in the same condition. */
export interface RefreshItem {
  skill: string;
  see: GateSection;
  stage: number;
  at: number;
}

export interface GateBook {
  gates: Record<number, GateRecord>;
  refresh: RefreshItem[];
}

export const emptyBook = (): GateBook => ({ gates: {}, refresh: [] });
const emptyRecord = (stage: number): GateRecord => ({ stage, passes: [], passed: false, strikes: [], history: [] });

/** Every skill in a test set. */
export function testSet(spec: GateSpec): (SkillRef & { skill: string })[] {
  const out: (SkillRef & { skill: string })[] = [];
  for (const part of spec.set) for (const drill of part.drills) {
    const d = drillById(drill);
    if (!d) continue;
    for (const key of part.keys) for (const hand of part.hands) {
      if (d.hands.includes(hand) && !out.some((o) => o.drill === drill && o.key === key && o.hand === hand)) out.push({ drill, key, hand, skill: skillOf({ drill, key, hand }) });
    }
  }
  return out;
}

/** The test that must be passed before a stage's new skills open: the nearest earlier stage's. */
export const gateBefore = (stage: number, gates: GateSpec[] = GATES): GateSpec | undefined =>
  gates.filter((g) => g.stage < stage).sort((a, b) => b.stage - a.stage)[0];

/** True once a stage's test has been passed, even if it was sent back since: what passing it opened stays open. */
export const stagePassed = (stage: number, book: GateBook): boolean => book.gates[stage]?.passedAt != null;

/** True once a stage's new skills may be offered: stage 0 always, later ones once the test before them was passed. */
export function stageOpen(stage: number, book: GateBook, gates: GateSpec[] = GATES): boolean {
  const before = gateBefore(stage, gates);
  return !before || book.gates[before.stage]?.passedAt != null;
}

export type GateStatus =
  /** The test set is not all solid yet. */
  | { state: 'locked'; missing: number; total: number }
  /** An earlier stage was sent back: its test comes first. */
  | { state: 'blocked'; by: number }
  /** Ready later: after a night (one attempt a day) or 20 hours after practice with lit keys. */
  | { state: 'wait'; until: number; reason: 'today' | 'guided'; passes: number; retest: boolean }
  | { state: 'ready'; passes: number; retest: boolean }
  | { state: 'passed'; at: number; checkDue: number }
  /** Passed, and a spot check is due. */
  | { state: 'check'; due: number };

/** Where a stage's test stands. */
export function gateStatus(spec: GateSpec, book: GateBook, progress: ProgressView, now: number, gates: GateSpec[] = GATES): GateStatus {
  const r = book.gates[spec.stage] ?? emptyRecord(spec.stage);
  const today = (at?: number): boolean => at != null && localDay(at) === localDay(now);
  if (r.passed) {
    const due = r.check?.due ?? Infinity;
    if (now >= due && !today(r.lastAttempt)) return { state: 'check', due };
    return { state: 'passed', at: r.passedAt ?? 0, checkDue: due };
  }
  const retest = r.passedAt != null;
  const set = testSet(spec);
  if (!retest) {
    const missing = set.filter((s) => { const m = masteryOf(progress.get(s.skill), now); return m !== 'solid' && m !== 'stale'; }).length;
    if (missing) return { state: 'locked', missing, total: set.length };
  }
  const sentBack = gates.filter((g) => g.stage < spec.stage).find((g) => { const e = book.gates[g.stage]; return e?.passedAt != null && !e.passed; });
  if (sentBack) return { state: 'blocked', by: sentBack.stage };
  const passes = r.passes.length;
  if (today(r.lastAttempt)) return { state: 'wait', until: dayStart(localDay(now) + 1), reason: 'today', passes, retest };
  const guided = Math.max(0, ...set.map((s) => progress.get(s.skill)?.lastGuided ?? 0));
  if (guided && now < guided + GUIDED_WAIT_MS) return { state: 'wait', until: guided + GUIDED_WAIT_MS, reason: 'guided', passes, retest };
  return { state: 'ready', passes, retest };
}

export interface SectionScore {
  see: GateSection;
  accuracy: number;
  items: number;
  passed: boolean;
}

export interface Score {
  sections: SectionScore[];
  passed: boolean;
  missed: ItemResult[];
}

/** Each section passes on its own at PASS_MARK; the test passes when they all do. */
export function scoreItems(items: ItemResult[]): Score {
  const sees = [...new Set(items.map((i) => i.see))];
  const sections = sees.map((see) => {
    const mine = items.filter((i) => i.see === see);
    const accuracy = mine.reduce((a, i) => a + i.accuracy, 0) / mine.length;
    return { see, accuracy, items: mine.length, passed: accuracy >= PASS_MARK - 1e-9 };
  });
  return { sections, passed: sections.length > 0 && sections.every((s) => s.passed), missed: items.filter((i) => i.accuracy < PASS_MARK - 1e-9) };
}

/** A strike today, unless there is one already; sent back at STRIKES_TO_REOPEN. */
function strike(r: GateRecord, now: number): GateRecord {
  const strikes = r.strikes.some((t) => localDay(t) === localDay(now)) ? r.strikes : [...r.strikes, now];
  if (strikes.length < STRIKES_TO_REOPEN || !r.passed) return { ...r, strikes };
  return { ...r, strikes: [], passed: false, passes: [], check: undefined, reopenedAt: now };
}

const nextCheck = (step: number, now: number): { step: number; due: number } =>
  ({ step, due: now + CHECK_DAYS[Math.min(step, CHECK_DAYS.length - 1)] * DAY_MS });

/**
 * The book after a test or spot check of `stage`. A test passes towards PASSES_NEEDED; a spot check moves
 * the next one further off, or, missed, comes back the next day and strikes. Earlier stages' items in the
 * test strike their own stage when missed, and clear its strikes when all are right. Missed items are kept
 * to practise again.
 */
export function applyResult(book: GateBook, stage: number, kind: 'test' | 'check', items: ItemResult[], now: number): GateBook {
  const score = scoreItems(items);
  const gates = { ...book.gates };
  let r: GateRecord = { ...(gates[stage] ?? emptyRecord(stage)), lastAttempt: now };
  r.history = [...r.history, { at: now, kind, items, passed: score.passed }].slice(-HISTORY_KEPT);
  if (kind === 'test') {
    if (score.passed) {
      const passes = r.passes.some((t) => localDay(t) === localDay(now)) ? r.passes : [...r.passes, now];
      r = { ...r, passes };
      if (passes.length >= PASSES_NEEDED && !r.passed) r = { ...r, passed: true, passedAt: r.passedAt ?? now, strikes: [], check: nextCheck(0, now) };
    }
  } else if (score.passed) {
    r = { ...r, strikes: [], check: nextCheck((r.check?.step ?? 0) + 1, now) };
  } else {
    r = strike(r, now);
    if (r.passed) r = { ...r, check: { step: r.check?.step ?? 0, due: dayStart(localDay(now) + 1) } };
  }
  gates[stage] = r;

  for (const s of new Set(items.map((i) => i.stage).filter((s) => s !== stage))) {
    const theirs = items.filter((i) => i.stage === s), e = gates[s];
    if (!e) continue;
    gates[s] = theirs.every((i) => i.accuracy >= PASS_MARK - 1e-9) ? { ...e, strikes: [] } : strike(e, now);
  }

  const right = new Set(items.filter((i) => i.accuracy >= PASS_MARK - 1e-9).map((i) => `${i.skill}|${i.see}`));
  const refresh = book.refresh.filter((f) => !right.has(`${f.skill}|${f.see}`));
  for (const m of score.missed) {
    if (!refresh.some((f) => f.skill === m.skill && f.see === m.see)) refresh.push({ skill: m.skill, see: m.see, stage: m.stage, at: now });
  }
  return { gates, refresh };
}

/** Practised well again in the same condition: off the refresh list. */
export function clearRefresh(book: GateBook, skill: string, see: GateSection, accuracy: number): GateBook {
  if (accuracy < PASS_MARK - 1e-9 || !book.refresh.some((f) => f.skill === skill && f.see === see)) return book;
  return { ...book, refresh: book.refresh.filter((f) => !(f.skill === skill && f.see === see)) };
}
