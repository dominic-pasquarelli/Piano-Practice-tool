import { describe, expect, it } from 'vitest';
import { MAJOR_KEYS } from '@ppt/theory';
import {
  type ChordsQuestion, DRILLS, KEY_ORDER, countBars, RHYTHM_TOLERANCE, type RhythmQuestion, SKILL_ORDER, earClicks, keyFor, keysOf, tapBeats, EAR_BPM, GATES, ROUND_SIZE, type QualityQuestion, type TuneQuestion, chordNumerals, chordsToName, describeSkill, drillById,
  earAccuracy, earMarks, earRound, earSound, expand, handFree, isListening, keyboardStyle, notesToAnswer, parseSkill, prerequisites, skillTitle,
  soundBeats, tuneDegrees, minorTonic, type IntervalQuestion, intervalQuestion, intervalRound, playedInterval,
  type ChordQualityQuestion, chordQualityQuestion, chordQualityRound, evenly, HEARD_DYNAMICS, touchQuestion, touchRound,
  type HeardDynamics, type TouchPlaying, heardSpeed,
} from './index';
import { noteName, parseNote } from '@ppt/theory';

/** A small seeded generator, so rounds can be compared. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
}
const get = (id: string) => drillById(id)!;

describe('listening drills in the catalogue', () => {
  it('are marked as listening, and only the ones answered by name leave the hand out', () => {
    expect(DRILLS.filter(isListening).map((d) => d.id)).toEqual([
      'hear.five', 'echo.3', 'hear.int1', 'clap.1', 'echo.4', 'clap.2', 'hear.int2', 'hear.touch1', 'hear.triad', 'hear.int3', 'echo.5', 'hear.int4', 'hear.touch2', 'hear.cadence',
      'hear.int5', 'hear.dom7', 'hear.int6', 'hear.chords4', 'hear.touch3', 'hear.int7', 'hear.int8', 'hear.sevenths', 'hear.chords7', 'hear.mcadence', 'hear.mchords4',
    ]);
    expect(handFree(get('hear.five'))).toBe(true);
    expect(handFree(get('echo.3'))).toBe(false);
    expect(skillTitle('hear.five.G.R')).toBe('Major or minor? Five-finger patterns on G');
    expect(skillTitle('echo.3.D.L')).toBe('Play it back in D major, 3 notes, left hand');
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

describe('naming chords: I, IV and V', () => {
  it('are hand-free listening drills in stages 5 and 6, each in its stage test', () => {
    expect(handFree(get('hear.cadence'))).toBe(true);
    expect(skillTitle('hear.cadence.G.R')).toBe('I – IV – I or I – V – I? In G major');
    expect(describeSkill(get('hear.chords4'), 'F', 'R').subtitle).toBe('By ear · name them from I, IV and V, heard twice');
    expect(prerequisites({ drill: 'hear.cadence', key: 'C', hand: 'R' })).toEqual([{ drill: 'prog.1451', key: 'C', hand: 'R' }, { drill: 'hear.triad', key: 'C', hand: 'R' }]);
    for (const [stage, drill] of [[5, 'hear.cadence'], [6, 'hear.chords4']] as const) {
      const gate = GATES.find((g) => g.stage === stage)!;
      expect(gate.set.some((s) => s.drills.includes(drill))).toBe(true);
      expect(gate.sections.find((s) => s.see === 'listening')?.items).toBe(2);
    }
  });

  it('three chords are I – IV – I or I – V – I, as many of each in a round', () => {
    const round = earRound(get('hear.cadence'), 'D', 'R', rng(3)) as ChordsQuestion[];
    expect(round).toHaveLength(ROUND_SIZE.cadence);
    expect(round.every((q) => q.kind === 'chords' && q.numerals[0] === 'I' && q.numerals[2] === 'I')).toBe(true);
    expect(round.filter((q) => q.numerals[1] === 'IV')).toHaveLength(ROUND_SIZE.cadence / 2);
    expect(round[0].choices).toEqual(['IV', 'V']);
    expect(chordsToName(round[0])).toBe(1);
    expect(round[0].asked).toEqual([1]);
    expect(earMarks(round[0], [round[0].numerals[1]])).toEqual({ right: 1, total: 1 });
    const iv = round.find((q) => q.numerals[1] === 'IV')!;
    expect(iv.names).toEqual(['D', 'G', 'D']);
  });

  it('longer progressions start on I, never repeat a chord straight away, and end on I or V', () => {
    for (let seed = 1; seed < 40; seed++) {
      const ns = chordNumerals(4, rng(seed));
      expect(ns).toHaveLength(4);
      expect(ns[0]).toBe('I');
      expect(['I', 'V']).toContain(ns[3]);
      ns.forEach((n, i) => { expect(['I', 'IV', 'V']).toContain(n); if (i) expect(n).not.toBe(ns[i - 1]); });
    }
    const round = earRound(get('hear.chords4'), 'C', 'R', rng(8)) as ChordsQuestion[];
    expect(round).toHaveLength(ROUND_SIZE.progression);
    expect(new Set(round.map((q) => q.numerals.join())).size).toBe(ROUND_SIZE.progression);
    expect(round[0].choices).toEqual(['I', 'IV', 'V']);
  });

  it('keyboard style: the bass rises from the tonic to IV and V, under three upper notes that move little', () => {
    expect(keyboardStyle('C', ['I', 'IV', 'I', 'V'])).toEqual([[48, 60, 64, 67], [53, 60, 65, 69], [48, 60, 64, 67], [55, 59, 62, 67]]);
    for (const key of MAJOR_KEYS) {
      const [i, iv, , v] = keyboardStyle(key, ['I', 'IV', 'I', 'V']);
      expect(iv[0] - i[0]).toBe(5);
      expect(v[0] - i[0]).toBe(7);
      for (const c of [i, iv, v]) {
        expect(Math.min(...c.slice(1))).toBeGreaterThan(c[0]);                   // the bass stays under the hands
        expect(Math.min(...c)).toBeGreaterThanOrEqual(36);                        // inside the drills' 49 keys
        expect(Math.max(...c)).toBeLessThanOrEqual(84);
        expect(c.slice(1).every((m, k) => k === 0 || m > c[k])).toBe(true);
      }
    }
  });

  it('plays the progression twice, then once when heard again, and marks each chord named in its place', () => {
    const q = (earRound(get('hear.chords4'), 'G', 'R', rng(2)) as ChordsQuestion[])[0];
    const once = q.chords;
    expect(soundBeats(once)).toBe(8);                                             // 4 chords of 2 beats
    const twice = earSound(q);
    expect(twice).toHaveLength(once.length * 2);
    expect(soundBeats(twice)).toBe(8 + 1 + 8);
    expect(earSound(q, true)).toEqual(once);
    expect(notesToAnswer(q)).toBe(0);
    expect(q.asked).toEqual([1, 2, 3]);
    const right = q.numerals.slice(1);
    expect(earMarks(q, right)).toEqual({ right: 3, total: 3 });
    expect(earMarks(q, [right[0], 'X', right[2]])).toEqual({ right: 2, total: 3 });
    expect(earMarks(q, null)).toEqual({ right: 0, total: 3 });
    expect(earAccuracy([q, q], [right, null])).toBe(0.5);
  });
});

describe('naming chords in minor keys: i, iv and V', () => {
  it('are hand-free listening drills in stage 8, after the minor progressions and the major chords by ear', () => {
    expect(get('hear.mcadence').stage).toBe(8);
    expect(handFree(get('hear.mchords4'))).toBe(true);
    expect(skillTitle('hear.mcadence.Db.R')).toBe('i – iv – i or i – V – i? In C♯ minor');
    expect(describeSkill(get('hear.mchords4'), 'F', 'R').subtitle).toBe('By ear · name them from i, iv and V, heard twice');
    // Minor drills start in A minor; the major drill they require starts in C.
    expect(prerequisites({ drill: 'hear.mcadence', key: 'A', hand: 'R' })).toEqual([{ drill: 'mprog.1451', key: 'A', hand: 'R' }, { drill: 'hear.chords4', key: 'C', hand: 'R' }]);
    expect(prerequisites({ drill: 'hear.mchords4', key: 'A', hand: 'R' })).toEqual([{ drill: 'hear.mcadence', key: 'A', hand: 'R' }, { drill: 'mbass.1451', key: 'A', hand: 'B' }]);
    // Each runs in its own key: the drill opens in the five-finger position of the minor key.
    expect(expand(get('hear.mcadence'), 'A', 'R').steps.map((s) => s.expect[0].midi)).toEqual([69, 71, 72, 74, 76]);
  });

  it('three chords are i – iv – i or i – V – i in the parallel minor, as many of each in a round', () => {
    const round = earRound(get('hear.mcadence'), 'C', 'R', rng(5)) as ChordsQuestion[];
    expect(round).toHaveLength(ROUND_SIZE.cadence);
    expect(round.every((q) => q.mode === 'minor' && q.numerals[0] === 'i' && q.numerals[2] === 'i')).toBe(true);
    expect(round.filter((q) => q.numerals[1] === 'iv')).toHaveLength(ROUND_SIZE.cadence / 2);
    expect(round[0].choices).toEqual(['iv', 'V']);
    expect(round.find((q) => q.numerals[1] === 'iv')!.names).toEqual(['Cm', 'Fm', 'Cm']);
    expect(round.find((q) => q.numerals[1] === 'V')!.names).toEqual(['Cm', 'G', 'Cm']);
    expect(earMarks(round[0], [round[0].numerals[1]])).toEqual({ right: 1, total: 1 });
    // D♭ is read as C♯ minor, whose dominant has B♯.
    expect((earRound(get('hear.mcadence'), 'Db', 'R', rng(5)) as ChordsQuestion[])[0].names[0]).toBe('C♯m');
  });

  it('four chords start on i, never repeat a chord straight away, and end on i or V', () => {
    for (let seed = 1; seed < 40; seed++) {
      const ns = chordNumerals(4, rng(seed), undefined, 'minor');
      expect(ns[0]).toBe('i');
      expect(['i', 'V']).toContain(ns[3]);
      ns.forEach((n, i) => { expect(['i', 'iv', 'V']).toContain(n); if (i) expect(n).not.toBe(ns[i - 1]); });
    }
    const round = earRound(get('hear.mchords4'), 'E', 'R', rng(8)) as ChordsQuestion[];
    expect(new Set(round.map((q) => q.numerals.join())).size).toBe(ROUND_SIZE.progression);
    expect(round[0].choices).toEqual(['i', 'iv', 'V']);
    expect(round[0].asked).toEqual([1, 2, 3]);
  });

  it('keyboard style in minor: i and iv are minor, V is major with the raised seventh, the bass rising as in major', () => {
    expect(keyboardStyle('A', ['i', 'iv', 'i', 'V'], 'minor')).toEqual([[45, 69, 72, 76], [50, 69, 74, 77], [45, 69, 72, 76], [52, 68, 71, 76]]);
    for (const key of MAJOR_KEYS) {
      const [i, iv, , v] = keyboardStyle(minorTonic(key), ['i', 'iv', 'i', 'V'], 'minor');
      const pc = (m: number): number => (m - i[0] + 120) % 12;                    // above the key note
      expect(iv[0] - i[0]).toBe(5);
      expect(v[0] - i[0]).toBe(7);
      expect(i.map(pc)).toContain(3);                                             // minor third
      expect(iv.map(pc)).toContain(8);                                            // iv's minor third
      expect(v.map(pc)).toContain(11);                                            // the leading note
      for (const c of [i, iv, v]) {
        expect(Math.min(...c.slice(1))).toBeGreaterThan(c[0]);
        expect(Math.min(...c)).toBeGreaterThanOrEqual(36);
        expect(Math.max(...c)).toBeLessThanOrEqual(84);
      }
    }
  });
});

describe('clapping back a rhythm', () => {
  it('is one skill in C: a rhythm is the same in every key', () => {
    const clap = get('clap.1');
    expect(handFree(clap)).toBe(true);
    expect(keysOf(clap)).toEqual(['C']);
    expect(keysOf(get('hear.five'))).toEqual(KEY_ORDER);
    expect(keyFor(clap, 'G')).toBe('C');
    expect(keyFor(get('hear.five'), 'G')).toBe('G');
    expect(parseSkill('clap.1.C.R')).toEqual({ drill: 'clap.1', key: 'C', hand: 'R' });
    expect(parseSkill('clap.1.G.R')).toBeNull();
    expect(SKILL_ORDER.filter((s) => s.drill === 'clap.1')).toEqual([{ drill: 'clap.1', key: 'C', hand: 'R' }]);
    expect(prerequisites({ drill: 'clap.2', key: 'C', hand: 'R' })).toEqual([{ drill: 'clap.1', key: 'C', hand: 'R' }, { drill: 'scale.up', key: 'C', hand: 'R' }]);
    expect(skillTitle('clap.1.C.R')).toBe('Clap back a rhythm');
  });

  it('a round is four different two-bar rhythms, each with notes of more than one length, counted in by a bar of clicks', () => {
    for (const [id, eighths] of [['clap.1', false], ['clap.2', true]] as const) {
      let anyEighths = false;
      for (let seed = 1; seed < 15; seed++) {
        const round = earRound(get(id), 'C', 'R', rng(seed)) as RhythmQuestion[];
        expect(round).toHaveLength(ROUND_SIZE.rhythm);
        expect(new Set(round.map((q) => `${q.meter}:${q.onsets.join()}`)).size).toBe(ROUND_SIZE.rhythm);
        for (const q of round) {
          expect(q.kind).toBe('rhythm');
          expect(q.onsets[0]).toBe(0);
          expect(q.onsets[q.onsets.length - 1]).toBeLessThan(2 * q.meter);
          expect(new Set(q.onsets.slice(1).map((o, i) => o - q.onsets[i])).size).toBeGreaterThan(1);
          if (q.onsets.some((o) => o % 1)) anyEighths = true;
          expect(q.notes.every((n) => n.midi === 60)).toBe(true);
          expect(earClicks(q)).toEqual(Array.from({ length: q.meter }, (_, i) => i));
          expect(earSound(q)[0].beat).toBe(q.meter);                           // after the count-in
          expect(notesToAnswer(q)).toBe(q.onsets.length);
        }
      }
      expect(anyEighths).toBe(eighths);
    }
  });

  it('marks the rhythm, not the tempo: taps are stretched to the rhythm, first note to last', () => {
    const q: RhythmQuestion = { kind: 'rhythm', meter: 4, onsets: [0, 1, 1.5, 2, 4], counted: '1 2 & 3 1', notes: [] };
    const atTempo = (bpm: number, xs: number[]) => xs.map((b) => 1000 + (b * 60_000) / bpm);
    expect(tapBeats(q, atTempo(60, q.onsets))).toEqual(q.onsets);
    expect(earMarks(q, atTempo(80, q.onsets))).toEqual({ right: 5, total: 5 });
    expect(earMarks(q, atTempo(50, q.onsets))).toEqual({ right: 5, total: 5 });
    expect(earMarks(q, atTempo(60, [0, 1, 2, 3, 4]))).toEqual({ right: 4, total: 5 });   // even taps miss the "&"
    const late = q.onsets.map((b, i) => (i === 2 ? b + RHYTHM_TOLERANCE * 0.8 : b));
    expect(earMarks(q, atTempo(60, late)).right).toBe(5);
    expect(earMarks(q, null)).toEqual({ right: 0, total: 5 });
    expect(earAccuracy([q], [atTempo(60, q.onsets)])).toBe(1);
    expect(countBars(q.onsets, 4)).toBe('1 2 & 3 | 1');
    expect(countBars([0, 2, 3, 3.5, 4.5, 6], 3)).toBe('1 3 | 1 & 2& | 1');
  });
});

describe('naming intervals', () => {
  it('adds intervals stage by stage as the RCM levels do, one skill each, named not played', () => {
    const ints = ['hear.int1', 'hear.int2', 'hear.int3', 'hear.int4', 'hear.int5', 'hear.int6', 'hear.int7', 'hear.int8'].map(get);
    expect(ints.map((d) => d.stage)).toEqual([1, 2, 3, 4, 5, 6, 8, 8]);
    expect(ints.map((d) => (d.recipe.kind === 'hearInterval' ? d.recipe.intervals : []))).toEqual([
      [3, 4], [3, 4, 7], [3, 4, 5, 7], [3, 4, 5, 7, 12], [3, 4, 5, 7, 8, 9, 12], [1, 2, 3, 4, 5, 7, 8, 9, 12],
      [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    ]);
    for (const d of ints) { expect(keysOf(d)).toEqual(['C']); expect(handFree(d)).toBe(true); }
    expect(skillTitle('hear.int1.C.R')).toBe('Minor or major 3rd?');
    expect(skillTitle('hear.int4.C.R')).toBe('Which interval? 3rds, 4th, 5th and octave');
    expect(describeSkill(get('hear.int2'), 'C', 'R').subtitle).toBe('By ear · name it, heard going up or down');
    expect(describeSkill(get('hear.int5'), 'C', 'R').subtitle).toBe('By ear · name it, heard one note after the other, then together');
    expect(skillTitle('hear.int8.C.R')).toBe('Which interval? 2nds, 3rds, 4th, tritone, 5th, 6ths, 7ths and octave');
    expect(prerequisites({ drill: 'hear.int1', key: 'C', hand: 'R' })).toEqual([{ drill: 'hear.five', key: 'C', hand: 'R' }]);
    expect(prerequisites({ drill: 'hear.int2', key: 'C', hand: 'R' })).toEqual([{ drill: 'hear.int1', key: 'C', hand: 'R' }, { drill: 'scale.up', key: 'C', hand: 'R' }]);
    // Each stage's test set has its last interval drill.
    const inTest = (id: string): boolean => GATES.find((g) => g.stage === get(id).stage)!.set.some((p) => p.drills.includes(id));
    for (const d of ints) expect(inTest(d.id), d.id).toBe(d.id !== 'hear.int7');
  });

  it('plays two notes going up or down, spelled by the interval, around middle C', () => {
    const up = intervalQuestion(4, 'up', parseNote('Eb'), false, [3, 4]);
    expect(up).toMatchObject({ kind: 'interval', semitones: 4, midis: [63, 67], names: ['E♭', 'G'] });
    expect(up.notes).toEqual([{ midi: 63, beat: 0, beats: 1 }, { midi: 67, beat: 1, beats: 2 }]);
    const down = intervalQuestion(9, 'down', parseNote('A'), false, [9]);
    expect(down).toMatchObject({ midis: [66, 57], names: ['F♯', 'A'] });
    const together = intervalQuestion(7, 'up', parseNote('F'), true, [7]);
    expect(together.notes.slice(2)).toEqual([{ midi: 53, beat: 4, beats: 2 }, { midi: 60, beat: 4, beats: 2 }]);
    expect(earSound(together)).toEqual(together.notes);
  });

  it('spreads a round evenly over its answers: each as often as the others, give or take one', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const picks = evenly(['a', 'b', 'c'], 8, rng(seed));
      const counts = ['a', 'b', 'c'].map((x) => picks.filter((p) => p === x).length);
      expect(picks).toHaveLength(8);
      expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(1);
    }
  });

  it('balances a round: sizes about equally, as many up as down, plain note names, from F3 to E4', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const qs = intervalRound([1, 2, 3, 4, 5, 7, 8, 9, 12], true, rng(seed));
      expect(qs).toHaveLength(ROUND_SIZE.interval);
      expect(qs.filter((q) => q.direction === 'up')).toHaveLength(ROUND_SIZE.interval / 2);
      expect(new Set(qs.map((q) => q.semitones)).size).toBe(8);                  // 8 of the 9, none twice
      for (const q of qs) {
        expect(Math.min(...q.midis)).toBeGreaterThanOrEqual(53);
        expect(Math.min(...q.midis)).toBeLessThanOrEqual(64);
        expect(Math.abs(q.midis[1] - q.midis[0])).toBe(q.semitones);
        for (const n of q.names) expect(n).toMatch(/^[A-G][♯♭]?$/);
        expect(q.names.some((n) => ['E♯', 'B♯', 'C♭', 'F♭'].includes(n))).toBe(false);
        expect(q.choices).toEqual([1, 2, 3, 4, 5, 7, 8, 9, 12]);
      }
      const thirds = intervalRound([3, 4], false, rng(seed));
      expect(thirds.filter((q) => q.semitones === 3)).toHaveLength(4);
      expect(thirds.every((q) => q.notes.length === 2)).toBe(true);
    }
  });

  it('marks the size named, one mark a question', () => {
    const q = earRound(get('hear.int1'), 'C', 'R', rng(3))[0] as IntervalQuestion;
    expect(earMarks(q, q.semitones)).toEqual({ right: 1, total: 1 });
    expect(earMarks(q, q.semitones === 3 ? 4 : 3)).toEqual({ right: 0, total: 1 });
    expect(earMarks(q, null)).toEqual({ right: 0, total: 1 });
  });

  it('can be played back from any key instead: the size and direction are marked, not the pitch', () => {
    const up = intervalQuestion(4, 'up', parseNote('Eb'), false, [3, 4]);     // E♭ up to G
    expect(notesToAnswer(up)).toBe(2);
    expect(playedInterval([60, 64])).toBe(4);
    expect(playedInterval([60])).toBeNull();
    expect(earMarks(up, [60, 64])).toEqual({ right: 1, total: 1 });            // C up to E: a major 3rd up
    expect(earMarks(up, [63, 67])).toEqual({ right: 1, total: 1 });            // the notes heard
    expect(earMarks(up, [64, 60])).toEqual({ right: 0, total: 1 });            // the right size, the wrong way
    expect(earMarks(up, [60, 63])).toEqual({ right: 0, total: 1 });            // a minor 3rd
    expect(earMarks(up, [60])).toEqual({ right: 0, total: 1 });
    const down = intervalQuestion(7, 'down', parseNote('F'), false, [3, 4, 7]); // C down to F
    expect(earMarks(down, [72, 65])).toEqual({ right: 1, total: 1 });
    expect(earMarks(down, [65, 72])).toEqual({ right: 0, total: 1 });
  });
});

describe('naming chords by their kind', () => {
  it('asks the RCM Level 5 chords in stage 5 and its test, and the stage 8 sevenths as practice', () => {
    const dom7 = get('hear.dom7'), sevenths = get('hear.sevenths');
    expect([dom7.stage, sevenths.stage]).toEqual([5, 8]);
    for (const d of [dom7, sevenths]) { expect(keysOf(d)).toEqual(['C']); expect(handFree(d)).toBe(true); }
    expect(skillTitle('hear.dom7.C.R')).toBe('Major, minor or dominant 7th?');
    expect(skillTitle('hear.sevenths.C.R')).toBe('Which seventh chord?');
    expect(describeSkill(dom7, 'C', 'R').subtitle).toBe('By ear · name it, heard once with its notes together');
    expect(prerequisites({ drill: 'hear.dom7', key: 'C', hand: 'R' })).toEqual([{ drill: 'hear.triad', key: 'C', hand: 'R' }, { drill: 'prog.145v7', key: 'C', hand: 'R' }]);
    const inTest = (id: string): boolean => GATES.some((g) => g.set.some((p) => p.drills.includes(id)));
    expect(inTest('hear.dom7')).toBe(true);
    expect(inTest('hear.sevenths')).toBe(false);
    // RCM Levels 7 and 8's five kinds, in the stage 8 test, once both kinds-on-one-root drills have been played.
    const five = get('hear.chords7');
    expect(five.stage).toBe(8);
    expect(skillTitle('hear.chords7.C.R')).toBe('Which kind of chord?');
    expect(inTest('hear.chords7')).toBe(true);
    expect(prerequisites({ drill: 'hear.chords7', key: 'C', hand: 'R' })).toEqual([{ drill: 'hear.dom7', key: 'C', hand: 'R' }, { drill: 'kinds.sevenths', key: 'C', hand: 'R' }]);
    for (let seed = 1; seed <= 20; seed++) {
      for (const q of earRound(five, 'C', 'R', rng(seed)) as ChordQualityQuestion[]) {
        for (const n of q.names) expect(n).toMatch(/^[A-G][♯♭]?$/);                // spelled plainly, augmented and diminished 7ths too
      }
    }
  });

  it('plays each kind on one root first, a half step lower in one note each time', () => {
    const triads = expand(get('kinds.triads'), 'C', 'R');
    expect(triads.title).toBe('C+ – C – Cm – C°');
    expect(triads.steps.map((s) => s.expect.map((n) => n.midi))).toEqual([[60, 64, 68], [60, 64, 67], [60, 63, 67], [60, 63, 66]]);
    expect(triads.steps.map((s) => s.expect.map((n) => n.finger))).toEqual([[1, 3, 5], [1, 3, 5], [1, 3, 5], [1, 3, 5]]);
    expect(triads.steps[0].expect.map((n) => noteName(n.spelling))).toEqual(['C', 'E', 'G♯']);
    const sevenths = expand(get('kinds.sevenths'), 'C', 'L');
    expect(sevenths.title).toBe('Cmaj7 – C7 – Cm7 – Cm7♭5 – C°7');
    expect(sevenths.steps.map((s) => s.expect.map((n) => n.midi))).toEqual([[48, 52, 55, 59], [48, 52, 55, 58], [48, 51, 55, 58], [48, 51, 54, 58], [48, 51, 54, 57]]);
    expect(sevenths.steps[4].expect.map((n) => noteName(n.spelling))).toEqual(['C', 'E♭', 'G♭', 'B♭♭']);   // a diminished 7th, spelled as one
    expect(sevenths.steps.every((s) => s.expect.every((n) => n.hand === 'L'))).toBe(true);
    expect(expand(get('kinds.triads'), 'A', 'R').steps[0].expect.map((n) => noteName(n.spelling))).toEqual(['A', 'C♯', 'E♯']);
    for (let i = 1; i < sevenths.steps.length; i++) {
      const [a, b] = [sevenths.steps[i - 1], sevenths.steps[i]].map((s) => s.expect.map((n) => n.midi));
      expect(a.map((m, k) => m - b[k]).sort()).toEqual([0, 0, 0, 1]);          // one note, a half step lower
    }
  });

  it('plays the chord once, its notes together in root position, spelled as the chord', () => {
    const g7 = chordQualityQuestion(parseNote('G'), 'dom7', ['major', 'minor', 'dom7']);
    expect(g7).toMatchObject({ kind: 'chordQuality', quality: 'dom7', symbol: 'G7', names: ['G', 'B', 'D', 'F'], midis: [55, 59, 62, 65] });
    expect(earSound(g7)).toEqual([55, 59, 62, 65].map((midi) => ({ midi, beat: 0, beats: 3 })));
    expect(chordQualityQuestion(parseNote('Eb'), 'minor', ['major', 'minor']).names).toEqual(['E♭', 'G♭', 'B♭']);
    expect(chordQualityQuestion(parseNote('E'), 'major', ['major']).midis).toEqual([52, 56, 59]);  // the lowest root, E3
    expect(chordQualityQuestion(parseNote('D#'), 'major', ['major']).midis[0]).toBe(63);           // the highest, D♯4
    expect(notesToAnswer(g7)).toBe(0);
  });

  it('balances a round over the kinds, on roots spelled without odd names', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const qs = chordQualityRound(['maj7', 'min7', 'dom7', 'm7b5'], rng(seed));
      expect(qs).toHaveLength(ROUND_SIZE.chordQuality);
      for (const k of ['maj7', 'min7', 'dom7', 'm7b5']) expect(qs.filter((q) => q.quality === k)).toHaveLength(2);
      for (const q of qs) {
        for (const n of q.names) expect(n).toMatch(/^[A-G][♯♭]?$/);
        expect(q.names.some((n) => ['E♯', 'B♯', 'C♭', 'F♭'].includes(n))).toBe(false);
        expect(q.midis[0]).toBeGreaterThanOrEqual(52);
        expect(q.midis[0]).toBeLessThanOrEqual(63);
        expect(q.choices).toEqual(['maj7', 'min7', 'dom7', 'm7b5']);
      }
      expect(earRound(get('hear.dom7'), 'C', 'R', rng(seed)).every((q) => q.kind === 'chordQuality')).toBe(true);
    }
  });

  it('marks the kind named, one mark a question', () => {
    const q = earRound(get('hear.dom7'), 'C', 'R', rng(5))[0] as ChordQualityQuestion;
    expect(earMarks(q, q.quality)).toEqual({ right: 1, total: 1 });
    expect(earMarks(q, q.quality === 'major' ? 'minor' : 'major')).toEqual({ right: 0, total: 1 });
    expect(earMarks(q, null)).toEqual({ right: 0, total: 1 });
  });
});

describe('hearing how a tune is played', () => {
  /** How a tune is played: loud, smooth and steady unless said, asking about its dynamics. */
  const how = (p: Partial<TouchPlaying>): TouchPlaying =>
    ({ asked: ['dynamics'], dynamics: 'loud', articulation: 'smooth', tempo: 'same', dynamicsChoices: HEARD_DYNAMICS[2], ...p });

  it('asks one thing a question at stage 2, dynamics as often as articulation, each answer as often as the other', () => {
    const qs = touchRound(1, 'C', rng(3));
    expect(qs).toHaveLength(ROUND_SIZE.touch);
    const on = (f: 'dynamics' | 'articulation') => qs.filter((q) => q.asked.join() === f);
    expect(on('dynamics')).toHaveLength(3);
    expect(on('articulation')).toHaveLength(3);
    expect(new Set(on('dynamics').map((q) => q.dynamics))).toEqual(new Set(['loud', 'soft']));
    expect(new Set(on('articulation').map((q) => q.articulation))).toEqual(new Set(['smooth', 'detached']));
    expect(qs.every((q) => q.dynamicsChoices.join() === 'loud,soft')).toBe(true);
  });

  it('asks both at stage 4, each change of loudness once a round', () => {
    const qs = touchRound(2, 'C', rng(5));
    expect(qs.every((q) => q.asked.join() === 'dynamics,articulation')).toBe(true);
    expect(qs.map((q) => q.dynamics).sort()).toEqual([...HEARD_DYNAMICS[2]].sort());
    expect(qs.filter((q) => q.articulation === 'detached')).toHaveLength(3);
  });

  it('keeps one tempo until stage 6, then asks dynamics or articulation, and the tempo, each tempo twice a round', () => {
    expect([1, 2].flatMap((l) => touchRound(l as 1 | 2, 'C', rng(l)).map((q) => q.tempo))).toEqual(Array(12).fill('same'));
    const qs = touchRound(3, 'C', rng(9));
    expect(qs.every((q) => q.asked.length === 2 && q.asked[1] === 'tempo')).toBe(true);
    expect(qs.filter((q) => q.asked[0] === 'dynamics')).toHaveLength(3);
    expect(qs.filter((q) => q.asked[0] === 'articulation')).toHaveLength(3);
    expect(qs.map((q) => q.tempo).sort()).toEqual(['faster', 'faster', 'same', 'same', 'slower', 'slower']);
    expect(qs.every((q) => q.dynamicsChoices.length === 6)).toBe(true);        // Grade 1's changes too
  });

  it('keeps the beat for three notes, then slows or speeds up evenly to the last', () => {
    expect(heardSpeed('slower', 2, 8)).toBe(1);
    expect(heardSpeed('slower', 7, 8)).toBeCloseTo(0.6);
    expect(heardSpeed('faster', 7, 8)).toBeCloseTo(1 / 0.6);
    expect(heardSpeed('same', 7, 8)).toBe(1);
    const degrees = [0, 1, 2, 3, 4, 3, 2, 0];
    const gaps = (tempo: 'slower' | 'faster') => {
      const ns = touchQuestion('C', how({ tempo }), degrees).notes;
      return ns.slice(1).map((n, i) => n.beat - ns[i].beat);
    };
    const slower = gaps('slower'), faster = gaps('faster');
    expect(slower.slice(0, 3)).toEqual([1, 1, 1]);                             // four notes a beat apart
    expect(faster.slice(0, 3)).toEqual([1, 1, 1]);
    for (let i = 3; i < 7; i++) {
      expect(slower[i]).toBeGreaterThan(slower[i - 1]);                        // each beat longer
      expect(faster[i]).toBeLessThan(faster[i - 1]);                           // each beat shorter
    }
    const last = touchQuestion('C', how({ tempo: 'slower', articulation: 'detached' }), degrees).notes.at(-1)!;
    expect(last.beats).toBeCloseTo(0.4 / 0.6);                               // let go early, at its own tempo
    const held = touchQuestion('C', how({ tempo: 'faster' }), degrees).notes.at(-1)!;
    expect(held.beats).toBeCloseTo(2 * 0.6);                                   // a half note at the fastest
  });

  it('plays a tune in the five-finger position: struck as the dynamics say, held or let go early', () => {
    const degrees = [0, 1, 2, 3, 4, 3, 2, 0];
    const play = (d: HeardDynamics, a: 'smooth' | 'detached') => touchQuestion('G', how({ dynamics: d, articulation: a }), degrees).notes;
    const smooth = play('loud', 'smooth');
    expect(smooth.map((n) => n.midi)).toEqual([67, 69, 71, 72, 74, 72, 71, 67]);
    expect(smooth.map((n) => n.beats)).toEqual([1, 1, 1, 1, 1, 1, 1, 2]);
    expect(smooth.map((n) => n.beat)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);            // steady
    expect(smooth.every((n) => n.velocity === 0.9)).toBe(true);
    expect(play('soft', 'detached').map((n) => [n.beats, n.velocity])).toEqual(degrees.map(() => [0.4, 0.3]));
    const louder = play('louder', 'smooth').map((n) => n.velocity!);
    expect(louder[0]).toBeCloseTo(0.3);
    expect(louder[7]).toBeCloseTo(0.9);
    expect(louder.every((v, i) => i === 0 || v > louder[i - 1])).toBe(true);
    expect(play('suddenlySoft', 'smooth').map((n) => n.velocity)).toEqual([0.9, 0.9, 0.9, 0.9, 0.3, 0.3, 0.3, 0.3]);
    expect(play('suddenlyLoud', 'smooth').map((n) => n.velocity)).toEqual([0.3, 0.3, 0.3, 0.3, 0.9, 0.9, 0.9, 0.9]);
  });

  it('marks each thing asked, and plays the tune once', () => {
    const q = touchQuestion('C', how({ asked: ['dynamics', 'articulation'], dynamics: 'softer', articulation: 'detached' }), [0, 2, 4, 2, 0]);
    expect(earSound(q)).toEqual(q.notes);
    expect(earMarks(q, ['softer', 'detached'])).toEqual({ right: 2, total: 2 });
    expect(earMarks(q, ['soft', 'detached'])).toEqual({ right: 1, total: 2 });
    expect(earMarks(q, null)).toEqual({ right: 0, total: 2 });
    const one = touchQuestion('C', how({ asked: ['articulation'], dynamics: 'loud', articulation: 'smooth', dynamicsChoices: HEARD_DYNAMICS[1] }), [0, 2, 4, 2, 0]);
    expect(earMarks(one, ['smooth'])).toEqual({ right: 1, total: 1 });     // the loudness was not asked
    expect(notesToAnswer(one)).toBe(0);
  });

  it('are drills by ear in C, after stage 2 opens, the second after the first', () => {
    expect(handFree(get('hear.touch1'))).toBe(true);
    expect(keysOf(get('hear.touch2'))).toEqual(['C']);
    expect(skillTitle('hear.touch1.C.R')).toBe('Loud or soft? Smooth or detached?');
    expect(describeSkill(get('hear.touch2'), 'C', 'R').subtitle).toBe('By ear · say how loud a tune was, or how its loudness changed, and how its notes joined');
    expect(prerequisites({ drill: 'hear.touch1', key: 'C', hand: 'R' })).toEqual([{ drill: 'hear.five', key: 'C', hand: 'R' }, { drill: 'scale.up', key: 'C', hand: 'R' }]);
    expect(prerequisites({ drill: 'hear.touch2', key: 'C', hand: 'R' })).toEqual([{ drill: 'hear.touch1', key: 'C', hand: 'R' }, { drill: 'diatonic', key: 'C', hand: 'R' }]);
    expect(earRound(get('hear.touch2'), 'C', 'R', rng(1)).every((q) => q.kind === 'touch')).toBe(true);
  });

  it('asks about the tempo at stage 6, as ABRSM Grade 2 does, and marks it like the rest', () => {
    expect(get('hear.touch3').stage).toBe(6);
    expect(skillTitle('hear.touch3.C.R')).toBe('Getting slower or faster?');
    expect(prerequisites({ drill: 'hear.touch3', key: 'C', hand: 'R' })).toEqual([{ drill: 'hear.touch2', key: 'C', hand: 'R' }, { drill: 'bass.1451', key: 'C', hand: 'B' }]);
    const q = touchQuestion('C', how({ asked: ['articulation', 'tempo'], articulation: 'detached', tempo: 'slower' }), [0, 2, 4, 2, 0]);
    expect(earMarks(q, ['detached', 'slower'])).toEqual({ right: 2, total: 2 });
    expect(earMarks(q, ['detached', 'same'])).toEqual({ right: 1, total: 2 });
  });
});
