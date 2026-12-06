import { describe, expect, it } from 'vitest';
import type { ProgressView, SkillRecord } from '@ppt/progress';
import { MIX_FORMATS, buildMix, emptyBook, mixPool, seeded, testedStages, weakAreas } from './index';

const NOW = new Date(2026, 5, 1).getTime();
function progressOf(acc: Record<string, number>): ProgressView {
  const records: Record<string, SkillRecord> = {};
  for (const [skill, a] of Object.entries(acc)) records[skill] = { skill, attempts: 3, recent: [a, a, a], best: a, bestBpm: null, lastPlayed: NOW - 86_400_000 };
  return { get: (s) => records[s], all: () => Object.values(records) };
}
const stage1 = ['five.major.C.R', 'five.major.C.L', 'five.major.G.R', 'five.minor.C.R', 'five.minor.D.L', 'five.major.D.B'];
const book = { gates: { 0: { stage: 0, passes: [], passed: false, strikes: [], history: [{ at: 1, kind: 'test' as const, items: [], passed: false }] } }, refresh: [{ skill: 'five.minor.D.L', see: 'staff' as const, stage: 1, at: 1 }] };

describe('practice mixes', () => {
  it('draws from the played skills of one stage, or of every stage whose test was taken', () => {
    const p = progressOf({ ...Object.fromEntries(stage1.map((s) => [s, 1])), 'orient.fingers.C.R': 1, 'scale.up.C.R': 1 });
    expect(mixPool({ kind: 'stage', stage: 1 }, emptyBook(), p).map((s) => s.skill).sort()).toEqual([...stage1].sort());
    expect(testedStages(book)).toEqual([0]);
    expect(mixPool({ kind: 'global' }, book, p).map((s) => s.skill)).toEqual(['orient.fingers.C.R']);
  });

  it('rotates the ways of playing, keeps refresh items as they were missed, and never repeats a drill back to back', () => {
    const p = progressOf({ 'five.major.C.R': 1, 'five.major.C.L': 0.6, 'five.major.G.R': 1, 'five.minor.C.R': 1, 'five.minor.D.L': 1, 'five.major.D.B': 1 });
    const pool = mixPool({ kind: 'stage', stage: 1 }, book, p);
    const mix = buildMix(pool, book, p, NOW, seeded(4), 2, 6);
    expect(mix).toHaveLength(6);
    expect(new Set(mix.map((m) => m.skill)).size).toBe(6);
    const refresh = mix.find((m) => m.skill === 'five.minor.D.L')!;
    expect([refresh.see, refresh.why]).toEqual(['staff', 'missed']);
    expect(mix.find((m) => m.skill === 'five.major.C.L')!.why).toBe('weak');
    mix.forEach((m, i) => { if (m.skill !== 'five.minor.D.L') expect([m.see, m.timing]).toEqual([MIX_FORMATS[(2 + i) % MIX_FORMATS.length].see, MIX_FORMATS[(2 + i) % MIX_FORMATS.length].timing]); });
    const drills = mix.map((m) => m.drill);
    const repeats = drills.filter((d, i) => i > 0 && d === drills[i - 1]).length;
    expect(repeats).toBe(Math.max(0, 2 * Math.max(...['five.major', 'five.minor'].map((d) => drills.filter((x) => x === d).length)) - drills.length - 1));
  });

  it('plays listening drills by ear, whatever the turn', () => {
    const p = progressOf({ 'hear.five.C.R': 1, 'echo.3.C.R': 1, 'echo.3.G.L': 1, 'five.major.C.R': 1 });
    const mix = buildMix(mixPool({ kind: 'stage', stage: 1 }, emptyBook(), p), emptyBook(), p, NOW, seeded(9), 0, 4);
    for (const m of mix) {
      if (m.drill === 'five.major') expect(m.see).not.toBe('listening');
      else expect([m.see, m.timing]).toEqual(['listening', 'wait']);
    }
  });

  it('names the weakest areas: missed items first, then lowest accuracy', () => {
    const p = progressOf({ 'five.major.C.L': 0.6, 'five.major.G.L': 0.8, 'five.major.C.R': 1, 'five.minor.D.L': 0.95 });
    const pool = mixPool({ kind: 'stage', stage: 1 }, book, p);
    const areas = weakAreas(pool, book, p);
    expect(areas.map((a) => [a.drill, a.hand, Math.round(a.accuracy * 100), a.missed])).toEqual([['five.minor', 'L', 95, 1], ['five.major', 'L', 70, 0]]);
    expect(areas[0].stageTitle).toBe('Five-finger patterns');
  });
});
