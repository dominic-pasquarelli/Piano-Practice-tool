import { describe, expect, it } from 'vitest';
import { MAJOR_KEYS } from '@ppt/theory';
import { CURRICULUM, DRILLS, KEY_ORDER, SKILL_ORDER, type SkillRef, parseSkill, prerequisites, skillOf, skillTitle } from './index';

const ids = (refs: SkillRef[]) => refs.map(skillOf);

describe('unlock graph', () => {
  it('orders all twelve keys and every drill', () => {
    expect([...KEY_ORDER].sort()).toEqual([...MAJOR_KEYS].sort());
    expect(CURRICULUM).toHaveLength(DRILLS.length);
    expect(CURRICULUM.map((d) => d.stage)).toEqual([...CURRICULUM.map((d) => d.stage)].sort((a, b) => a - b));
  });
  it('round-trips skill ids, including drill ids with dots', () => {
    expect(parseSkill('prog.1564.F#.L')).toEqual({ drill: 'prog.1564', key: 'F#', hand: 'L' });
    expect(parseSkill('scale.up.C.B')).toEqual({ drill: 'scale.up', key: 'C', hand: 'B' });
    expect(parseSkill('prog.1564.C.B')).toBeNull();      // progressions have no Both-hands variant
    expect(parseSkill('gone.C.R')).toBeNull();
    expect(parseSkill('scale.up.H.R')).toBeNull();
  });
  it('names a skill in words, or gives the id back if it names nothing', () => {
    expect(skillTitle('scale.up.G.L')).toMatch(/^G .*, left hand$/);
    expect(skillTitle('gone.C.R')).toBe('gone.C.R');
  });
  it('unlocks right hand, then left, then both', () => {
    expect(ids(prerequisites({ drill: 'scale.up', key: 'G', hand: 'L' }))).toEqual(['scale.up.G.R']);
    expect(ids(prerequisites({ drill: 'scale.up', key: 'G', hand: 'B' }))).toEqual(['scale.up.G.R', 'scale.up.G.L']);
  });
  it('unlocks keys in order and drills after the one before them', () => {
    expect(ids(prerequisites({ drill: 'scale.up', key: 'D', hand: 'R' }))).toEqual(['scale.up.G.R']);
    expect(ids(prerequisites({ drill: 'scale.up', key: 'C', hand: 'R' }))).toEqual(['five.minor.C.R']);
    expect(ids(prerequisites({ drill: 'bass.251', key: 'C', hand: 'B' }))).toEqual(['prog.251.C.R', 'lh.root.1451.C.L']);
    expect(ids(prerequisites({ drill: 'minor.up', key: 'C', hand: 'R' }))).toEqual(['scale.updown.C.R']);
    expect(ids(prerequisites({ drill: 'five.major', key: 'C', hand: 'R' }))).toEqual(['orient.octaves.C.B']);   // after orientation
    expect(prerequisites({ drill: 'orient.fingers', key: 'C', hand: 'R' })).toEqual([]);
  });
  it('offers skills nearest the start first, with prerequisites always earlier', () => {
    expect(ids(SKILL_ORDER.slice(0, 4))).toEqual(['orient.fingers.C.R', 'orient.fingers.C.L', 'orient.fingers.G.R', 'orient.find.C.R']);
    const pos = new Map(SKILL_ORDER.map((r, i) => [skillOf(r), i]));
    expect(pos.size).toBe(SKILL_ORDER.length);
    for (const r of SKILL_ORDER) for (const p of prerequisites(r)) expect(pos.get(skillOf(p))!, skillOf(r)).toBeLessThan(pos.get(skillOf(r))!);
  });
});
