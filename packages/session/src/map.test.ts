import { describe, expect, it } from 'vitest';
import { DRILLS, KEY_ORDER } from '@ppt/curriculum';
import { type KeyValue, ProgressStore } from '@ppt/progress';
import { buildSkillMap } from './index';

const mem = (): KeyValue => {
  const data: Record<string, string> = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
};
const NOW = 1_000_000_000;

describe('buildSkillMap', () => {
  it('covers every drill, key and hand once', () => {
    const m = buildSkillMap(new ProgressStore(mem()), NOW);
    const rows = m.stages.flatMap((s) => s.rows);
    expect(rows.map((r) => r.drill).sort()).toEqual(DRILLS.map((d) => d.id).sort());
    for (const r of rows) expect(r.cells).toHaveLength(KEY_ORDER.length);
    expect(rows[0].cells[0].map((c) => c.skill)).toEqual(['five.major.C.R', 'five.major.C.L', 'five.major.C.B']);
  });
  it('shows only the start of the curriculum as open to a new player', () => {
    const m = buildSkillMap(new ProgressStore(mem()), NOW);
    const open = m.stages.flatMap((s) => s.rows.flatMap((r) => r.cells.flat())).filter((c) => c.state !== 'locked');
    expect(open.map((c) => c.skill)).toEqual(['five.major.C.R']);
  });
  it('opens what a solid skill unlocks and keeps learning skills marked', () => {
    const p = new ProgressStore(mem());
    for (let i = 0; i < 3; i++) p.record('five.major.C.R', { accuracy: 1, mode: 'wait', at: NOW - 1000 + i });
    p.record('five.major.C.L', { accuracy: 0.5, mode: 'wait', at: NOW - 10 });
    const five = buildSkillMap(p, NOW).stages[0].rows[0];
    expect(five.cells[0].map((c) => c.state)).toEqual(['solid', 'learning', 'locked']);
    expect(five.cells[1][0].state).toBe('new');                     // G right hand is open
    expect(buildSkillMap(p, NOW).stages[0].rows[1].cells[0][0].state).toBe('new');   // so is the minor pattern in C
  });
});
