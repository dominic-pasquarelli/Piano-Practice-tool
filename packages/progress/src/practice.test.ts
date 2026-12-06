import { describe, expect, it } from 'vitest';
import {
  DAY_MS, IDLE_MS, type KeyValue, type PracticeDays, PracticeLogStore, STREAK_MIN_MS, addNote, addRun, calendarWeeks, compareDays,
  dateOfDay, emptyDay, levelOf, localDay, playedGap, practiceTotals, streakOf,
} from './index';

const MIN = 60_000;
/** Days with the given minutes of playing, by day number. */
const daysOf = (minutes: Record<number, number>): PracticeDays =>
  Object.fromEntries(Object.entries(minutes).map(([d, m]) => [d, { ...emptyDay(), ms: m * MIN }]));

describe('time spent playing', () => {
  it('counts the gaps between notes, leaving out pauses over 30 seconds', () => {
    expect(playedGap(null, 1000)).toBe(0);
    expect(playedGap(1000, 3000)).toBe(2000);
    expect(playedGap(0, IDLE_MS)).toBe(IDLE_MS);
    expect(playedGap(0, IDLE_MS + 1)).toBe(0);
    expect(playedGap(5000, 4000)).toBe(0);                       // clock went backwards: nothing
  });
  it('adds notes to the day they were played on, by area', () => {
    const day = (ms: number): number => Math.floor(ms / DAY_MS);
    let days: PracticeDays = {};
    let last: number | null = null;
    for (const [at, area] of [[1000, 'practice'], [3000, 'practice'], [4000, 'jam'], [60_000, 'jam']] as const) {
      days = addNote(days, last, at, area, day);
      last = at;
    }
    expect(days[0]).toEqual({ ms: 3000, notes: 4, areas: { practice: 2000, jam: 1000 }, runs: 0, good: 0 });
    days = addNote(days, last, DAY_MS + 1000, 'practice', day);     // a day later: no time carried over
    expect(days[1].ms).toBe(0);
    expect(days[1].notes).toBe(1);
  });
  it('counts whole runs and good runs, by skill, with the fastest good tempo and the solid count', () => {
    const day = (): number => 5;
    let days = addRun({}, 0, { skill: 'a', accuracy: 0.95, timing: 'tempo', see: 'keys', bpm: 80, solid: 3 }, day);
    days = addRun(days, 0, { skill: 'a', accuracy: 0.6, timing: 'tempo', see: 'keys', bpm: 100 }, day);    // too sloppy to count its tempo
    days = addRun(days, 0, { skill: 'a', accuracy: 1, timing: 'wait', see: 'memory' }, day);
    days = addRun(days, 0, { skill: 'b', accuracy: 0.9, timing: 'wait', see: 'staff', solid: 4 }, day);
    expect(days[5]).toMatchObject({ runs: 4, good: 3, solid: 4 });
    expect(days[5].skills).toEqual({ a: { runs: 3, total: 2.55, best: 1, bestBpm: 80, recall: 1 }, b: { runs: 1, total: 0.9, best: 0.9, reading: 1 } });
  });
});

describe('streaks', () => {
  it('counts days in a row with at least a minute of playing, alive until today is over', () => {
    const days = daysOf({ 10: 5, 11: 2, 12: 1, 14: 3 });
    expect(streakOf(days, 14)).toEqual({ current: 1, best: 3, today: true });
    expect(streakOf(days, 15)).toEqual({ current: 1, best: 3, today: false });   // yesterday counts until today ends
    expect(streakOf(days, 16).current).toBe(0);
    expect(streakOf(daysOf({ 12: 1, 13: 0.5 }), 13)).toEqual({ current: 1, best: 1, today: false });
  });
  it('takes the minimum from the caller', () => {
    expect(streakOf(daysOf({ 3: 0.5 }), 3, 0.5 * MIN).current).toBe(1);
    expect(STREAK_MIN_MS).toBe(MIN);
  });
});

