/**
 * Sight-reading: a new short tune every time, read from the staff and played once. Modelled on the exam boards'
 * unseen tests, level by level as the RCM's piano sight-reading tests grow: a few bars in a five-finger position
 * with one hand, then passed between the hands, then past the five-finger position, then hands together over a
 * held left hand, then over a moving one or in the left hand itself (see docs/07-gates.md). This file is content
 * only: the tune's rhythm, its notes as scale degrees, which hand plays each, and the other hand's part. `expand`
 * turns them into steps in a key.
 */
import { DYNAMIC_ORDER, type Dynamic, type TimeSignature, barBeats, parseTime, pulseOf } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';
import { pick } from './random';

/** The time signatures tunes are written in. Beats are quarter notes: a bar of 6/8 lasts three. */
export type TimeName = '4/4' | '3/4' | '2/4' | '6/8';

export interface SightLevel {
  /** Time signatures: one is chosen for each tune (a name listed twice comes up twice as often). */
  meters: TimeName[];
  bars: number;
  /** Rhythms a bar may have, by time signature: lengths in beats that add up to the bar; a negative length is a rest. */
  rhythms: Partial<Record<TimeName, number[][]>>;
  /** Rhythms the last bar may have: each ends on a long note. */
  endings: Partial<Record<TimeName, number[][]>>;
  /** Whether a tune may hold a note over a bar line (a tie). */
  ties?: boolean;
  /** Largest move from one note to the next, in scale steps (1 = a step, 2 = a third, 4 = a fifth). */
  leap: number;
  /** Degrees a tune may start on (0 = the key note, 4 = the fifth). */
  starts: number[];
  /** Whether a note may be played twice in a row. */
  repeats: boolean;
  /** Notes of the scale a tune may use, counted from the key note: 5 is the five-finger position, 8 up to the octave. */
  span: 5 | 8;
  /**
   * Who plays it: one hand alone; both, the tune passing from one hand to the other a bar or two at a time; or
   * both together, the tune in one hand (the right, unless `tuneIn` says) and the other in its five-finger position.
   */
  hands: SightHands;
  /** Hands together: the left hand holds one note through each bar, or moves under the tune (`sightLeft`). */
  left?: 'held' | 'moving';
  /**
   * Hands together: which hand has the tune, one chosen for each (a hand listed twice comes up twice as often). The
   * right hand when not given. A tune in the left hand has the right hand's chord notes above it (`sightAbove`).
   */
  tuneIn?: Hand[];
  /**
   * How tunes are marked (`sightMarks`): forte and piano, legato and staccato; or `more`, adding mezzo piano and mezzo
   * forte, crescendo and diminuendo, and accents.
   */
  marks?: 'basic' | 'more';
}

export type SightHands = 'one' | 'divided' | 'together';
export type SightLevelId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Level 2's rhythms, which the later levels build on. */
const LEVEL_2: SightLevel = {
  meters: ['4/4', '3/4'], bars: 4,
  rhythms: {
    '4/4': [[1, 1, 1, 1], [1, 1, 2], [2, 1, 1], [2, 2], [3, 1], [0.5, 0.5, 1, 1, 1], [1, 0.5, 0.5, 1, 1], [1, 1, 0.5, 0.5, 1]],
    '3/4': [[1, 1, 1], [2, 1], [1, 2], [0.5, 0.5, 1, 1], [1, 0.5, 0.5, 1]],
  },
  endings: { '4/4': [[1, 1, 2], [2, 2], [4]], '3/4': [[3], [1, 2]] },
  leap: 4, starts: [0, 2, 4], repeats: true, span: 5, hands: 'one', marks: 'basic',
};

/** From level 3: the dotted quarter and eighth, and bars of 2/4. */
const DOTTED = {
  rhythms: {
    '4/4': [...LEVEL_2.rhythms['4/4']!, [1.5, 0.5, 1, 1], [1, 1.5, 0.5, 1], [1.5, 0.5, 2]],
    '3/4': [...LEVEL_2.rhythms['3/4']!, [1.5, 0.5, 1]],
    '2/4': [[1, 1], [2], [0.5, 0.5, 1], [1, 0.5, 0.5], [1.5, 0.5]],
  },
  endings: { ...LEVEL_2.endings, '2/4': [[2]] },
  meters: ['4/4', '3/4', '2/4'] as TimeName[],
};

