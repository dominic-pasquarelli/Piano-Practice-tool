/**
 * Listening drills: the app plays something and the player answers by ear, by saying major or minor, by
 * playing a tune back, or by naming the chords of a progression. This file is content only: what is played, and
 * the right answers. A round is built from random numbers passed in, so the same seed gives the same round.
 * Modelled on the aural tests of the exam boards (see docs/07-gates.md): say major or minor, play back a short tune
 * within a fifth, heard twice after the key chord, and name I – IV – I or I – V – I played twice in keyboard style.
 */
import { echoScore } from '@ppt/exercise-engine';
import { chordFromNumeral, chordSymbol, closeVoicing, closestVoicing, mod, noteName, pcOf, scaleMidi, scaleNotes, spellMidi } from '@ppt/theory';
import { type DrillTemplate, type HandChoice, minorTonic } from './recipes';

/** A note the app plays: its start and length in beats, and its pitch. */
export interface HeardNote {
  midi: number;
  beat: number;
  beats: number;
}

export type Quality = 'major' | 'minor';

/** Say major or minor. */
export interface QualityQuestion {
  kind: 'quality';
  answer: Quality;
  notes: HeardNote[];
  /** What was played, for feedback: "G minor five-finger pattern", "D minor triad (ii)". */
  name: string;
}

/** Play the tune back. */
export interface TuneQuestion {
  kind: 'tune';
  /** The key chord, played first so the key is in the ear. */
  cue: HeardNote[];
  /** The tune, from beat 0. */
  tune: HeardNote[];
  /** Its notes' names, for feedback. */
  names: string[];
}

/** Name the chords of a progression: it starts on I, the key chord; the player names the chords asked, in order. */
export interface ChordsQuestion {
  kind: 'chords';
  /** The numerals played, starting with I. */
  numerals: string[];
  /** Chord symbols, for feedback: C, F, C. */
  names: string[];
  /** The progression once, from beat 0: each chord in keyboard style. */
  chords: HeardNote[];
  /** Places of the chords the player names, in order: the middle one of I – ? – I; all but the first otherwise. */
  asked: number[];
  /** Numerals the player chooses from. */
  choices: string[];
}

export type EarQuestion = QualityQuestion | TuneQuestion | ChordsQuestion;

/** What the player gave: a quality, the notes played, or the numerals named for the chords after the first. */
export type EarAnswer = Quality | number[] | string[];

/** Speed the app plays at. */
export const EAR_BPM = 80;
/** Questions in a round, which is one run of the drill. */
export const ROUND_SIZE = { quality: 6, tune: 3, cadence: 6, progression: 4 } as const;
/** Chords heard in the chord drills: the primary triads. */
export const HEARD_CHORDS = ['I', 'IV', 'V'];
/** Beats each chord of a progression lasts. */
const CHORD_BEATS = 2;
/** Beats of silence between the cue and the tune, and between the tune and its repeat. */
const GAP = 1;

/** Where the right hand and the left hand play: the five-finger position from the tonic in octave 4 or 3. */
const OCTAVE: Record<'L' | 'R', number> = { L: 3, R: 4 };
/** Triads to name are voiced in root position with the root from E3 up. */
const TRIAD_FLOOR = 52;
/** Keyboard style: the bass from G2 to F♯3 for I, rising to IV and V; the three upper notes from A3 to G5, starting from C4. */
const BASS_FLOOR = 43;
const UPPER = { lo: 57, hi: 79 };
const FIRST_UPPER = 60;
/** Triads of the major key that are major or minor (vii° is neither). */
const TRIADS: Record<Quality, string[]> = { major: ['I', 'IV', 'V'], minor: ['ii', 'iii', 'vi'] };

