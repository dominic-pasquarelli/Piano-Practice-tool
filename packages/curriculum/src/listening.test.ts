import { describe, expect, it } from 'vitest';
import { MAJOR_KEYS } from '@ppt/theory';
import {
  DRILLS, EAR_BPM, ROUND_SIZE, type QualityQuestion, type TuneQuestion, describeSkill, drillById, earAccuracy, earMarks, earRound, earSound,
  expand, handFree, isListening, notesToAnswer, parseSkill, prerequisites, skillTitle, soundBeats, tuneDegrees,
} from './index';

/** A small seeded generator, so rounds can be compared. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
}
const get = (id: string) => drillById(id)!;

describe('listening drills in the catalogue', () => {
  it('are marked as listening, and only the ones answered by name leave the hand out', () => {
    expect(DRILLS.filter(isListening).map((d) => d.id)).toEqual(['hear.five', 'echo.3', 'echo.4', 'hear.triad', 'echo.5']);
    expect(handFree(get('hear.five'))).toBe(true);
    expect(handFree(get('echo.3'))).toBe(false);
    expect(skillTitle('hear.five.G.R')).toBe('Major or minor? Five-finger patterns on G');
    expect(skillTitle('echo.3.D.L')).toBe('Play it back in D major, left hand');
    expect(describeSkill(get('hear.triad'), 'F', 'R').subtitle).toBe('By ear · say major or minor');
    expect(parseSkill('echo.4.C.B')).toBeNull();                               // played back with one hand
  });

  it('run on their own line: playing drills do not wait for listening drills by default', () => {
    expect(prerequisites({ drill: 'scale.up', key: 'C', hand: 'R' })).toEqual([{ drill: 'five.minor', key: 'C', hand: 'R' }]);
    expect(prerequisites({ drill: 'hear.five', key: 'C', hand: 'R' })).toEqual([{ drill: 'five.minor', key: 'C', hand: 'R' }]);
    expect(prerequisites({ drill: 'hear.five', key: 'G', hand: 'R' })).toEqual([{ drill: 'hear.five', key: 'C', hand: 'R' }]);
  });

  it('expand to the key’s five-finger position, for the computer keyboard and the range', () => {
    expect(expand(get('echo.3'), 'G', 'L').steps.map((s) => s.expect[0].midi)).toEqual([55, 57, 59, 60, 62]);
  });
});

describe('major or minor', () => {
  it('asks as many majors as minors, in a mixed order, and the same seed gives the same round', () => {
    const round = earRound(get('hear.five'), 'D', 'R', rng(1)) as QualityQuestion[];
    expect(round).toHaveLength(ROUND_SIZE.quality);
    expect(round.filter((q) => q.answer === 'major')).toHaveLength(ROUND_SIZE.quality / 2);
    expect(earRound(get('hear.five'), 'D', 'R', rng(1))).toEqual(round);
    const orders = new Set([1, 2, 3, 4, 5].map((s) => (earRound(get('hear.five'), 'D', 'R', rng(s)) as QualityQuestion[]).map((q) => q.answer[1]).join('')));
    expect(orders.size).toBeGreaterThan(1);
  });

  it('plays the pattern up from the tonic, then its triad; the minor one has the lower third', () => {
    const round = earRound(get('hear.five'), 'C', 'R', rng(2)) as QualityQuestion[];
    const major = round.find((q) => q.answer === 'major')!, minor = round.find((q) => q.answer === 'minor')!;
    expect(major.notes.map((n) => n.midi)).toEqual([60, 62, 64, 65, 67, 60, 64, 67]);
    expect(minor.notes.map((n) => n.midi)).toEqual([60, 62, 63, 65, 67, 60, 63, 67]);
    expect(major.notes.slice(5).every((n) => n.beat === 5)).toBe(true);
    expect(minor.name).toBe('C minor five-finger pattern');
    expect((earRound(get('hear.five'), 'Db', 'R', rng(2)) as QualityQuestion[]).find((q) => q.answer === 'minor')!.name).toBe('C♯ minor five-finger pattern');
  });

  it('names triads of the key, never the same chord twice running', () => {
    for (const key of MAJOR_KEYS) {
      const round = earRound(get('hear.triad'), key, 'R', rng(key.length + 7)) as QualityQuestion[];
      round.forEach((q, i) => {
        const numeral = q.name.match(/\((\w+)\)$/)![1];
        expect(q.answer === 'major' ? ['I', 'IV', 'V'] : ['ii', 'iii', 'vi']).toContain(numeral);
        if (i) expect(numeral).not.toBe(round[i - 1].name.match(/\((\w+)\)$/)![1]);
        const [root, third] = q.notes.map((n) => n.midi);
        expect(third - root).toBe(q.answer === 'major' ? 4 : 3);
        for (const n of q.notes) { expect(n.midi).toBeGreaterThanOrEqual(52); expect(n.midi).toBeLessThanOrEqual(75); }
      });
    }
  });

  it('scores one mark a question; no answer is wrong', () => {
    const round = earRound(get('hear.five'), 'C', 'R', rng(4));
    const right = round.map((q) => (q as QualityQuestion).answer);
    expect(earAccuracy(round, right)).toBe(1);
    expect(earAccuracy(round, right.map((a, i) => (i === 0 ? (a === 'major' ? 'minor' : 'major') : a)))).toBeCloseTo(5 / 6);
    expect(earAccuracy(round, [])).toBe(0);
    expect(notesToAnswer(round[0])).toBe(0);
  });
});

describe('play it back', () => {
  it('builds tunes from the tonic, by steps and thirds, ending on a note of the key chord', () => {
    for (let s = 0; s < 200; s++) {
      const n = 3 + (s % 3), d = tuneDegrees(n, rng(s));
      expect(d).toHaveLength(n);
      expect(d[0]).toBe(0);
      expect([0, 2, 4]).toContain(d[n - 1]);
      d.forEach((x, i) => {
        expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(4);
        if (i) { expect(x).not.toBe(d[i - 1]); expect(Math.abs(x - d[i - 1])).toBeLessThanOrEqual(2); }
      });
    }
  });

  it('plays the key chord, then the tune twice; heard again, just the tune', () => {
    const round = earRound(get('echo.4'), 'G', 'R', rng(5)) as TuneQuestion[];
    expect(round).toHaveLength(ROUND_SIZE.tune);
    expect(new Set(round.map((q) => q.names.join())).size).toBe(ROUND_SIZE.tune);
    const q = round[0];
    expect(q.cue.map((n) => n.midi)).toEqual([67, 71, 74]);
    expect(q.tune[0].midi).toBe(67);
    expect(q.names[0]).toBe('G');
    const all = earSound(q);
    expect(all).toHaveLength(3 + 8);
    expect(all[3].beat).toBe(3);                                                // chord 2 beats, a beat's rest
    expect(soundBeats(all)).toBe(3 + 5 + 1 + 5);                               // 3 short notes and a long last one
    expect(earSound(q, true)).toEqual(q.tune);
    expect(EAR_BPM).toBeGreaterThan(0);
    expect(earRound(get('echo.3'), 'G', 'L', rng(5))[0]).toMatchObject({ cue: [{ midi: 55 }, { midi: 59 }, { midi: 62 }] });
  });

  it('marks the notes played back in order, in any octave', () => {
    const q = earRound(get('echo.3'), 'C', 'R', rng(6))[0] as TuneQuestion;
    const tune = q.tune.map((n) => n.midi);
    expect(notesToAnswer(q)).toBe(3);
    expect(earMarks(q, tune)).toEqual({ right: 3, total: 3 });
    expect(earMarks(q, tune.map((m) => m - 12))).toEqual({ right: 3, total: 3 });
    expect(earMarks(q, [tune[0], tune[1] + 1, tune[2]])).toEqual({ right: 2, total: 3 });
    expect(earMarks(q, null)).toEqual({ right: 0, total: 3 });
  });
});