/** From level 4: quarter rests inside the tune, after a note, never starting a bar or in the last one. */
const RESTS = {
  ...DOTTED,
  rhythms: {
    '4/4': [...DOTTED.rhythms['4/4'], [1, 1, 1, -1], [2, 1, -1], [1, -1, 1, 1], [1, -1, 2]],
    '3/4': [...DOTTED.rhythms['3/4'], [2, -1], [1, -1, 1]],
    '2/4': [...DOTTED.rhythms['2/4'], [1, -1]],
  },
};

/**
 * 6/8, counted in two dotted quarters (lengths in quarter beats, 1.5 a dotted quarter): two dotted quarters, quarter
 * and eighth, three eighths, ending on a dotted half or a dotted quarter.
 */
const SIX_EIGHT = {
  rhythms: { '6/8': [[1.5, 1.5], [1, 0.5, 1.5], [1.5, 1, 0.5], [1, 0.5, 1, 0.5], [0.5, 0.5, 0.5, 1.5], [1.5, 0.5, 0.5, 0.5]] },
  endings: { '6/8': [[3], [1, 0.5, 1.5]] },
};

/**
 * Level 1 (stage 1): four bars of 4/4 in quarter and half notes, by steps and thirds, from the key note back to it.
 * Level 2 (stage 2): 4/4 or 3/4, adding pairs of eighth notes and dotted half notes, moves up to a fifth, repeated
 * notes, and starting on any note of the key chord. From here on, tunes are marked forte and piano, legato and
 * staccato (`sightMarks`), as ABRSM's first sight-reading tests are.
 * Level 3 (stage 3): passed between the hands, each in its own five-finger position (RCM Level 1); adds the dotted
 * quarter and eighth, and 2/4.
 * Level 4 (stage 4): between the hands, and past the five-finger position, up to the octave (RCM Level 2); adds
 * quarter rests, and mezzo piano and mezzo forte, crescendo and diminuendo, and accents (ABRSM's Grade 1 marks).
 * Levels 5 to 7 keep level 4's rhythms and marks.
 * Level 5 (stage 5): hands together, a tune in the five-finger position over the key note or the fifth, held a bar
 * at a time in the left hand (RCM Levels 3 and 4: four bars, hands together).
 * Level 6 (stage 6): hands together, eight bars, up to the octave, the left hand moving, a note sometimes tied over
 * a bar line (RCM Level 5: eight bars, "comparable to Level 2 repertoire"). One tune in three is in the left hand,
 * read in the bass clef, under the right hand's chord notes, as early pieces often give the tune to the left hand.
 * Level 7 (stage 8): level 6, adding 6/8 time, which comes up two tunes in five.
 */
export const SIGHT_LEVELS: Record<SightLevelId, SightLevel> = {
  1: {
    meters: ['4/4'], bars: 4,
    rhythms: { '4/4': [[1, 1, 1, 1], [1, 1, 2], [2, 1, 1], [2, 2]] },
    endings: { '4/4': [[1, 1, 2], [2, 2], [4]] },
    leap: 2, starts: [0], repeats: false, span: 5, hands: 'one',
  },
  2: LEVEL_2,
  3: { ...LEVEL_2, ...DOTTED, hands: 'divided' },
  4: { ...LEVEL_2, ...RESTS, hands: 'divided', span: 8, starts: [0, 2, 4, 7], marks: 'more' },
  5: { ...LEVEL_2, ...RESTS, hands: 'together', marks: 'more' },
  6: { ...LEVEL_2, ...RESTS, hands: 'together', left: 'moving', tuneIn: ['R', 'R', 'L'], ties: true, span: 8, starts: [0, 2, 4, 7], bars: 8, marks: 'more' },
  7: {
    ...LEVEL_2, hands: 'together', left: 'moving', tuneIn: ['R', 'R', 'L'], ties: true, span: 8, starts: [0, 2, 4, 7], bars: 8, marks: 'more',
    meters: ['4/4', '3/4', '2/4', '6/8', '6/8'],
    rhythms: { ...RESTS.rhythms, ...SIX_EIGHT.rhythms }, endings: { ...RESTS.endings, ...SIX_EIGHT.endings },
  },
};

