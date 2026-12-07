import { describe, expect, it } from 'vitest';
import { GATES, type GateSpec, drillById, isListening, isSightReading } from '@ppt/curriculum';
import { DAY_MS, type ProgressView, type SkillRecord, dayStart, localDay } from '@ppt/progress';
import {
  CHECK_DAYS, CHECK_ITEMS, GUIDED_WAIT_MS, type GateBook, type ItemResult, SIGHT_TEST_BPM, type TestItem, applyResult, buildCheck, buildTest, clearRefresh,
  emptyBook, fits, gateBefore, gateStatus, scoreItems, seeded, stageOpen, stagePassed, testSet, weightedPick,
} from './index';

/** Local times, so day boundaries match `localDay`. */
const at = (day: number, hour = 10): number => new Date(2026, 0, 5 + day, hour).getTime();
const spec = (stage: number): GateSpec => GATES.find((g) => g.stage === stage)!;

/** Progress where the given skills are solid (and, optionally, last practised with lit keys at `guided`). */
function progressWith(skills: string[], guided?: number): ProgressView {
  const records: Record<string, SkillRecord> = {};
  for (const skill of skills) {
    records[skill] = { skill, attempts: 3, recent: [1, 1, 1], best: 1, bestBpm: null, lastPlayed: at(0), due: at(100), ...(guided ? { lastGuided: guided } : {}) };
  }
  return { get: (s) => records[s], all: () => Object.values(records) };
}
const allOf = (stage: number): string[] => testSet(spec(stage)).map((s) => s.skill);
const results = (stage: number, accuracy: number, sees: ('memory' | 'staff')[] = ['memory', 'staff']): ItemResult[] =>
  sees.map((see, i) => ({ skill: allOf(stage)[i], see, stage, accuracy }));
/** A book where `stage` has been passed (two passes on two days). */
const passed = (stage: number, book: GateBook = emptyBook()): GateBook =>
  applyResult(applyResult(book, stage, 'test', results(stage, 1), at(0)), stage, 'test', results(stage, 1), at(1));

describe('test sets and the stages they open', () => {
  it('lists each drill, key and hand the drill has', () => {
    const set = testSet(spec(1));
    expect(set).toHaveLength(2 * 5 * 3 + 2 * 3 + 1 + 1 + 3 * 2);               // playing, listening (clapping and intervals in C only), sight-reading
    expect(set[0]).toEqual({ drill: 'five.major', key: 'C', hand: 'R', skill: 'five.major.C.R' });
    expect(set.filter((s) => s.drill === 'echo.3').map((s) => s.skill)).toEqual(['echo.3.C.R', 'echo.3.G.R', 'echo.3.D.R']);
    expect(set.filter((s) => s.drill === 'sight.five')).toHaveLength(6);
    expect(fits('sight.five', 'staff')).toBe(true);
    expect(fits('sight.five', 'memory')).toBe(false);                          // a new tune cannot be played from memory
    expect(testSet(spec(5)).filter((s) => s.drill.startsWith('prog')).every((s) => s.hand !== 'B')).toBe(true);  // progressions have no Both
    for (const stage of [3, 4, 5, 6]) expect(testSet(spec(stage)).filter((s) => isSightReading(drillById(s.drill)!)).map((s) => s.skill.slice(-3))).toEqual(['C.B', 'G.B', 'F.B']);
    for (const g of GATES) for (const part of g.set) for (const d of part.drills) expect(drillById(d), d).toBeDefined();
  });

  it('stage 8 tests its own new skills: minor keys, wider keys, sevenths, every interval, chord kinds and minor chords by ear', () => {
    const set = testSet(spec(8));
    expect(set).toHaveLength(2 * 3 * 2 + 3 * 2 + 2 * 3 * 2 + 3 + 3 + 2 + 3);
    expect(set.every((s) => drillById(s.drill)!.stage === 8)).toBe(true);
    expect(set.filter((s) => s.drill === 'hear.mchords4').map((s) => s.skill)).toEqual(['hear.mchords4.A.R', 'hear.mchords4.E.R', 'hear.mchords4.D.R']);
    expect(set.filter((s) => s.drill === 'scale2.updown').map((s) => s.key)).toEqual(['D', 'D', 'Bb', 'Bb', 'Eb', 'Eb']);
    expect(stageOpen(8, emptyBook())).toBe(false);
    expect(stageOpen(8, passed(6))).toBe(true);
    expect(stagePassed(6, passed(6))).toBe(true);                             // what opens the pieces after stage 6
    expect(stagePassed(6, emptyBook())).toBe(false);
    expect(stagePassed(5, passed(6))).toBe(false);
    const test = buildTest(spec(8), emptyBook(), progressWith(allOf(8)), at(3), seeded(4));
    expect(test).toHaveLength(9);
    expect(test.filter((i) => i.see === 'listening').map((i) => i.drill)).toEqual(['hear.chords7', 'hear.mchords4']);
    expect(test.filter((i) => i.see !== 'listening').every((i) => i.timing === 'tempo' && i.bpm === 60)).toBe(true);
  });

  it('opens a stage’s new skills once the test before it is first passed, and keeps them open after a send-back', () => {
    expect(stageOpen(0, emptyBook())).toBe(true);
    expect(stageOpen(1, emptyBook())).toBe(false);
    expect(gateBefore(8)?.stage).toBe(6);
    const book = passed(0);
    expect(stageOpen(1, book)).toBe(true);
    expect(stageOpen(2, book)).toBe(false);
    const sentBack = { ...book, gates: { ...book.gates, 0: { ...book.gates[0], passed: false } } };
    expect(stageOpen(1, sentBack)).toBe(true);
  });
});