describe('comparisons', () => {
  it('sets today against yesterday, the average of the week before, and the last 7 days against the 7 before', () => {
    const days = daysOf({ 100: 20, 99: 10, 98: 14, 93: 7, 92: 30, 86: 5 });
    const c = compareDays(days, 100);
    expect(c.today).toBe(20 * MIN);
    expect(c.yesterday).toBe(10 * MIN);
    expect(c.weekAverage).toBe((10 + 14 + 7) * MIN / 7);            // days 93 to 99
    expect(c.last7).toBe((20 + 10 + 14) * MIN);                     // days 94 to 100
    expect(c.previous7).toBe((7 + 30) * MIN);                       // days 87 to 93
  });
});

describe('totals and levels', () => {
  it('adds everything up and counts days with any playing', () => {
    const days: PracticeDays = { 1: { ms: 1000, notes: 3, areas: {}, runs: 1, good: 1 }, 2: { ...emptyDay() }, 3: { ms: 0, notes: 1, areas: {}, runs: 0, good: 0 } };
    expect(practiceTotals(days)).toEqual({ ms: 1000, days: 2, notes: 4, runs: 1, good: 1 });
  });
  it('draws a day darker from any playing, 5, 15 and 30 minutes', () => {
    expect([0, 0.2, 4.9, 5, 14, 15, 29, 30, 120].map((m) => levelOf(m * MIN))).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});

describe('calendarWeeks', () => {
  it('ends with the week holding today, columns starting on the chosen weekday', () => {
    const today = localDay(new Date(2026, 11, 3, 15).getTime());     // Thursday 3 December 2026
    expect(dateOfDay(today)).toEqual({ year: 2026, month: 11, date: 3, weekday: 4 });
    const days = daysOf({ [today]: 16, [today - 1]: 3 });
    const weeks = calendarWeeks(days, today, 4, { goalMs: 15 * MIN });
    expect(weeks).toHaveLength(4);
    const last = weeks[3];
    expect(dateOfDay(last[0].day).weekday).toBe(0);                    // a Sunday
    expect(last[4]).toMatchObject({ day: today, level: 3, goalMet: true, future: false });
    expect(last[3]).toMatchObject({ level: 1, goalMet: false });
    expect(last[5].future).toBe(true);
    expect(weeks[0][0].day).toBe(last[0].day - 21);
    const monday = calendarWeeks(days, today, 1, { weekStart: 1 })[0];
    expect(dateOfDay(monday[0].day).weekday).toBe(1);
    expect(monday[3].day).toBe(today);
  });
});

describe('PracticeLogStore', () => {
  const memory = (): KeyValue & { writes: number; data: Map<string, string> } => {
    const data = new Map<string, string>();
    return { data, writes: 0, getItem: (k) => data.get(k) ?? null, setItem(k, v) { this.writes++; data.set(k, v); } };
  };
  it('saves at most every few seconds while notes come in, and everything on flush', () => {
    const kv = memory(), store = new PracticeLogStore(kv, 'k', 5000);
    let told = 0;
    store.subscribe(() => told++);
    const t0 = Date.UTC(2026, 0, 10, 12);
    for (let i = 0; i < 10; i++) store.note(t0 + i * 1000, 'practice');
    expect(kv.writes).toBe(2);                                         // at 0 s and 5 s, nothing in between
    store.note(t0 + 10_000, 'practice');
    expect(kv.writes).toBe(3);
    store.note(t0 + 11_000, 'practice');
    expect(kv.writes).toBe(3);
    store.flush(t0 + 11_500);
    expect(kv.writes).toBe(4);
    expect(told).toBe(4);
    const again = new PracticeLogStore(kv, 'k');
    expect(practiceTotals(again.days)).toMatchObject({ ms: 11_000, notes: 12 });
  });
  it('saves a run at once and survives corrupt storage', () => {
    const kv = memory();
    kv.data.set('k', '{not json');
    const store = new PracticeLogStore(kv, 'k');
    store.run(Date.UTC(2026, 0, 10, 12), { skill: 's', accuracy: 1, timing: 'wait', see: 'keys' });
    expect(practiceTotals(new PracticeLogStore(kv, 'k').days)).toMatchObject({ runs: 1, good: 1 });
  });
});