/** Most notes in four bars: one page of the staff. An eight-bar piece takes two. */
export const SIGHT_MAX_NOTES = 16;
const maxNotes = (bars: number): number => (SIGHT_MAX_NOTES * bars) / 4;

/**
 * A rhythm at a level: its time signature, the beats in a bar (`meter`) and each note's length in beats (a rest's as
 * a negative length), bar after bar, the last bar ending on a long note. Also used for clapping back, with fewer
 * bars. `varied` asks for notes of more than one length.
 */
export function sightRhythm(level: SightLevel, rand: () => number, bars = level.bars, varied = false): { time: TimeSignature; meter: number; durs: number[] } {
  const name = pick(level.meters, rand), time = parseTime(name);
  let durs: number[] = [];
  for (let tries = 0; tries < 30; tries++) {
    const body = Array.from({ length: bars - 1 }, () => pick(level.rhythms[name]!, rand));
    durs = [...body, pick(level.endings[name]!, rand)].flat();
    if (durs.length <= maxNotes(bars) && (!varied || new Set(durs.slice(0, -1)).size > 1)) break;
  }
  return { time, meter: barBeats(time), durs };
}

/**
 * Ties one note over a bar line, about three tunes in five: a bar's last note (a quarter or longer) runs on into the
 * next bar's first, which then is not played again. Never into the last bar, and never onto a note with a rest
 * after it. `rhythm` is a whole tune's, bar after bar, rests negative.
 */
export function tieOver(rhythm: number[], meter: number, rand: () => number): number[] {
  const barEnds: number[] = [];                                           // index of each bar's last item
  let at = 0;
  rhythm.forEach((d, i) => { at += Math.abs(d); if (Math.abs(at / meter - Math.round(at / meter)) < 1e-6) barEnds.push(i); });
  const candidates = barEnds.slice(0, -2).filter((e) => rhythm[e] >= 1 && rhythm[e + 1] >= 1 && !(rhythm[e + 2] < 0));
  if (!candidates.length || rand() >= 0.6) return rhythm;
  const e = pick(candidates, rand);
  return [...rhythm.slice(0, e), rhythm[e] + rhythm[e + 1], ...rhythm.slice(e + 2)];
}

/** How likely each move is: steps most, then thirds, then wider moves and repeats. */
const moveWeight = (m: number): number => (m === 0 ? 1 : Math.abs(m) === 1 ? 4 : Math.abs(m) === 2 ? 2 : 1);

/**
 * In harmonic minor, the raised seventh (degree 6) is reached only from the fifth or the key note above, and steps up
 * to the key note: no augmented 2nd from the sixth and no awkward leaps to it, as minor tunes for reading are written.
 */
const minorMoveOk = (from: number, to: number): boolean =>
  to === 6 ? from === 4 || from === 7 : from === 6 ? to === 7 : true;

/**
 * Degrees (0 to 4, or to 7 for a level that goes past the five-finger position) of a tune of `n` notes: it starts on
 * one of the level's starting notes, moves no further than the level allows, and ends on the key note, reached by a
 * step or a third. `minor` keeps the raised seventh of harmonic minor in its place.
 */
export function sightDegrees(n: number, level: SightLevel, rand: () => number, minor = false): number[] {
  let d: number[] = [];
  for (let tries = 0; tries < 60; tries++) {
    d = [pick(level.starts, rand)];
    while (d.length < n - 1) {
      const prev = d[d.length - 1];
      const moves: number[] = [];
      for (let m = -level.leap; m <= level.leap; m++) {
        const to = prev + m;
        if ((m === 0 && !level.repeats) || to < 0 || to >= level.span || (minor && !minorMoveOk(prev, to))) continue;
        for (let w = 0; w < moveWeight(m); w++) moves.push(to);
      }
      d.push(pick(moves, rand));
    }
    const before = d[d.length - 1];
    if (n < 2 || (before >= 1 && before <= 2)) break;
  }
  if (n > 1) d.push(0);
  return d;
}