describe('when a test opens', () => {
  it('waits until every skill in the set is solid', () => {
    const some = progressWith(allOf(1).slice(0, 10));
    expect(gateStatus(spec(1), emptyBook(), some, at(3))).toEqual({ state: 'locked', missing: 34, total: 44 });
  });

  it('waits 20 hours after practice with lit keys', () => {
    const p = progressWith(allOf(0), at(3, 9));
    expect(gateStatus(spec(0), emptyBook(), p, at(3, 12))).toEqual({ state: 'wait', until: at(3, 9) + GUIDED_WAIT_MS, reason: 'guided', passes: 0, retest: false });
    expect(gateStatus(spec(0), emptyBook(), p, at(4, 6))).toMatchObject({ state: 'ready', passes: 0 });
  });

  it('takes one attempt a day, and counts as passed after passes on two different days', () => {
    const p = progressWith(allOf(0));
    let book = applyResult(emptyBook(), 0, 'test', results(0, 1), at(3, 9));
    expect(gateStatus(spec(0), book, p, at(3, 20))).toMatchObject({ state: 'wait', reason: 'today', until: dayStart(localDay(at(4))), passes: 1 });
    expect(gateStatus(spec(0), book, p, at(4, 8))).toMatchObject({ state: 'ready', passes: 1 });
    book = applyResult(book, 0, 'test', results(0, 0.5), at(4, 8));             // a miss in between does not undo the first pass
    book = applyResult(book, 0, 'test', results(0, 0.95), at(5, 8));
    expect(book.gates[0]).toMatchObject({ passed: true, passedAt: at(5, 8), check: { step: 0, due: at(5, 8) + CHECK_DAYS[0] * DAY_MS } });
    expect(gateStatus(spec(0), book, p, at(6))).toMatchObject({ state: 'passed', at: at(5, 8) });
    expect(gateStatus(spec(0), book, p, at(5 + CHECK_DAYS[0], 9))).toMatchObject({ state: 'check' });
  });
});

