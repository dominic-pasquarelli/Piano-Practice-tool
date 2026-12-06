import { describe, expect, it } from 'vitest';
import {
  DRILLS, SIGHT_LEVELS, SIGHT_MAX_NOTES, SKILL_ORDER, drillById, expand, isSightReading, keysOf, lineOf, prerequisites, seeded, sightDegrees, sightRhythm, sightTune, skillTitle,
} from './index';

const get = (id: string) => drillById(id)!;
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

describe('sight-reading tunes', () => {
  it('fill whole bars, end on a long note, and fit on one page of the staff', () => {
    for (const id of [1, 2] as const) {
      const level = SIGHT_LEVELS[id];
      for (let seed = 1; seed < 60; seed++) {
        const { meter, durs } = sightRhythm(level, seeded(seed));
        expect(level.meters).toContain(meter);
        expect(sum(durs)).toBe(meter * level.bars);
        expect(durs[durs.length - 1]).toBeGreaterThanOrEqual(2);
        expect(durs.length).toBeLessThanOrEqual(SIGHT_MAX_NOTES);
        // No note crosses a bar line.
        let at = 0;
        for (const d of durs) { expect(Math.floor(at / meter)).toBe(Math.floor((at + d - 1e-9) / meter)); at += d; }
      }
    }
  });

  it('level 1 moves by steps and thirds from the key note back to it, never repeating a note', () => {
    for (let seed = 1; seed < 60; seed++) {
      const d = sightDegrees(12, SIGHT_LEVELS[1], seeded(seed));
      expect(d).toHaveLength(12);
      expect(d[0]).toBe(0);
      expect(d[d.length - 1]).toBe(0);
      d.forEach((x, i) => {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(4);
        if (i) { expect(x).not.toBe(d[i - 1]); expect(Math.abs(x - d[i - 1])).toBeLessThanOrEqual(2); }
      });
    }
  });

  it('level 2 may start on any note of the key chord and move up to a fifth', () => {
    const firsts = new Set<number>(), moves = new Set<number>();
    for (let seed = 1; seed < 120; seed++) {
      const d = sightDegrees(12, SIGHT_LEVELS[2], seeded(seed));
      firsts.add(d[0]);
      d.forEach((x, i) => { if (i) moves.add(Math.abs(x - d[i - 1])); });
      expect(d[d.length - 1]).toBe(0);
    }
    expect([...firsts].sort()).toEqual([0, 2, 4]);
    expect(Math.max(...moves)).toBe(4);
    expect(moves.has(0)).toBe(true);
  });

  it('the same seed gives the same tune, and another seed another', () => {
    expect(sightTune(SIGHT_LEVELS[2], seeded(5))).toEqual(sightTune(SIGHT_LEVELS[2], seeded(5)));
    const tunes = new Set([1, 2, 3, 4, 5, 6].map((s) => sightTune(SIGHT_LEVELS[1], seeded(s)).degrees.join()));
    expect(tunes.size).toBe(6);
  });
});

describe('sight-reading drills', () => {
  it('run on their own unlock line, and their names say so', () => {
    expect(DRILLS.filter(isSightReading).map((d) => d.id)).toEqual(['sight.five', 'sight.rhythm', 'sight.minor']);
    expect(lineOf(get('sight.five'))).toBe('sight');
    expect(lineOf(get('scale.up'))).toBe('play');
    expect(skillTitle('sight.five.G.L')).toBe('Sight-reading in G major, left hand');
    // The drill after them on the playing line still follows the playing drill before it.
    expect(prerequisites({ drill: 'scale.updown', key: 'C', hand: 'R' })).toEqual([{ drill: 'scale.up', key: 'C', hand: 'R' }]);
  });

  it('expand a tune in the five-finger position of the key, for each hand, with its meter', () => {
    const ex = expand(get('sight.rhythm'), 'G', 'R', { variant: 3 });
    const tune = sightTune(SIGHT_LEVELS[2], seeded(3));
    expect(ex.meter).toBe(tune.meter);
    expect(ex.steps.map((s) => s.dur)).toEqual(tune.durs);
    expect(ex.steps.map((s) => s.expect[0].midi)).toEqual(tune.degrees.map((d) => [67, 69, 71, 72, 74][d]));
    expect(ex.steps.map((s) => s.expect[0].finger)).toEqual(tune.degrees.map((d) => d + 1));
    const left = expand(get('sight.five'), 'C', 'L', { variant: 3 });
    expect(left.steps.every((s) => s.expect[0].hand === 'L' && s.expect[0].midi >= 48 && s.expect[0].midi <= 55)).toBe(true);
    expect(left.steps.map((s) => s.expect[0].finger)).toEqual(left.steps.map((s) => 5 - (s.expect[0].midi === 48 ? 0 : [48, 50, 52, 53, 55].indexOf(s.expect[0].midi))));
    expect(expand(get('sight.five'), 'C', 'R', { variant: 4 }).steps).not.toEqual(expand(get('sight.five'), 'C', 'R', { variant: 5 }).steps);
    expect(expand(get('scale.up'), 'C', 'R').meter).toBeUndefined();
  });

  it('minor tunes are in the minor five-finger position of the key’s parallel minor, with its key signature', () => {
    const ex = expand(get('sight.minor'), 'A', 'R', { variant: 7 });
    const tune = sightTune(SIGHT_LEVELS[2], seeded(7));
    expect(ex.steps.map((s) => s.expect[0].midi)).toEqual(tune.degrees.map((d) => [69, 71, 72, 74, 76][d]));
    expect(skillTitle('sight.minor.D.L')).toBe('Sight-reading in D minor, left hand');
    expect(skillTitle('sight.minor.Db.R')).toBe('Sight-reading in C♯ minor, right hand');
    // D minor: one flat, the same signature as the minor scale drills.
    expect(expand(get('sight.minor'), 'D', 'R', { variant: 1 }).signature).toEqual(expand(get('minor.up'), 'D', 'R').signature);
    // Its first skill follows major tunes with rhythm and the minor five-finger pattern; the next key follows the one before.
    // Reading starts in A minor (no sharps or flats), then D minor, as the exam boards do; not in C minor's three flats.
    expect(prerequisites({ drill: 'sight.minor', key: 'A', hand: 'R' })).toEqual([{ drill: 'sight.rhythm', key: 'C', hand: 'R' }, { drill: 'five.minor', key: 'C', hand: 'R' }]);
    expect(prerequisites({ drill: 'sight.minor', key: 'D', hand: 'R' })).toEqual([{ drill: 'sight.minor', key: 'A', hand: 'R' }]);
    expect(keysOf(get('sight.minor'))).toHaveLength(12);
    const offered = SKILL_ORDER.filter((r) => r.drill === 'sight.minor').map((r) => r.key);
    expect(offered.slice(0, 6)).toEqual(['A', 'A', 'D', 'D', 'E', 'E']);
  });
});