export interface SightTune {
  time: TimeSignature;
  /** Beats in a bar. */
  meter: number;
  /** Each note's length in beats, with any rest after it: the time until the next note. */
  durs: number[];
  degrees: number[];
  /** Beats of rest after each note, when the tune has any. */
  rests?: number[];
  /** A tune passed between the hands, or in the left hand: the hand for each note. */
  hands?: Hand[];
  /** Hands together: each bar's chord, as the left hand's degree for it: 0 (the key note, I) or 4 (the fifth, V). */
  bass?: number[];
  /** Hands together, the tune in the right hand: the left hand's notes under it, as degrees of its five-finger position. */
  left?: PartNote[];
  /** Hands together, the tune in the left hand: the right hand's chord notes over it, as degrees of its five-finger position. */
  right?: PartNote[];
  /** How to play the tune: its dynamics and touch, by note (from level 2; `sightMarks`). */
  marks?: TuneMarks;
}

/** A tune's notes, for marking: each one's length (with the rest after it), that rest, its bar, its degree, its hand. */
export interface MarkedNotes {
  durs: number[];
  rests: number[];
  bars: number[];
  degrees: number[];
  /** A tune passed between the hands: the hand of each note. */
  hands?: Hand[];
}

/** How to play a tune, by the index of its notes. */
export interface TuneMarks {
  /** A dynamic from a note on: one for each half of the tune. */
  dynamics: { note: number; mark: Dynamic }[];
  /** Notes from one to another under one slur, played legato. */
  slurs: { from: number; to: number }[];
  /** Notes played staccato. */
  staccato: number[];
  /** A crescendo or diminuendo over notes from one to another, leading into the next dynamic (`more` marks). */
  hairpins?: { from: number; to: number; kind: 'cresc' | 'dim' }[];
  /** Notes accented (`more` marks). */
  accents?: number[];
}

/**
 * A note of the other hand's part, under or over a tune: when it starts and how long it lasts, in beats, and its
 * degree in that hand's five-finger position (0 = the key note). Notes with the same start are played together.
 */
export interface PartNote {
  at: number;
  beats: number;
  degree: number;
}

/** A rhythm's notes, each lasting until the next note (a rest after it included), and the rest after each. */
export function foldRests(rhythm: number[]): { durs: number[]; rests: number[] } {
  const durs: number[] = [], rests: number[] = [];
  for (const d of rhythm) {
    if (d > 0) { durs.push(d); rests.push(0); }
    else if (durs.length) { durs[durs.length - 1] -= d; rests[rests.length - 1] -= d; }
  }
  return { durs, rests };
}

/** The bar each note starts in, counting from 0. */
export function noteBars(durs: number[], meter: number): number[] {
  let at = 0;
  return durs.map((d) => { const bar = Math.floor(at / meter + 1e-9); at += d; return bar; });
}

/**
 * Which hand plays each bar of a tune passed between the hands: turns of one or two bars, alternating, starting in
 * either hand. A phrase of two bars in each hand, or a bar each, as printed beginner pieces do.
 */
export function sightHands(bars: number, rand: () => number): Hand[] {
  const turn = pick([1, 2], rand), first = pick<Hand>(['R', 'L'], rand), other: Hand = first === 'R' ? 'L' : 'R';
  return Array.from({ length: bars }, (_, b) => (Math.floor(b / turn) % 2 === 0 ? first : other));
}

/** Degrees of the five-finger position in the key chord (I) and in the dominant's (V and V7). */
const TONIC_TONES = [0, 2, 4, 7], DOMINANT_TONES = [1, 3, 4, 6];