describe('scoring', () => {
  it('passes each section on its own at 90%', () => {
    const items: ItemResult[] = [
      { skill: 'a', see: 'memory', stage: 1, accuracy: 1 }, { skill: 'b', see: 'memory', stage: 1, accuracy: 0.9 },
      { skill: 'c', see: 'staff', stage: 1, accuracy: 1 }, { skill: 'd', see: 'staff', stage: 1, accuracy: 0.7 },
    ];
    const s = scoreItems(items);
    expect(s.sections.map((x) => [x.see, Math.round(x.accuracy * 100), x.passed])).toEqual([['memory', 95, true], ['staff', 85, false]]);
    expect(s.passed).toBe(false);
    expect(s.missed.map((m) => m.skill)).toEqual(['d']);
  });
});

describe('sending back and spot checks', () => {
  it('sends an earlier stage back after its items are missed on two different days, and blocks later tests until it is passed again', () => {
    let book = passed(0);
    const stage1 = progressWith([...allOf(0), ...allOf(1)]);
    const missEarlier = (day: number): void => {
      book = applyResult(book, 1, 'test', [...results(1, 1), { skill: allOf(0)[0], see: 'memory', stage: 0, accuracy: 0.4 }], at(day));
    };
    missEarlier(3);
    expect(book.gates[0]).toMatchObject({ passed: true, strikes: [at(3)] });
    expect(book.refresh).toEqual([{ skill: allOf(0)[0], see: 'memory', stage: 0, at: at(3) }]);
    missEarlier(4);
    expect(book.gates[0]).toMatchObject({ passed: false, passes: [], strikes: [], reopenedAt: at(4) });
    expect(gateStatus(spec(1), book, stage1, at(5))).toEqual({ state: 'blocked', by: 0 });
    expect(gateStatus(spec(0), book, stage1, at(5))).toMatchObject({ state: 'ready', retest: true });
    expect(stageOpen(1, book)).toBe(true);                                      // stage 1 stays open to practise
  });

  it('clears an earlier stage’s strikes when its items are all right', () => {
    let book = passed(0);
    book = applyResult(book, 1, 'test', [{ skill: allOf(0)[0], see: 'memory', stage: 0, accuracy: 0.5 }], at(3));
    book = applyResult(book, 1, 'test', [{ skill: allOf(0)[0], see: 'memory', stage: 0, accuracy: 1 }], at(4));
    expect(book.gates[0].strikes).toEqual([]);
    expect(book.refresh).toEqual([]);
  });

  it('moves spot checks further off when passed; a missed one comes back the next day, and a second miss sends the stage back', () => {
    let book = passed(0);
    const due = book.gates[0].check!.due;
    book = applyResult(book, 0, 'check', results(0, 1, ['memory']), due);
    expect(book.gates[0].check).toEqual({ step: 1, due: due + CHECK_DAYS[1] * DAY_MS });
    const next = book.gates[0].check!.due;
    book = applyResult(book, 0, 'check', results(0, 0.5, ['memory']), next);
    expect(book.gates[0]).toMatchObject({ passed: true, check: { step: 1, due: dayStart(localDay(next) + 1) } });
    book = applyResult(book, 0, 'check', results(0, 0.5, ['memory']), next + DAY_MS);
    expect(book.gates[0]).toMatchObject({ passed: false, passedAt: at(1) });
  });

  it('takes an item off the refresh list once it is played well in the same condition', () => {
    const book: GateBook = { gates: {}, refresh: [{ skill: 'x', see: 'staff', stage: 1, at: 0 }] };
    expect(clearRefresh(book, 'x', 'memory', 1)).toBe(book);
    expect(clearRefresh(book, 'x', 'staff', 0.8)).toBe(book);
    expect(clearRefresh(book, 'x', 'staff', 0.95).refresh).toEqual([]);
  });
});

