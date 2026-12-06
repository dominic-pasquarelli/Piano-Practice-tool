import { describe, expect, it } from 'vitest';
import {
  DRILLS, SIGHT_LEVELS, SIGHT_MAX_NOTES, SKILL_ORDER, drillById, expand, isSightReading, keysOf, lineOf, prerequisites, seeded, sightDegrees, sightRhythm, sightTune, skillTitle,
  GATES, describeSkill, foldRests, noteBars, sightBass, sightHands, tieOver,
} from './index';

const get = (id: string) => drillById(id)!;
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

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
    expect(skillTitle('sight.five.G.L')).toBe('Sight-reading in G major, left hand');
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
    expect(describeSkill(get('sight.eight'), 'C', 'B').subtitle).toBe('Both hands · a new piece each time: eight bars, hands together');
    expect(skillTitle('sight.mtogether.A.B')).toBe('Sight-reading in A minor, both hands');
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
    const ex = expand(get('sight.mtogether'), 'A', 'B', { variant: 2 });
    expect(ex.signature).toEqual(expand(get('minor.up'), 'A', 'R').signature);
    const left = ex.steps.flatMap((s) => s.expect.filter((n) => n.hand === 'L').map((n) => n.midi));
    expect(left.every((m) => [57, 59, 60, 62, 64].includes(m))).toBe(true);  // A minor's five-finger position, A3 to E4
    expect([left[0], left[left.length - 1]]).toEqual([57, 57]);
  });

  it('moves the left hand at level 6: holding under a busy bar, two halves under three notes, a note a beat under fewer', () => {
    const shapes = new Set<string>();
    for (let seed = 1; seed < 80; seed++) {
      const tune = sightTune(SIGHT_LEVELS[6], seeded(seed)), m = tune.meter, bars = noteBars(tune.durs, m);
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
    const ex = expand(get('sight.eight'), 'C', 'B', { variant: 3 }), tune = sightTune(SIGHT_LEVELS[6], seeded(3));
    expect(ex.steps.filter((s) => s.expect.some((n) => n.hand === 'R'))).toHaveLength(tune.degrees.length);
    expect(ex.steps.flatMap((s) => s.expect.filter((n) => n.hand === 'L'))).toHaveLength(tune.left!.length);
    expect(ex.steps.flatMap((s) => s.expect.filter((n) => n.hand === 'L').map((n) => n.midi)).every((x) => x >= 48 && x <= 55)).toBe(true);
    expect(ex.steps.reduce((a, s) => a + s.dur, 0)).toBe(tune.meter * 8);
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
      expect(tune.left!.every((n) => n.beats === 1.5 || n.beats === 3)).toBe(true);
      expect(tune.left!.every((n) => n.at % 1.5 === 0)).toBe(true);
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