/**
 * The left hand's note for each bar under a tune: the key note (0) or the fifth (4), whichever chord the bar's notes
 * fit better, its first note counting double. The first and last bars are on the key note, as cadences end.
 */
export function sightBass(degrees: number[], bars: number[], count: number): number[] {
  return Array.from({ length: count }, (_, b) => {
    if (b === 0 || b === count - 1) return 0;
    let tonic = 0, dominant = 0;
    degrees.forEach((d, i) => {
      if (bars[i] !== b) return;
      const weight = i === 0 || bars[i - 1] !== b ? 2 : 1;
      if (TONIC_TONES.includes(d)) tonic += weight;
      if (DOMINANT_TONES.includes(d)) dominant += weight;
    });
    return dominant > tonic ? 4 : 0;
  });
}

/**
 * Left-hand figures in the five-finger position, a note a beat (a dotted quarter in 6/8), for a bar of the key chord (I: do mi sol mi,
 * do sol mi sol) or of the dominant (V7 without its third, which the position lacks: sol fa re fa, sol re fa re).
 * Fewer beats take the start of a figure; two half notes take its first two notes.
 */
const LEFT_FIGURES: Record<number, number[][]> = { 0: [[0, 2, 4, 2], [0, 4, 2, 4]], 4: [[4, 3, 1, 3], [4, 1, 3, 1]] };

/**
 * The left hand under a tune, bar by bar, on each bar's chord (`harmony`, from `sightBass`). Held: one note through
 * the bar. Moving: when one hand moves, the other mostly holds, so the left hand holds under a busy bar (four notes
 * or more, or any eighth note), plays two half notes under three notes, and a note a beat under one or two; the
 * last bar holds the key note. `durs` and `bars` are the tune's notes and the bar each starts in.
 */
export function sightLeft(harmony: number[], durs: number[], bars: number[], time: TimeSignature, moving: boolean, rand: () => number): PartNote[] {
  const meter = barBeats(time), pulse = pulseOf(time), count = Math.round(meter / pulse);
  return harmony.flatMap((chord, b): PartNote[] => {
    const at = b * meter;
    const notes = durs.filter((_, i) => bars[i] === b);
    const busy = notes.length >= 4 || notes.some((d) => d < 1);
    if (!moving || busy || b === harmony.length - 1) return [{ at, beats: meter, degree: chord }];
    const figure = pick(LEFT_FIGURES[chord], rand);
    if (notes.length === 3 && count > 2) {
      return [{ at, beats: 2, degree: figure[0] }, { at: at + 2, beats: meter - 2, degree: figure[1] }];
    }
    return figure.slice(0, count).map((degree, k) => ({ at: at + k * pulse, beats: pulse, degree }));
  });
}

/**
 * The right hand's chord notes over a tune in the left hand, in its five-finger position: two notes of each bar's
 * chord (`harmony`, from `sightBass`), held through the bar while the tune moves below. Mi and sol for I, re and fa
 * for V7 (its fifth and seventh, the two it has in the position), so each change moves both fingers by a step. Never
 * the key note, where the left hand's octave reaches.
 */
const ABOVE: Record<number, number[]> = { 0: [2, 4], 4: [1, 3] };

export function sightAbove(harmony: number[], meter: number): PartNote[] {
  return harmony.flatMap((chord, b) => ABOVE[chord].map((degree) => ({ at: b * meter, beats: meter, degree })));
}

/**
 * How to play a tune, as exam boards mark their reading tests: the first half at one dynamic and the second at
 * another, an echo (forte and piano; with `more` marks any two of p, mp, mf and f at least two steps apart, so the
 * change can be heard); one half legato, under slurs that break at rests, and the other staccato on its quarter and
 * eighth notes (longer notes are held). A slur stays in one hand and needs two different notes under it: over a
 * repeated note alone it would look like a tie. `more` marks also lead into the second half, about one tune in two,
 * with a crescendo or diminuendo over the first half's last bar, and accent the first note of a bar or two in the
 * legato half (not where a half starts or ends, nor in that last bar).
 */
