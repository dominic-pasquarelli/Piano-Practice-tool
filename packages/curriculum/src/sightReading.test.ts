import { describe, expect, it } from 'vitest';
import { DYNAMIC_ORDER } from '@ppt/exercise-engine';
import {
  DRILLS, SIGHT_LEVELS, SIGHT_MAX_NOTES, SKILL_ORDER, drillById, expand, isSightReading, keysOf, lineOf, prerequisites, seeded, sightDegrees, sightRhythm, sightTune, skillTitle,
  GATES, describeSkill, foldRests, noteBars, sightBass, sightHands, sightMarks, tieOver,
} from './index';

const get = (id: string) => drillById(id)!;
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
/** The first seed (a drill's variant) whose tune at a level passes a test: the tune in one hand or the other. */
const seedWhere = (level: keyof typeof SIGHT_LEVELS, test: (t: ReturnType<typeof sightTune>) => boolean, minor = false): number => {
  let seed = 1;
  while (!test(sightTune(SIGHT_LEVELS[level], seeded(seed), minor))) seed++;
  return seed;
};

describe('sight-reading tunes', () => {
  it('fill whole bars, end on a long note, and fit on one page of the staff', () => {
    for (const id of [1, 2, 3, 4, 5, 6, 7] as const) {
      const level = SIGHT_LEVELS[id];
      for (let seed = 1; seed < 60; seed++) {
        const { time, meter, durs: rhythm } = sightRhythm(level, seeded(seed));
        const durs = rhythm.map(Math.abs);                                       // a rest is a negative length
        expect(level.meters).toContain(`${time.top}/${time.bottom}`);
        expect(sum(durs)).toBe(meter * level.bars);
        expect(durs[durs.length - 1]).toBeGreaterThanOrEqual(time.bottom === 8 ? 1.5 : 2);   // a dotted quarter in 6/8
        expect(durs.length).toBeLessThanOrEqual((SIGHT_MAX_NOTES * level.bars) / 4);   // a page for every four bars
        // No note crosses a bar line.
        let at = 0;
        for (const d of durs) { expect(Math.floor(at / meter)).toBe(Math.floor((at + d - 1e-9) / meter)); at += d; }
      }
    }
  });

  it('adds the dotted quarter and 2/4 at level 3, and rests inside the tune from level 4, never starting a bar', () => {
    const rhythms = (id: 1 | 2 | 3 | 4 | 5 | 6): number[][] => Object.values(SIGHT_LEVELS[id].rhythms).flat();
    expect(rhythms(2).flat().some((d) => d === 1.5 || d < 0)).toBe(false);
    expect(rhythms(3).some((b) => b.includes(1.5))).toBe(true);
    expect(SIGHT_LEVELS[3].meters).toEqual(['4/4', '3/4', '2/4']);
    expect(rhythms(3).flat().some((d) => d < 0)).toBe(false);
    for (const id of [4, 5, 6] as const) {
      expect(rhythms(id).some((b) => b.some((d) => d < 0))).toBe(true);
      expect(rhythms(id).every((b) => b[0] > 0)).toBe(true);                   // a bar starts on a note
      expect(Object.values(SIGHT_LEVELS[id].endings).flat().flat().every((d) => d > 0)).toBe(true);
    }
    // A rest folds into the note before it: the step lasts until the next note, and the note is written shorter.
    expect(foldRests([1, -1, 2, 2, -1, 1])).toEqual({ durs: [2, 2, 3, 1], rests: [1, 0, 1, 0] });
    let withRests = 0;
    for (let seed = 1; seed < 40; seed++) {
      const tune = sightTune(SIGHT_LEVELS[5], seeded(seed));
      if (!tune.rests) continue;
      withRests++;
      const ex = expand(get('sight.together'), 'C', 'B', { variant: seed });
      ex.steps.forEach((s, i) => {
        const right = s.expect.filter((n) => n.hand === 'R');
        expect(s.dur).toBe(tune.durs[i]);
        expect(right[0].beats ?? s.dur).toBe(tune.durs[i] - tune.rests![i]);
      });
    }
    expect(withRests).toBeGreaterThan(10);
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
    expect(DRILLS.filter(isSightReading).map((d) => d.id)).toEqual([
      'sight.five', 'sight.rhythm', 'sight.minor', 'sight.divided', 'sight.wider', 'sight.together', 'sight.eight', 'sight.mtogether',
    ]);
    expect(lineOf(get('sight.five'))).toBe('sight');
    expect(lineOf(get('scale.up'))).toBe('play');
    expect(skillTitle('sight.five.G.L')).toBe('Sight-reading in G major: five-finger tunes, left hand');
    // The drill after them on the playing line still follows the playing drill before it.
    expect(prerequisites({ drill: 'scale.updown', key: 'C', hand: 'R' })).toEqual([{ drill: 'scale.up', key: 'C', hand: 'R' }]);
  });

  it('expand a tune in the five-finger position of the key, for each hand, with its meter', () => {
    const ex = expand(get('sight.rhythm'), 'G', 'R', { variant: 3 });
    const tune = sightTune(SIGHT_LEVELS[2], seeded(3));
    expect(ex.time).toEqual(tune.time);
    expect(ex.steps.map((s) => s.dur)).toEqual(tune.durs);
    expect(ex.steps.map((s) => s.expect[0].midi)).toEqual(tune.degrees.map((d) => [67, 69, 71, 72, 74][d]));
    expect(ex.steps.map((s) => s.expect[0].finger)).toEqual(tune.degrees.map((d) => d + 1));
    const left = expand(get('sight.five'), 'C', 'L', { variant: 3 });
    expect(left.steps.every((s) => s.expect[0].hand === 'L' && s.expect[0].midi >= 48 && s.expect[0].midi <= 55)).toBe(true);
    expect(left.steps.map((s) => s.expect[0].finger)).toEqual(left.steps.map((s) => 5 - (s.expect[0].midi === 48 ? 0 : [48, 50, 52, 53, 55].indexOf(s.expect[0].midi))));
    expect(expand(get('sight.five'), 'C', 'R', { variant: 4 }).steps).not.toEqual(expand(get('sight.five'), 'C', 'R', { variant: 5 }).steps);
    expect(expand(get('scale.up'), 'C', 'R').time).toBeUndefined();
  });

  it('minor tunes are in the minor five-finger position of the key’s parallel minor, with its key signature', () => {
    const ex = expand(get('sight.minor'), 'A', 'R', { variant: 7 });
    const tune = sightTune(SIGHT_LEVELS[2], seeded(7));
    expect(ex.steps.map((s) => s.expect[0].midi)).toEqual(tune.degrees.map((d) => [69, 71, 72, 74, 76][d]));
    expect(skillTitle('sight.minor.D.L')).toBe('Sight-reading in D minor: tunes with rhythm, left hand');
    expect(skillTitle('sight.minor.Db.R')).toBe('Sight-reading in C♯ minor: tunes with rhythm, right hand');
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

describe('sight-reading past stage 2', () => {
  const C_RIGHT = [60, 62, 64, 65, 67], C_LEFT = [48, 50, 52, 53, 55];

  it('adds a level a stage, as the RCM’s sight-reading tests grow, each for both hands and in its stage’s test', () => {
    const drills = ['sight.divided', 'sight.wider', 'sight.together', 'sight.eight', 'sight.mtogether'].map(get);
    expect(drills.map((d) => d.stage)).toEqual([3, 4, 5, 6, 8]);
    expect(drills.map((d) => (d.recipe.kind === 'sightRead' ? d.recipe.level : 0))).toEqual([3, 4, 5, 6, 7]);
    for (const d of drills) {
      expect(d.hands).toEqual(['B']);
      expect(GATES.find((g) => g.stage === d.stage)!.set.some((p) => p.drills.includes(d.id)), d.id).toBe(true);
    }
    expect(describeSkill(get('sight.divided'), 'C', 'B').subtitle).toBe('Both hands · a new tune each time, passed between the hands');
    expect(describeSkill(get('sight.eight'), 'C', 'B').subtitle).toBe('Both hands · a new piece each time: eight bars, hands together, the tune in either hand');
    expect(skillTitle('sight.mtogether.A.B')).toBe('Sight-reading in A minor: eight bars and 6/8, both hands');
    expect(prerequisites({ drill: 'sight.divided', key: 'C', hand: 'B' })).toEqual([{ drill: 'sight.rhythm', key: 'C', hand: 'R' }, { drill: 'five.major', key: 'C', hand: 'R' }]);
    expect(prerequisites({ drill: 'sight.mtogether', key: 'A', hand: 'B' })).toEqual([{ drill: 'sight.eight', key: 'C', hand: 'B' }, { drill: 'sight.minor', key: 'A', hand: 'R' }]);
  });

  it('passes a tune between the hands a bar or two at a time, each hand in its own five-finger position', () => {
    for (let seed = 1; seed < 40; seed++) {
      const byBar = sightHands(4, seeded(seed));
      expect(['RRLL', 'LLRR', 'RLRL', 'LRLR']).toContain(byBar.join(''));
      const tune = sightTune(SIGHT_LEVELS[3], seeded(seed));
      expect(tune.hands).toHaveLength(tune.degrees.length);
      expect(new Set(tune.hands).size).toBe(2);
      const bars = noteBars(tune.durs, tune.meter);
      for (let i = 1; i < bars.length; i++) if (bars[i] === bars[i - 1]) expect(tune.hands![i]).toBe(tune.hands![i - 1]);  // a bar is one hand's
      const ex = expand(get('sight.divided'), 'C', 'B', { variant: seed });
      expect(ex.steps.every((s) => s.expect.length === 1)).toBe(true);
      ex.steps.forEach((s, i) => {
        const n = s.expect[0];
        expect(n.hand).toBe(tune.hands![i]);
        expect(n.midi).toBe((n.hand === 'R' ? C_RIGHT : C_LEFT)[tune.degrees[i]]);
        expect(n.finger).toBe(n.hand === 'R' ? tune.degrees[i] + 1 : 5 - tune.degrees[i]);
      });
    }
  });

  it('goes past the five-finger position up to the octave, with the scale’s fingering', () => {
    let wide = 0;
    for (let seed = 1; seed < 40; seed++) {
      const tune = sightTune(SIGHT_LEVELS[4], seeded(seed));
      expect(Math.max(...tune.degrees)).toBeLessThanOrEqual(7);
      if (Math.max(...tune.degrees) > 4) wide++;
      const ex = expand(get('sight.wider'), 'C', 'B', { variant: seed });
      ex.steps.forEach((s, i) => {
        const n = s.expect[0];
        expect(n.midi).toBe((n.hand === 'R' ? [60, 62, 64, 65, 67, 69, 71, 72] : [48, 50, 52, 53, 55, 57, 59, 60])[tune.degrees[i]]);
        expect(n.finger).toBe((n.hand === 'R' ? [1, 2, 3, 1, 2, 3, 4, 5] : [5, 4, 3, 2, 1, 3, 2, 1])[tune.degrees[i]]);
      });
    }
    expect(wide).toBeGreaterThan(20);                                          // most tunes use the wider range
  });

  it('puts the key note or the fifth under each bar, whichever chord the bar fits, starting and ending on the key note', () => {
    // A bar of re fa re (V7's notes) is over the fifth; a bar of mi sol mi over the key note.
    expect(sightBass([0, 2, 1, 3, 1, 2, 4, 2, 1, 0], [0, 0, 1, 1, 1, 2, 2, 2, 3, 3], 4)).toEqual([0, 4, 0, 0]);
    for (let seed = 1; seed < 40; seed++) {
      const tune = sightTune(SIGHT_LEVELS[5], seeded(seed));
      expect(tune.bass).toHaveLength(4);
      expect(tune.bass![0]).toBe(0);
      expect(tune.bass![3]).toBe(0);
      expect(tune.bass!.every((d) => d === 0 || d === 4)).toBe(true);
      const ex = expand(get('sight.together'), 'C', 'B', { variant: seed });
      const bars = noteBars(tune.durs, tune.meter);
      ex.steps.forEach((s, i) => {
        const left = s.expect.filter((n) => n.hand === 'L'), right = s.expect.filter((n) => n.hand === 'R');
        expect(right.map((n) => n.midi)).toEqual([C_RIGHT[tune.degrees[i]]]);
        const barStart = i === 0 || bars[i] !== bars[i - 1];
        expect(left).toHaveLength(barStart ? 1 : 0);
        if (barStart) expect(left[0]).toMatchObject({ midi: tune.bass![bars[i]] === 0 ? 48 : 55, finger: tune.bass![bars[i]] === 0 ? 5 : 1 });
        if (barStart) expect(left[0].beats ?? s.dur).toBe(tune.meter);           // held through the bar
      });
    }
  });

  it('runs eight bars at level 6, in minor in stage 8 with the minor key signature', () => {
    for (let seed = 1; seed < 20; seed++) {
      const tune = sightTune(SIGHT_LEVELS[6], seeded(seed));
      expect(tune.bass).toHaveLength(8);
      expect(tune.durs.reduce((a, b) => a + b, 0)).toBe(tune.meter * 8);
    }
    // In minor, the raised seventh (G♯ in A minor) comes from the fifth or the octave and steps up to the key note.
    for (let seed = 1; seed < 60; seed++) {
      const d = sightTune(SIGHT_LEVELS[6], seeded(seed), true).degrees;
      for (let i = 1; i < d.length; i++) {
        if (d[i] === 6) expect([4, 7]).toContain(d[i - 1]);
        if (d[i - 1] === 6) expect(d[i]).toBe(7);
      }
    }
    const ex = expand(get('sight.mtogether'), 'A', 'B', { variant: seedWhere(7, (t) => !t.right, true) });
    expect(ex.signature).toEqual(expand(get('minor.up'), 'A', 'R').signature);
    const left = ex.steps.flatMap((s) => s.expect.filter((n) => n.hand === 'L').map((n) => n.midi));
    expect(left.every((m) => [45, 47, 48, 50, 52].includes(m))).toBe(true);  // A minor's five-finger position, A2 to E3
    expect([left[0], left[left.length - 1]]).toEqual([45, 45]);
  });

  it('moves the left hand at level 6: holding under a busy bar, two halves under three notes, a note a beat under fewer', () => {
    const shapes = new Set<string>();
    for (let seed = 1; seed < 80; seed++) {
      const tune = sightTune(SIGHT_LEVELS[6], seeded(seed)), m = tune.meter, bars = noteBars(tune.durs, m);
      if (tune.right) continue;                                               // the tune in the left hand: see below
      const left = tune.left!;
      for (let b = 0; b < 8; b++) {
        const inBar = left.filter((n) => n.at >= b * m && n.at < (b + 1) * m);
        // Each bar is filled, from its first beat, starting on the bar's chord.
        expect(inBar[0]).toMatchObject({ at: b * m, degree: tune.bass![b] });
        expect(inBar.reduce((a, n) => a + n.beats, 0)).toBe(m);
        inBar.forEach((n, k) => { if (k) expect(n.at).toBe(inBar[k - 1].at + inBar[k - 1].beats); });
        expect(inBar.every((n) => (tune.bass![b] === 0 ? [0, 2, 4] : [1, 3, 4]).includes(n.degree))).toBe(true);
        const right = tune.durs.filter((_, i) => bars[i] === b);
        const busy = right.length >= 4 || right.some((d) => d < 1);
        const shape = inBar.map((n) => n.beats).join(' ');
        if (busy || b === 7) expect(shape).toBe(String(m));
        else if (right.length === 3) expect(shape).toBe(`2 ${m - 2}`);
        else expect(shape).toBe(Array(m).fill(1).join(' '));
        shapes.add(shape);
      }
      expect(left[left.length - 1]).toMatchObject({ degree: 0, beats: m });
    }
    expect(shapes.size).toBeGreaterThan(4);                                   // held, halves and a note a beat, in several meters
    // Level 5 still holds a note through each bar.
    for (let seed = 1; seed < 20; seed++) {
      const tune = sightTune(SIGHT_LEVELS[5], seeded(seed));
      expect(tune.left!.map((n) => [n.at, n.beats])).toEqual(tune.bass!.map((_, b) => [b * tune.meter, tune.meter]));
    }
    // The steps: one wherever either hand starts a note; the left hand's notes in its five-finger position, C3 to G3.
    const v = seedWhere(6, (t) => !t.right), ex = expand(get('sight.eight'), 'C', 'B', { variant: v }), tune = sightTune(SIGHT_LEVELS[6], seeded(v));
    expect(ex.steps.filter((s) => s.expect.some((n) => n.hand === 'R'))).toHaveLength(tune.degrees.length);
    expect(ex.steps.flatMap((s) => s.expect.filter((n) => n.hand === 'L'))).toHaveLength(tune.left!.length);
    expect(ex.steps.flatMap((s) => s.expect.filter((n) => n.hand === 'L').map((n) => n.midi)).every((x) => x >= 48 && x <= 55)).toBe(true);
    expect(ex.steps.reduce((a, s) => a + s.dur, 0)).toBe(tune.meter * 8);
  });

  it('gives the tune to the left hand one time in three from level 6, under chord notes held in the right hand', () => {
    let low = 0;
    for (let seed = 1; seed < 90; seed++) {
      const tune = sightTune(SIGHT_LEVELS[6], seeded(seed)), m = tune.meter;
      if (!tune.right) { expect(tune.hands).toBeUndefined(); continue; }
      low++;
      expect(tune.left).toBeUndefined();
      expect(tune.hands).toEqual(tune.degrees.map(() => 'L'));
      // Two notes of each bar's chord, held through the bar: mi and sol for I, re and fa for V7.
      expect(tune.right).toEqual(tune.bass!.flatMap((chord, b) => (chord === 0 ? [2, 4] : [1, 3]).map((degree) => ({ at: b * m, beats: m, degree }))));
    }
    expect(low).toBeGreaterThan(18);
    expect(low).toBeLessThan(45);
    for (const id of [1, 2, 3, 4, 5] as const) {
      expect(SIGHT_LEVELS[id].tuneIn).toBeUndefined();
      for (let seed = 1; seed < 20; seed++) expect(sightTune(SIGHT_LEVELS[id], seeded(seed)).right).toBeUndefined();
    }
    expect(SIGHT_LEVELS[7].tuneIn).toEqual(SIGHT_LEVELS[6].tuneIn);

    // The steps in C: the tune in the left hand from C3 to C4, with the scale's fingers; the right hand's chord
    // notes above it, E4 and G4 or D4 and F4, starting each bar; never a key in both hands at once.
    const v = seedWhere(6, (t) => !!t.right), tune = sightTune(SIGHT_LEVELS[6], seeded(v));
    const ex = expand(get('sight.eight'), 'C', 'B', { variant: v });
    const C_OCTAVE = [48, 50, 52, 53, 55, 57, 59, 60], LH_FINGERS = [5, 4, 3, 2, 1, 3, 2, 1];
    const tuneSteps = ex.steps.filter((s) => s.expect.some((n) => n.hand === 'L'));
    expect(tuneSteps).toHaveLength(tune.degrees.length);
    tuneSteps.forEach((s, i) => {
      const n = s.expect.filter((x) => x.hand === 'L');
      expect(n).toHaveLength(1);
      expect(n[0]).toMatchObject({ midi: C_OCTAVE[tune.degrees[i]], finger: LH_FINGERS[tune.degrees[i]] });
    });
    let at = 0;
    for (const s of ex.steps) {
      const right = s.expect.filter((n) => n.hand === 'R'), left = s.expect.filter((n) => n.hand === 'L');
      if (right.length) {
        expect(at % tune.meter).toBe(0);
        expect([[64, 67], [62, 65]]).toContainEqual(right.map((n) => n.midi));
        expect(right.map((n) => n.finger)).toEqual(right[0].midi === 64 ? [3, 5] : [2, 4]);
        expect(right.every((n) => (n.beats ?? s.dur) === tune.meter)).toBe(true);
      }
      expect(right.some((r) => left.some((l) => l.midi === r.midi))).toBe(false);
      at += s.dur;
    }
    expect(ex.steps.filter((s) => s.expect.some((n) => n.hand === 'R'))).toHaveLength(8);
    expect(at).toBe(tune.meter * 8);

    // In A minor: the tune in the bass staff, from A2 to A3, ending on A2; the chord notes C5 and E5, or B4 and D5
    // (V7's fifth and seventh).
    const mv = seedWhere(7, (t) => !!t.right, true), mex = expand(get('sight.mtogether'), 'A', 'B', { variant: mv });
    const low7 = mex.steps.flatMap((s) => s.expect.filter((n) => n.hand === 'L').map((n) => n.midi));
    expect(low7.every((m) => [45, 47, 48, 50, 52, 53, 56, 57].includes(m))).toBe(true);    // harmonic minor: F, G♯
    expect(low7[low7.length - 1]).toBe(45);
    const high7 = mex.steps.map((s) => s.expect.filter((n) => n.hand === 'R').map((n) => n.midi)).filter((r) => r.length);
    expect(high7.every((r) => [[72, 76], [71, 74]].some((c) => c.join() === r.join()))).toBe(true);
    // In every key the left hand's key note is from F2 to E3, so its tune, or its part under a tune in the right
    // hand, stays in the bass staff.
    const lowest = (key: string, test: (t: ReturnType<typeof sightTune>) => boolean): number => {
      const ex = expand(get('sight.eight'), key, 'B', { variant: seedWhere(6, test) });
      return Math.min(...ex.steps.flatMap((s) => s.expect.filter((n) => n.hand === 'L').map((n) => n.midi)));
    };
    for (const [key, low] of [['C', 48], ['G', 43], ['F', 41], ['D', 50], ['E', 52], ['B♭', 46]] as const) {
      expect(lowest(key, (t) => !!t.right), key).toBe(low);
      expect(lowest(key, (t) => !t.right), key).toBe(low);
    }
    // Only in sight-reading: a left-hand scale in G still starts on G3.
    expect(expand(get('five.major'), 'G', 'L').steps[0].expect[0].midi).toBe(55);
  });

  it('marks tunes from level 2: an echo of forte and piano, one half legato and the other staccato', () => {
    for (let seed = 1; seed < 5; seed++) expect(sightTune(SIGHT_LEVELS[1], seeded(seed)).marks).toBeUndefined();   // stage 1: notes only
    const firsts = new Set<string>(), pairs = new Set<string>();
    for (const id of [2, 3, 4, 5, 6, 7] as const) {
      for (let seed = 1; seed < 40; seed++) {
        const tune = sightTune(SIGHT_LEVELS[id], seeded(seed)), marks = tune.marks!, bars = noteBars(tune.durs, tune.meter);
        const half = SIGHT_LEVELS[id].bars / 2, firstOfSecond = bars.findIndex((b) => b >= half);
        // The notes are the same with marks as without: they are chosen last.
        const plain = sightTune({ ...SIGHT_LEVELS[id], marks: undefined }, seeded(seed));
        expect([tune.durs, tune.degrees, tune.left, tune.right]).toEqual([plain.durs, plain.degrees, plain.left, plain.right]);
        // Two dynamics, one at the start of each half: forte and piano, or (from level 4) two steps apart or more.
        expect(marks.dynamics.map((d) => d.note)).toEqual([0, firstOfSecond]);
        const [a, b] = marks.dynamics.map((d) => DYNAMIC_ORDER.indexOf(d.mark));
        if (id < 4) expect([a, b].sort()).toEqual([0, 3]);
        else expect(Math.abs(a - b)).toBeGreaterThanOrEqual(2);
        if (id >= 4) pairs.add(marks.dynamics.map((d) => d.mark).join(''));
        // One half under slurs, the other with staccato notes.
        const inHalf = (i: number): number => (bars[i] < half ? 0 : 1);
        const slurred = new Set(marks.slurs.map((x) => inHalf(x.from))), short = new Set(marks.staccato.map(inHalf));
        expect(slurred.size).toBeLessThanOrEqual(1);
        expect(short.size).toBeLessThanOrEqual(1);
        if (slurred.size && short.size) expect([...slurred][0]).not.toBe([...short][0]);
        for (const x of marks.slurs) {
          expect(x.to).toBeGreaterThan(x.from);
          expect(inHalf(x.to)).toBe(inHalf(x.from));                              // within a half
          for (let i = x.from; i < x.to; i++) expect(tune.rests?.[i] ?? 0).toBe(0);  // broken at rests
          for (let i = x.from; i < x.to; i++) expect(tune.hands?.[i + 1]).toBe(tune.hands?.[i]);   // and where the tune changes hands
          expect(new Set(tune.degrees.slice(x.from, x.to + 1)).size).toBeGreaterThan(1);          // never over one repeated note
        }
        for (const i of marks.staccato) {
          expect(tune.durs[i] - (tune.rests?.[i] ?? 0)).toBeLessThanOrEqual(1);    // quarters and eighths only
          expect(i).toBeLessThan(tune.durs.length - 1);
        }
        if (id < 4) firsts.add(`${marks.dynamics[0].mark}${slurred.has(0) ? 'legato' : 'staccato'}`);
        else {
          // A crescendo or diminuendo over the first half's last bar, into the second dynamic.
          for (const h of marks.hairpins) {
            expect([bars[h.from], bars[h.to]]).toEqual([half - 1, half - 1]);
            expect(h.to).toBe(firstOfSecond - 1);
            expect(h.kind).toBe(b > a ? 'cresc' : 'dim');
          }
          // Accents: the first note of a bar in the legato half, not the half's first or last note.
          expect(marks.accents.length).toBeLessThanOrEqual(half >= 4 ? 2 : 1);
          for (const i of marks.accents) {
            expect(bars[i]).not.toBe(bars[i - 1]);
            expect(slurred.has(inHalf(i)) || !short.has(inHalf(i))).toBe(true);
            expect(i).not.toBe(0);
            expect(i).not.toBe(firstOfSecond);
            expect(i).toBeLessThan(tune.durs.length - 1);
            expect(marks.staccato).not.toContain(i);
            if (marks.hairpins.length) expect(bars[i]).not.toBe(half - 1);
          }
        }
      }
    }
    expect(firsts.size).toBe(4);                                                    // either dynamic and either touch first
    // From level 4, every pair two steps apart or more: p mf, p f, mp f, and back.
    expect([...pairs].sort()).toEqual(['fmp', 'fp', 'mfp', 'mpf', 'pf', 'pmf']);
    // Four bars: | C rest-after-D E | F G A B | C D E- | F |. The first half's slurs break at the rest; the second
    // half's staccato is on its quarter notes, not the half note or the last note.
    const durs = [1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 4], rests = [0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], bars = noteBars(durs, 4);
    const degrees = [0, 1, 2, 3, 4, 3, 2, 1, 2, 1, 0], notes = { durs, rests, bars, degrees };
    const draws = (...r: number[]) => () => r.shift() ?? 0;
    expect(sightMarks(notes, 4, draws(0, 0))).toEqual({
      dynamics: [{ note: 0, mark: 'f' }, { note: 7, mark: 'p' }], slurs: [{ from: 0, to: 1 }, { from: 2, to: 6 }], staccato: [7, 8], hairpins: [], accents: [],
    });
    expect(sightMarks(notes, 4, draws(0.9, 0.9))).toEqual({
      dynamics: [{ note: 0, mark: 'p' }, { note: 7, mark: 'f' }], slurs: [{ from: 7, to: 10 }], staccato: [0, 1, 2, 3, 4, 5, 6], hairpins: [], accents: [],
    });
    // Over a repeated note alone a slur would look like a tie: none there.
    expect(sightMarks({ ...notes, degrees: [0, 0, 2, 3, 4, 3, 2, 1, 2, 1, 0] }, 4, draws(0, 0)).slurs).toEqual([{ from: 2, to: 6 }]);
    // More marks: p then f (first of p mp mf f, then the first of mf f), legato first, a crescendo over bar 2 into the
    // forte, and an accent in the legato half that is not in the crescendo's bar: only F (note 3) starts a bar there.
    expect(sightMarks(notes, 4, draws(0, 0, 0, 0, 0), 'more')).toEqual({
      dynamics: [{ note: 0, mark: 'p' }, { note: 7, mark: 'mf' }], slurs: [{ from: 0, to: 1 }, { from: 2, to: 6 }], staccato: [7, 8],
      hairpins: [{ from: 3, to: 6, kind: 'cresc' }], accents: [],
    });
    expect(sightMarks(notes, 4, draws(0.9, 0.9, 0, 0.9, 0), 'more')).toEqual({
      dynamics: [{ note: 0, mark: 'f' }, { note: 7, mark: 'mp' }], slurs: [{ from: 0, to: 1 }, { from: 2, to: 6 }], staccato: [7, 8],
      hairpins: [], accents: [3],
    });

    // On the steps: dynamics from the first step, slurs and staccato in the tune's hand.
    for (let v = 1; v < 12; v++) {
      const ex = expand(get('sight.eight'), 'C', 'B', { variant: v }), tune = sightTune(SIGHT_LEVELS[6], seeded(v)), e = ex.expression!;
      const tuneHand = tune.right ? 'L' : 'R';
      expect(e.dynamics[0]).toEqual({ step: 0, mark: tune.marks!.dynamics[0].mark });
      for (const x of [...e.slurs, ...e.staccato]) expect(x.hand).toBe(tuneHand);
      for (const x of e.staccato) expect(ex.steps[x.step].expect.some((n) => n.hand === tuneHand)).toBe(true);
      for (const x of e.slurs) {
        expect(ex.steps[x.from].expect.some((n) => n.hand === tuneHand)).toBe(true);
        expect(ex.steps[x.to].expect.some((n) => n.hand === tuneHand)).toBe(true);
      }
      expect(e.staccato).toHaveLength(tune.marks!.staccato.length);
    }
    expect(expand(get('sight.five'), 'C', 'R', { variant: 1 }).expression).toBeUndefined();
    // A tune passed between the hands: each mark in the hand that plays that note.
    for (let v = 1; v < 12; v++) {
      const ex = expand(get('sight.divided'), 'C', 'B', { variant: v }), e = ex.expression!;
      for (const x of e.staccato) expect(ex.steps[x.step].expect[0].hand).toBe(x.hand);
      for (const x of e.slurs) for (let i = x.from; i <= x.to; i++) expect(ex.steps[i].expect[0].hand).toBe(x.hand);
    }
  });

  it('ties a note over a bar line, never into the last bar or onto a note with a rest after it', () => {
    const first = (): number => 0;                                                // always tie, at the first place it can
    expect(tieOver([1, 1, 1, 1, 2, 2, 4, 4], 4, first)).toEqual([1, 1, 1, 3, 2, 4, 4]);
    expect(tieOver([1, 1, 1, 1, 1, -1, 2, 4, 4], 4, first)).toEqual([1, 1, 1, 1, 1, -1, 6, 4]);
    expect(tieOver([1, 1, 1, 1, 2, 2, 4, 4], 4, () => 0.9)).toEqual([1, 1, 1, 1, 2, 2, 4, 4]);   // not every tune
    let tied = 0;
    for (let seed = 1; seed < 60; seed++) {
      const tune = sightTune(SIGHT_LEVELS[6], seeded(seed));
      // A note crosses a bar line when it is written past the end of the bar it starts in.
      let at = 0, crossing = 0;
      tune.durs.forEach((d, i) => {
        const len = d - (tune.rests?.[i] ?? 0), endBar = Math.floor((at + len - 1e-9) / tune.meter);
        if (endBar !== Math.floor(at / tune.meter)) { crossing++; expect(endBar).toBeLessThan(7); }   // never into the last bar
        at += d;
      });
      if (crossing) tied++;
      expect(crossing).toBeLessThanOrEqual(1);
    }
    expect(tied).toBeGreaterThan(15);
    expect(SIGHT_LEVELS[5].ties).toBeFalsy();
  });

  it('adds 6/8 at level 7 (stage 8), counted in two, the left hand in dotted quarters', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed < 60; seed++) {
      const tune = sightTune(SIGHT_LEVELS[7], seeded(seed), true);
      seen.add(`${tune.time.top}/${tune.time.bottom}`);
      if (tune.time.bottom !== 8) continue;
      expect(tune.meter).toBe(3);
      expect(sum(tune.durs)).toBe(24);
      const part = (tune.left ?? tune.right)!;                                  // under the tune, or over it
      expect(part.every((n) => n.beats === 1.5 || n.beats === 3)).toBe(true);
      expect(part.every((n) => n.at % 1.5 === 0)).toBe(true);
    }
    expect([...seen].sort()).toEqual(['2/4', '3/4', '4/4', '6/8']);
    let six = 0;
    for (let v = 1; v < 30; v++) {
      const ex = expand(get('sight.mtogether'), 'A', 'B', { variant: v });
      if (ex.time?.bottom === 8) { six++; expect(ex.time).toEqual({ top: 6, bottom: 8 }); }
    }
    expect(six).toBeGreaterThan(5);
  });
});