describe('building tests', () => {
  it('draws each section from the set, in mixed order, at the stage’s tempo, and the same seed gives the same test', () => {
    const p = progressWith(allOf(1));
    const items = buildTest(spec(1), emptyBook(), p, at(3), seeded(7));
    expect(items).toHaveLength(10);
    expect(items.filter((i) => i.see === 'memory')).toHaveLength(4);
    const played = items.filter((i) => i.see !== 'listening');
    // Known drills at the stage's tempo; unseen tunes at ♩=60 in every stage.
    const unseen = (i: TestItem): boolean => isSightReading(drillById(i.drill)!);
    expect(played.every((i) => i.stage === 1 && i.timing === 'tempo' && i.bpm === (unseen(i) ? SIGHT_TEST_BPM : 100))).toBe(true);
    expect(SIGHT_TEST_BPM).toBe(60);
    for (let seed = 1; seed < 20; seed++) {
      const sight = buildTest(spec(2), emptyBook(), progressWith(allOf(2)), at(3), seeded(seed)).filter(unseen);
      expect(sight.every((i) => i.timing === 'tempo' && i.bpm === 60)).toBe(true);
    }
    expect(new Set(items.map((i) => `${i.skill}|${i.see}`)).size).toBe(10);
    expect(buildTest(spec(1), emptyBook(), p, at(3), seeded(7))).toEqual(items);
    expect(buildTest(spec(1), emptyBook(), p, at(3), seeded(8))).not.toEqual(items);
  });

  it('mixes in about a quarter from earlier stages once their test was taken, never reading a drill that has no staff', () => {
    const book = passed(0), p = progressWith([...allOf(0), ...allOf(1)]);
    const items = buildTest(spec(1), book, p, at(3), seeded(3));
    expect(items.filter((i) => i.stage === 0)).toHaveLength(2);                 // one in each section of four
    expect(items.filter((i) => i.see === 'staff').every((i) => !drillById(i.drill)?.recall)).toBe(true);
    expect(items.filter((i) => i.stage === 0).every((i) => i.timing === 'wait')).toBe(true);
  });

  it('fills the listening section with listening drills only, never at tempo, and keeps them out of the others', () => {
    const p = progressWith(allOf(1));
    for (let seed = 1; seed < 20; seed++) {
      const items = buildTest(spec(1), emptyBook(), p, at(3), seeded(seed));
      const ear = items.filter((i) => i.see === 'listening');
      expect(ear).toHaveLength(2);
      expect(ear.every((i) => isListening(drillById(i.drill)!) && i.timing === 'wait' && i.bpm == null)).toBe(true);
      expect(items.filter((i) => i.see !== 'listening').some((i) => isListening(drillById(i.drill)!))).toBe(false);
    }
    expect(fits('hear.five', 'listening')).toBe(true);
    expect(fits('hear.five', 'memory')).toBe(false);
    expect(fits('five.major', 'listening')).toBe(false);
    expect(fits('orient.find', 'staff')).toBe(false);
  });

  it('mixes earlier stages’ listening drills into a later listening section', () => {
    const book = passed(1, passed(0)), p = progressWith([...allOf(0), ...allOf(1), ...allOf(2)]);
    const items = buildTest(spec(2), book, p, at(3), seeded(5));
    const ear = items.filter((i) => i.see === 'listening');
    expect(ear.map((i) => i.stage).sort()).toEqual([1, 2]);
  });

  it('builds a spot check of a few of the stage’s items', () => {
    const check = buildCheck(spec(2), emptyBook(), progressWith(allOf(2)), at(3), seeded(1));
    expect(check).toHaveLength(CHECK_ITEMS);
    expect(check.every((i) => i.stage === 2)).toBe(true);
  });

  it('picks heavier items more often', () => {
    const rand = seeded(11);
    let heavy = 0;
    for (let i = 0; i < 400; i++) if (weightedPick([{ item: 'a', weight: 1 }, { item: 'b', weight: 9 }], 1, rand)[0] === 'b') heavy++;
    expect(heavy).toBeGreaterThan(320);
    expect(weightedPick([{ item: 'a', weight: 1 }, { item: 'b', weight: 1 }], 5, rand).sort()).toEqual(['a', 'b']);
  });
});
