import { describe, expect, it } from 'vitest';
import { DRILLS, KEY_ORDER } from '@ppt/curriculum';
import { DAY_MS, type KeyValue, ProgressStore } from '@ppt/progress';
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
    expect(rows[0].cells[0].map((c) => c.skill)).toEqual(['orient.fingers.C.R', 'orient.fingers.C.L']);
    expect(m.stages.map((s) => s.n)).toEqual([0, 1, 2, 3, 4, 5, 6, 8]);
  });
  it('shows only the start of the curriculum as open to a new player', () => {
    const m = buildSkillMap(new ProgressStore(mem()), NOW);
    const open = m.stages.flatMap((s) => s.rows.flatMap((r) => r.cells.flat())).filter((c) => c.state !== 'locked');
    expect(open.map((c) => c.skill)).toEqual(['orient.fingers.C.R']);
  });
  it('opens what a solid skill unlocks and keeps learning skills marked', () => {
    const p = new ProgressStore(mem());
    for (let i = 0; i < 3; i++) p.record('orient.fingers.C.R', { accuracy: 1, mode: 'wait', at: NOW - 1000 + i - (i === 0 ? 1.5 * DAY_MS : 0) });   // good runs on two days
    p.record('orient.fingers.C.L', { accuracy: 0.5, mode: 'wait', at: NOW - 10 });
    const fingers = buildSkillMap(p, NOW).stages[0].rows[0];
    expect(fingers.cells[0].map((c) => c.state)).toEqual(['solid', 'learning']);
    expect(fingers.cells[1][0].state).toBe('new');                  // G right hand is open
    expect(fingers.cells[1][1].state).toBe('locked');               // G left hand waits for G right hand
    expect(buildSkillMap(p, NOW).stages[0].rows[1].cells[0][0].state).toBe('new');   // so is finding notes in C
  });
  it('keeps minor drills in the major key columns, opening in A (A minor) first', () => {
    const p = new ProgressStore(mem());
    for (let i = 0; i < 3; i++) p.record('scale.updown.C.R', { accuracy: 1, mode: 'wait', at: NOW - 1000 + i - (i === 0 ? 1.5 * DAY_MS : 0) });
    const m = buildSkillMap(p, NOW);
    expect(m.keys).toEqual(KEY_ORDER);
    const minor = m.stages.find((s) => s.n === 8)!.rows.find((r) => r.drill === 'minor.up')!;
    const right = (key: string) => minor.cells[KEY_ORDER.indexOf(key)][0];
    expect(right('A')).toMatchObject({ skill: 'minor.up.A.R', state: 'new' });
    expect(right('C').state).toBe('locked');
    expect(right('D').state).toBe('locked');                         // D minor waits for A minor
  });
});