function shuffle<T>(items: T[], rand: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const pick = <T>(items: T[], rand: () => number): T => items[Math.min(items.length - 1, Math.floor(rand() * items.length))];

/** As many majors as minors, in a random order, so guessing one answer every time scores half. */
const balanced = (n: number, rand: () => number): Quality[] =>
  shuffle(Array.from({ length: n }, (_, i) => (i % 2 ? 'minor' : 'major') as Quality), rand);

/** A broken chord, then the same notes together. */
const brokenThenBlocked = (midis: number[], from = 0): HeardNote[] => [
  ...midis.map((midi, i) => ({ midi, beat: from + i, beats: 1 })),
  ...midis.map((midi) => ({ midi, beat: from + midis.length, beats: 2 })),
];

function fiveQuestion(key: string, answer: Quality): QualityQuestion {
  const tonic = answer === 'major' ? key : minorTonic(key);
  const midis = scaleMidi(tonic, answer, OCTAVE.R, 5);
  return {
    kind: 'quality', answer,
    notes: [...midis.map((midi, i) => ({ midi, beat: i, beats: 1 })), ...[0, 2, 4].map((i) => ({ midi: midis[i], beat: 5, beats: 2 }))],
    name: `${noteName(scaleNotes(tonic, answer)[0])} ${answer} five-finger pattern`,
  };
}

function triadQuestion(key: string, answer: Quality, numeral: string): QualityQuestion {
  const chord = chordFromNumeral(key, numeral);
  const root = TRIAD_FLOOR + mod(pcOf(chord.root) - TRIAD_FLOOR, 12);
  const midis = chord.tones.map((t, i) => (i === 0 ? root : root + mod(pcOf(t) - pcOf(chord.root), 12)));
  return { kind: 'quality', answer, notes: brokenThenBlocked(midis), name: `${noteName(chord.root)} ${answer} triad (${numeral})` };
}

/**
 * Degrees (0 = tonic, 4 = fifth) of a tune of `n` notes in the five-finger position: it starts on the tonic,
 * moves by a step or a third, never repeats a note straight away, and ends on a note of the key chord.
 */
export function tuneDegrees(n: number, rand: () => number): number[] {
  const d = [0];
  while (d.length < n - 1) {
    const prev = d[d.length - 1];
    d.push(prev + pick([-2, -1, 1, 2].filter((m) => prev + m >= 0 && prev + m <= 4), rand));
  }
  if (n > 1) {
    const prev = d[d.length - 1];
    d.push(pick([0, 2, 4].filter((t) => t !== prev && Math.abs(t - prev) <= 2), rand));
  }
  return d;
}

function tuneQuestion(key: string, hand: 'L' | 'R', degrees: number[]): TuneQuestion {
  const ctx = scaleNotes(key);
  const position = scaleMidi(key, 'major', OCTAVE[hand], 5);
  const tune = degrees.map((d, i) => ({ midi: position[d], beat: i, beats: i === degrees.length - 1 ? 2 : 1 }));
  return {
    kind: 'tune',
    cue: [0, 2, 4].map((i) => ({ midi: position[i], beat: 0, beats: 2 })),
    tune,
    names: tune.map((t) => noteName(spellMidi(t.midi, ctx))),
  };
}

/**
 * Numerals of a progression of `n` chords to name. Three chords: I – IV – I or I – V – I (given as `middle`).
 * Longer: from I, IV and V, starting on I, never the same chord twice running, and ending on I or V (a cadence).
 */
export function chordNumerals(n: number, rand: () => number, middle?: string): string[] {
  if (n <= 3) return ['I', middle ?? pick(['IV', 'V'], rand), 'I'].slice(0, Math.max(n, 2));
  const out = ['I'];
  while (out.length < n - 1) out.push(pick(HEARD_CHORDS.filter((c) => c !== out[out.length - 1]), rand));
  out.push(pick(['I', 'V'].filter((c) => c !== out[out.length - 1]), rand));
  return out;
}

/**
 * Each chord in keyboard style: the root in the bass, rising from the tonic (so IV and V sit above I), and the
 * three upper notes moving as little as they can from I in root position.
 */
export function keyboardStyle(key: string, numerals: string[]): number[][] {
  const tonicBass = BASS_FLOOR + mod(pcOf(chordFromNumeral(key, 'I').root) - BASS_FLOOR, 12);
  let upper: number[] = [];
  return numerals.map((n) => {
    const chord = chordFromNumeral(key, n);
    const pcs = chord.tones.map(pcOf);
    upper = upper.length ? closestVoicing(pcs, upper, UPPER).midis : closeVoicing(pcs, 0, FIRST_UPPER).midis;
    return [tonicBass + mod(pcs[0] - (tonicBass % 12), 12), ...upper];
  });
}

function chordsQuestion(key: string, numerals: string[]): ChordsQuestion {
  const voiced = keyboardStyle(key, numerals);
  return {
    kind: 'chords', numerals,
    names: numerals.map((n) => chordSymbol(chordFromNumeral(key, n))),
    chords: voiced.flatMap((midis, i) => midis.map((midi) => ({ midi, beat: i * CHORD_BEATS, beats: CHORD_BEATS }))),
    asked: numerals.length <= 3 ? [1] : numerals.slice(1).map((_, i) => i + 1),
    choices: numerals.length <= 3 ? ['IV', 'V'] : HEARD_CHORDS,
  };
}

/** `count` items from `make`, none the same as another if that can be managed in a few tries. */
function distinct<T>(count: number, make: () => T, key: (t: T) => string): T[] {
  const out: T[] = [];
  for (let tries = 0; out.length < count && tries < 50; tries++) {
    const t = make();
    if (!out.some((o) => key(o) === key(t)) || tries > 40) out.push(t);
  }
  return out;
}

/** A round of a listening drill in a key, for a hand. */
export function earRound(t: DrillTemplate, key: string, hand: HandChoice, rand: () => number): EarQuestion[] {
  const { recipe } = t;
  if (recipe.kind === 'hearQuality') {
    const answers = balanced(ROUND_SIZE.quality, rand);
    if (recipe.of === 'five') return answers.map((a) => fiveQuestion(key, a));
    let last = '';
    return answers.map((a) => {
      const numeral = pick(TRIADS[a].filter((n) => n !== last), rand);
      last = numeral;
      return triadQuestion(key, a, numeral);
    });
  }
  if (recipe.kind === 'playBack') {
    return distinct(ROUND_SIZE.tune, () => tuneDegrees(recipe.notes, rand), (d) => d.join())
      .map((d) => tuneQuestion(key, hand === 'L' ? 'L' : 'R', d));
  }
  if (recipe.kind === 'hearChords') {
    // As many IVs as Vs in the middle of a cadence, so always giving one answer scores half.
    if (recipe.chords <= 3) {
      const middles = shuffle(Array.from({ length: ROUND_SIZE.cadence }, (_, i) => (i % 2 ? 'V' : 'IV')), rand);
      return middles.map((m) => chordsQuestion(key, chordNumerals(recipe.chords, rand, m)));
    }
    return distinct(ROUND_SIZE.progression, () => chordNumerals(recipe.chords, rand), (n) => n.join())
      .map((n) => chordsQuestion(key, n));
  }
  return [];
}

/**
 * Everything to play for a question, in beats. The first time: a quality question as it is; a tune after its key
 * chord, then again; a progression twice. Heard again: just the pattern, chord, tune or progression, once.
 */
export function earSound(q: EarQuestion, again = false): HeardNote[] {
  if (q.kind === 'quality') return q.notes;
  const len = (ns: HeardNote[]): number => Math.max(...ns.map((n) => n.beat + n.beats));
  const shift = (ns: HeardNote[], by: number): HeardNote[] => ns.map((n) => ({ ...n, beat: n.beat + by }));
  if (q.kind === 'chords') return again ? q.chords : [...q.chords, ...shift(q.chords, len(q.chords) + GAP)];
  if (again) return q.tune;
  const first = len(q.cue) + GAP, second = first + len(q.tune) + GAP;
  return [...q.cue, ...shift(q.tune, first), ...shift(q.tune, second)];
}

/** Length of what `earSound` plays, in beats. */
export const soundBeats = (notes: HeardNote[]): number => Math.max(0, ...notes.map((n) => n.beat + n.beats));

/** Notes the player has to give to answer a question by playing: the tune's length; none for a quality question. */
export const notesToAnswer = (q: EarQuestion): number => (q.kind === 'tune' ? q.tune.length : 0);

/** How many chords the player names. */
export const chordsToName = (q: ChordsQuestion): number => q.asked.length;

/**
 * Marks for one answer: one for the right quality; for a tune, its notes played back in order (any octave); for a
 * progression, one for each chord named right in its place.
 */
export function earMarks(q: EarQuestion, a: EarAnswer | null): { right: number; total: number } {
  if (q.kind === 'quality') return { right: a === q.answer ? 1 : 0, total: 1 };
  if (q.kind === 'chords') {
    const named = Array.isArray(a) ? a : [];
    return { right: q.asked.filter((at, i) => named[i] === q.numerals[at]).length, total: chordsToName(q) };
  }
  const played = Array.isArray(a) ? a.filter((m): m is number => typeof m === 'number') : [];
  return { right: Array.isArray(a) ? echoScore(q.tune.map((n) => n.midi), played).matched : 0, total: q.tune.length };
}

/** Share of marks over a round; questions not answered count as wrong. */
export function earAccuracy(qs: EarQuestion[], answers: (EarAnswer | null)[]): number {
  let right = 0, total = 0;
  qs.forEach((q, i) => { const m = earMarks(q, answers[i] ?? null); right += m.right; total += m.total; });
  return total ? right / total : 0;
}