export function sightMarks(tune: MarkedNotes, barCount: number, rand: () => number, kind: 'basic' | 'more' = 'basic'): TuneMarks {
  const { durs, rests, bars, degrees, hands } = tune;
  const level = (d: Dynamic): number => DYNAMIC_ORDER.indexOf(d);
  const first = kind === 'more' ? pick(DYNAMIC_ORDER, rand) : pick<Dynamic>(['f', 'p'], rand);
  const second = kind === 'more' ? pick(DYNAMIC_ORDER.filter((d) => Math.abs(level(d) - level(first)) >= 2), rand) : first === 'f' ? 'p' : 'f';
  const legatoFirst = rand() < 0.5;
  const halves = [0, 1].map((h) => durs.map((_, i) => i).filter((i) => (bars[i] < barCount / 2) === (h === 0)));
  const marks: TuneMarks = { dynamics: [], slurs: [], staccato: [] };
  halves.forEach((notes, h) => {
    if (!notes.length) return;
    marks.dynamics.push({ note: notes[0], mark: h === 0 ? first : second });
    if ((h === 0) === legatoFirst) {
      // A slur over each run of notes in one hand with no rest between them.
      let from = notes[0];
      notes.forEach((i, k) => {
        if (k < notes.length - 1 && !(rests[i] > 0) && hands?.[i] === hands?.[i + 1]) return;
        if (new Set(degrees.slice(from, i + 1)).size > 1) marks.slurs.push({ from, to: i });
        from = notes[k + 1];
      });
    } else {
      marks.staccato.push(...notes.filter((i) => i < durs.length - 1 && durs[i] - (rests[i] ?? 0) <= 1));
    }
  });
  if (kind !== 'more') return marks;

  const lead = barCount / 2 - 1, leading = halves[0].filter((i) => bars[i] === lead);
  marks.hairpins = leading.length >= 2 && rand() < 0.5
    ? [{ from: leading[0], to: leading[leading.length - 1], kind: level(second) > level(first) ? 'cresc' : 'dim' }]
    : [];
  const legato = halves[legatoFirst ? 0 : 1];
  const candidates = legato.filter((i, k) => k > 0 && k < legato.length - 1 && i < durs.length - 1 && bars[i] !== bars[i - 1]
    && !(marks.hairpins!.length && bars[i] === lead));
  marks.accents = [];
  for (let n = 0; n < (barCount >= 8 ? 2 : 1) && candidates.length; n++) {
    const i = pick(candidates, rand);
    marks.accents.push(i);
    candidates.splice(candidates.indexOf(i), 1);
  }
  marks.accents.sort((a, b) => a - b);
  return marks;
}

/** A whole tune: a rhythm, then a note for each beat of it, and for both hands who plays what. */
export function sightTune(level: SightLevel, rand: () => number, minor = false): SightTune {
  const { time, meter, durs: rhythm } = sightRhythm(level, rand);
  const { durs, rests } = foldRests(level.ties ? tieOver(rhythm, meter, rand) : rhythm);
  const degrees = sightDegrees(durs.length, level, rand, minor), bars = noteBars(durs, meter);
  let tune: SightTune = { time, meter, durs, degrees, ...(rests.some((r) => r > 0) ? { rests } : {}) };
  if (level.hands === 'divided') { const byBar = sightHands(level.bars, rand); tune = { ...tune, hands: bars.map((b) => byBar[b]) }; }
  if (level.hands === 'together') {
    const bass = sightBass(degrees, bars, level.bars);
    tune = level.tuneIn && pick(level.tuneIn, rand) === 'L'
      ? { ...tune, hands: durs.map((): Hand => 'L'), bass, right: sightAbove(bass, meter) }
      : { ...tune, bass, left: sightLeft(bass, durs, bars, time, level.left === 'moving', rand) };
  }
  // Marks are chosen last, so a tune's notes are the same with them or without.
  return level.marks ? { ...tune, marks: sightMarks({ durs, rests, bars, degrees, hands: tune.hands }, level.bars, rand, level.marks) } : tune;
}
