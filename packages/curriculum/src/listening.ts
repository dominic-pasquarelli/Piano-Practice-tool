/**
 * Listening drills: the app plays something and the player answers by ear, by saying major or minor, by
 * playing a tune back, or by naming the chords of a progression. This file is content only: what is played, and
 * the right answers. A round is built from random numbers passed in, so the same seed gives the same round.
 * Modelled on the aural tests of the exam boards (see docs/07-gates.md): say major or minor, play back a short tune
 * within a fifth, heard twice after the key chord, and name I – IV – I or I – V – I played twice in keyboard style.
 * Minor keys use i, iv and V, the dominant taken from harmonic minor as the minor progressions are. Intervals are
 * named as the RCM's ear tests ask, level by level: two notes going up or down, then (from Level 5) together.
 */
import { echoScore } from '@ppt/exercise-engine';
import {
  type ChordQuality, type Spelled, buildChord, chordFromNumeral, chordSymbol, closeVoicing, closestVoicing, intervalAbove, mod, noteName, parseNote, pcOf,
  scaleMidi, scaleNotes, spellMidi,
} from '@ppt/theory';
import { countRhythm, rhythmScore } from '@ppt/exercise-engine';
import { pick, shuffle } from './random';
import { SIGHT_LEVELS, sightRhythm } from './sightReading';
import { type DrillTemplate, HEARD_CHORDS, type HandChoice, type Mode, type TouchLevel, minorTonic } from './recipes';

/** A note the app plays: its start and length in beats, its pitch, and how hard it is struck (0 to 1; else a default). */
export interface HeardNote {
  midi: number;
  beat: number;
  beats: number;
  velocity?: number;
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

/** Name the chords of a progression: it starts on the key chord; the player names the chords asked, in order. */
export interface ChordsQuestion {
  kind: 'chords';
  /** Major (I, IV, V) or minor (i, iv, V). */
  mode: Mode;
  /** The numerals played, starting with the key chord. */
  numerals: string[];
  /** Chord symbols, for feedback: C, F, C or Am, E, Am. */
  names: string[];
  /** The progression once, from beat 0: each chord in keyboard style. */
  chords: HeardNote[];
  /** Places of the chords the player names, in order: the middle one of I – ? – I; all but the first otherwise. */
  asked: number[];
  /** Numerals the player chooses from. */
  choices: string[];
}

/** Tap back a rhythm: a bar of clicks counts in, then the rhythm plays on the key note. */
export interface RhythmQuestion {
  kind: 'rhythm';
  /** Beats in a bar: the count-in is one bar of clicks. */
  meter: number;
  /** Where each note starts, in beats from the first. */
  onsets: number[];
  /** The rhythm as it is counted: "1 2 & 3 4 | 1". */
  counted: string;
  /** The rhythm on the key note, from beat 0. */
  notes: HeardNote[];
}

/**
 * Name an interval: two notes, one after the other going up or down, and then together if `together`. It can also be
 * answered by playing two notes from any key: the shape (size and direction) is marked, not the pitch.
 */
export interface IntervalQuestion {
  kind: 'interval';
  /** The answer: the interval's size in semitones. */
  semitones: number;
  direction: 'up' | 'down';
  /** The two notes in the order they are played, and their names. */
  midis: [number, number];
  names: [string, string];
  together: boolean;
  /** Everything played, from beat 0. */
  notes: HeardNote[];
  /** Sizes the player chooses from, in semitones, smallest first. */
  choices: number[];
}

/** Name a chord's quality: its notes played together once, in root position, as the RCM's ear tests play it. */
export interface ChordQualityQuestion {
  kind: 'chordQuality';
  /** The answer. */
  quality: ChordQuality;
  /** Its symbol and its notes' names, for feedback: "G7", G B D F. */
  symbol: string;
  names: string[];
  midis: number[];
  notes: HeardNote[];
  /** Qualities the player chooses from. */
  choices: ChordQuality[];
}

/** How loud a tune was played, or how its loudness changed: little by little, or suddenly half way. */
export type HeardDynamics = 'loud' | 'soft' | 'louder' | 'softer' | 'suddenlySoft' | 'suddenlyLoud';
/** How a tune's notes joined: each held into the next, or let go early. */
export type HeardArticulation = 'smooth' | 'detached';
/** How a tune's speed changed: little by little slower or faster, or staying the same. */
export type HeardTempo = 'slower' | 'same' | 'faster';
/** Any answer to a touch question. */
export type HeardAnswer = HeardDynamics | HeardArticulation | HeardTempo;
/** What a touch question asks about, in ABRSM's words. Each is also the name of the question's answer for it. */
export type TouchFeature = 'dynamics' | 'articulation' | 'tempo';

/** Say how a tune was played: how loud, how its notes joined, or both (ABRSM's aural test D). */
export interface TouchQuestion {
  kind: 'touch';
  /** What is asked, in the order of the answers. What is not asked is played too, but not marked. */
  asked: TouchFeature[];
  dynamics: HeardDynamics;
  articulation: HeardArticulation;
  tempo: HeardTempo;
  /** The dynamics to choose from: loud and soft, then the changes too. */
  dynamicsChoices: HeardDynamics[];
  /** The tune, from beat 0. */
  notes: HeardNote[];
}

export type EarQuestion = QualityQuestion | TuneQuestion | ChordsQuestion | RhythmQuestion | IntervalQuestion | ChordQualityQuestion | TouchQuestion;

/**
 * What the player gave: a quality, the notes played (for a rhythm, the times of the taps, in ms), the numerals named,
 * an interval's size in semitones, or a chord's quality.
 */
export type EarAnswer = ChordQuality | number | number[] | string[];

/** Speed the app plays at. */
export const EAR_BPM = 80;
/** Questions in a round, which is one run of the drill. */
export const ROUND_SIZE = { quality: 6, tune: 3, cadence: 6, progression: 4, rhythm: 4, interval: 8, chordQuality: 8, touch: 6 } as const;
/** How near a tapped note must be to the rhythm's, in beats, once both are measured from their first note. */
export const RHYTHM_TOLERANCE = 0.25;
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
 * In minor the same with i, iv and V.
 */
export function chordNumerals(n: number, rand: () => number, middle?: string, mode: Mode = 'major'): string[] {
  const heard = HEARD_CHORDS[mode], [home, , dominant] = heard;
  if (n <= 3) return [home, middle ?? pick(heard.slice(1), rand), home].slice(0, Math.max(n, 2));
  const out = [home];
  while (out.length < n - 1) out.push(pick(heard.filter((c) => c !== out[out.length - 1]), rand));
  out.push(pick([home, dominant].filter((c) => c !== out[out.length - 1]), rand));
  return out;
}

/**
 * Each chord in keyboard style: the root in the bass, rising from the tonic (so IV and V sit above I), and the
 * three upper notes moving as little as they can from I in root position. `tonic` is the key note: A for A minor.
 */
export function keyboardStyle(tonic: string, numerals: string[], mode: Mode = 'major'): number[][] {
  const tonicBass = BASS_FLOOR + mod(pcOf(chordFromNumeral(tonic, HEARD_CHORDS[mode][0], mode).root) - BASS_FLOOR, 12);
  let upper: number[] = [];
  return numerals.map((n) => {
    const chord = chordFromNumeral(tonic, n, mode);
    const pcs = chord.tones.map(pcOf);
    upper = upper.length ? closestVoicing(pcs, upper, UPPER).midis : closeVoicing(pcs, 0, FIRST_UPPER).midis;
    return [tonicBass + mod(pcs[0] - (tonicBass % 12), 12), ...upper];
  });
}

/** A progression to name, in a major key (`key` is its name) or in the key's parallel minor. */
function chordsQuestion(key: string, numerals: string[], mode: Mode): ChordsQuestion {
  const tonic = mode === 'minor' ? minorTonic(key) : key;
  const voiced = keyboardStyle(tonic, numerals, mode);
  return {
    kind: 'chords', mode, numerals,
    names: numerals.map((n) => chordSymbol(chordFromNumeral(tonic, n, mode))),
    chords: voiced.flatMap((midis, i) => midis.map((midi) => ({ midi, beat: i * CHORD_BEATS, beats: CHORD_BEATS }))),
    asked: numerals.length <= 3 ? [1] : numerals.slice(1).map((_, i) => i + 1),
    choices: numerals.length <= 3 ? HEARD_CHORDS[mode].slice(1) : HEARD_CHORDS[mode],
  };
}

/** A rhythm counted aloud bar by bar, with a bar line between: "1 2 & 3 | 1". Onsets are beats from the first bar's start. */
export function countBars(onsets: number[], meter: number): string {
  const bars = new Map<number, number[]>();
  for (const t of onsets) {
    const bar = Math.floor(Math.round(t * 2) / 2 / meter);
    bars.set(bar, [...(bars.get(bar) ?? []), t - bar * meter]);
  }
  return [...bars.keys()].sort((a, b) => a - b).map((b) => countRhythm(bars.get(b)!, meter)).join(' | ');
}

function rhythmQuestion(key: string, meter: number, durs: number[]): RhythmQuestion {
  const tonic = scaleMidi(key, 'major', OCTAVE.R, 1)[0];
  const onsets: number[] = [];
  let at = 0;
  for (const d of durs) { onsets.push(at); at += d; }
  return {
    kind: 'rhythm', meter, onsets, counted: countBars(onsets, meter),
    notes: onsets.map((beat, i) => ({ midi: tonic, beat, beats: Math.min(durs[i], 1) })),
  };
}

/** Lower notes of intervals: the usual name of each key, from F3 to E4, so both notes sit around middle C. */
const LOWER_NOTES = ['F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B', 'C', 'Db', 'D', 'Eb', 'E'].map(parseNote);
const LOWEST = 53;
/** A name a beginner reads easily: no double sharps or flats, and no E♯, B♯, C♭ or F♭. */
const plain = (s: Spelled): boolean =>
  Math.abs(s.accidental) <= 1 && !(s.accidental === 1 && (s.letter === 2 || s.letter === 6)) && !(s.accidental === -1 && (s.letter === 0 || s.letter === 3));

/** An interval of `semitones` from `lower` (a note name), played going up or down; `together` adds both at once after. */
export function intervalQuestion(semitones: number, direction: 'up' | 'down', lower: Spelled, together: boolean, choices: number[]): IntervalQuestion {
  const upper = intervalAbove(lower, semitones);
  const low = LOWEST + mod(pcOf(lower) - LOWEST, 12), high = low + semitones;
  const midis: [number, number] = direction === 'up' ? [low, high] : [high, low];
  const names: [string, string] = direction === 'up' ? [noteName(lower), noteName(upper)] : [noteName(upper), noteName(lower)];
  const notes: HeardNote[] = [{ midi: midis[0], beat: 0, beats: 1 }, { midi: midis[1], beat: 1, beats: 2 }];
  if (together) notes.push(...midis.map((midi) => ({ midi, beat: 3 + GAP, beats: 2 })));
  return { kind: 'interval', semitones, direction, midis, names, together, notes, choices };
}

/**
 * A round of intervals: each size about as often as the others and as many going up as down, so always giving one
 * answer scores no better than chance; the lower note is new each time.
 */
export function intervalRound(intervals: number[], together: boolean, rand: () => number): IntervalQuestion[] {
  const n = ROUND_SIZE.interval, choices = [...intervals].sort((a, b) => a - b);
  const sizes = evenly(intervals, n, rand), directions = evenly<'up' | 'down'>(['up', 'down'], n, rand);
  return sizes.map((s, i) => intervalQuestion(s, directions[i], pick(LOWER_NOTES.filter((l) => plain(intervalAbove(l, s))), rand), together, choices));
}

/** `n` of `items` in a random order, each as often as the others give or take one, so no one answer is a safe guess. */
export function evenly<T>(items: T[], n: number, rand: () => number): T[] {
  const order = shuffle(items, rand);
  return shuffle(Array.from({ length: n }, (_, i) => order[i % order.length]), rand);
}

/** A chord of `quality` on `root`, in root position with the root from E3 to D♯4, its notes together for 3 beats. */
export function chordQualityQuestion(root: Spelled, quality: ChordQuality, choices: ChordQuality[]): ChordQualityQuestion {
  const chord = buildChord(root, quality);
  const low = TRIAD_FLOOR + mod(pcOf(root) - TRIAD_FLOOR, 12);
  const midis = chord.tones.map((t) => low + mod(pcOf(t) - pcOf(root), 12));
  return {
    kind: 'chordQuality', quality, symbol: chordSymbol(chord), names: chord.tones.map(noteName), midis,
    notes: midis.map((midi) => ({ midi, beat: 0, beats: 3 })), choices,
  };
}

/** A round of chords to name: each quality about as often as the others, on a new root each time, spelled plainly. */
export function chordQualityRound(qualities: ChordQuality[], rand: () => number): ChordQualityQuestion[] {
  return evenly(qualities, ROUND_SIZE.chordQuality, rand).map((q) =>
    chordQualityQuestion(pick(LOWER_NOTES.filter((r) => buildChord(r, q).tones.every(plain)), rand), q, qualities));
}

const CHANGES: HeardDynamics[] = ['loud', 'soft', 'louder', 'softer', 'suddenlySoft', 'suddenlyLoud'];
/** The dynamics a touch question offers at each level: loud or soft, then (ABRSM Grade 1 on) sudden and gradual changes. */
export const HEARD_DYNAMICS: Record<TouchLevel, HeardDynamics[]> = { 1: ['loud', 'soft'], 2: CHANGES, 3: CHANGES };
export const HEARD_ARTICULATIONS: HeardArticulation[] = ['smooth', 'detached'];
export const HEARD_TEMPOS: HeardTempo[] = ['slower', 'same', 'faster'];
/** Each answer in words, for buttons and feedback. */
export const HEARD_WORD: Record<HeardAnswer, string> = {
  loud: 'loud', soft: 'soft', louder: 'getting louder', softer: 'getting softer', suddenlySoft: 'loud, then suddenly soft', suddenlyLoud: 'soft, then suddenly loud',
  smooth: 'smooth', detached: 'detached',
  slower: 'getting slower', same: 'steady', faster: 'getting faster',
};
/** Key speeds for loud and soft: far enough apart to hear at any volume, as each voice is brighter as well as louder when struck harder. */
const LOUD = 0.9, SOFT = 0.3;
/** Notes in a touch question's tune; a detached note sounds for this share of a beat. */
const TOUCH_NOTES = 8, DETACHED = 0.4;
/**
 * A tune that changes speed keeps the starting tempo for its first notes, so the pulse is heard, then reaches
 * this share of it by the last note: 0.6 (80 bpm down to 48) getting slower, and 1 / 0.6 (up to 133) getting faster.
 */
const STEADY_NOTES = 3, SLOWEST = 0.6;

/** How hard note `i` of `n` is struck for a dynamic: a change little by little runs from the first note to the last; a sudden one comes half way. */
export function heardVelocity(d: HeardDynamics, i: number, n: number): number {
  const t = n > 1 ? i / (n - 1) : 0, late = i >= n / 2;
  switch (d) {
    case 'loud': return LOUD;
    case 'soft': return SOFT;
    case 'louder': return SOFT + (LOUD - SOFT) * t;
    case 'softer': return LOUD - (LOUD - SOFT) * t;
    case 'suddenlySoft': return late ? SOFT : LOUD;
    case 'suddenlyLoud': return late ? LOUD : SOFT;
  }
}

/**
 * How fast note `i` of `n` goes, against the starting tempo: steady for the first notes, then little by little
 * slower or faster, evenly to the last.
 */
export function heardSpeed(t: HeardTempo, i: number, n: number): number {
  if (t === 'same' || i < STEADY_NOTES) return 1;
  const end = t === 'slower' ? SLOWEST : 1 / SLOWEST;
  return 1 + (end - 1) * (i - STEADY_NOTES + 1) / (n - STEADY_NOTES);
}

/** The answers to choose from for one thing a touch question asks. */
export const touchChoices = (q: TouchQuestion, f: TouchFeature): HeardAnswer[] =>
  f === 'dynamics' ? q.dynamicsChoices : f === 'articulation' ? HEARD_ARTICULATIONS : HEARD_TEMPOS;
/** The right answer for one thing a touch question asks. */
export const touchAnswer = (q: TouchQuestion, f: TouchFeature): HeardAnswer => q[f];

/** How a touch question's tune is played, and what is asked about it. */
export type TouchPlaying = Omit<TouchQuestion, 'kind' | 'notes'>;

/**
 * A tune in the key's five-finger position (`degrees`, all quarter notes but the last, a half note), played as
 * `how` says: struck as its dynamics say, smooth notes lasting their whole length and detached ones less than half
 * a beat, each beat longer or shorter as its tempo says.
 */
export function touchQuestion(key: string, how: TouchPlaying, degrees: number[]): TouchQuestion {
  const midis = scaleMidi(key, 'major', OCTAVE.R, 5), n = degrees.length;
  let beat = 0;
  const notes = degrees.map((d, i) => {
    const speed = heardSpeed(how.tempo, i, n), length = (i === n - 1 ? 2 : 1) / speed;
    const note = { midi: midis[d], beat, beats: how.articulation === 'smooth' ? length : DETACHED / speed, velocity: heardVelocity(how.dynamics, i, n) };
    beat += length;
    return note;
  });
  return { kind: 'touch', ...how, notes };
}

/** What each question of a round asks at each level. */
function touchAsks(level: TouchLevel, n: number, rand: () => number): TouchFeature[][] {
  if (level === 2) return Array.from({ length: n }, () => ['dynamics', 'articulation']);
  const first = evenly<TouchFeature>(['dynamics', 'articulation'], n, rand);
  return level === 1 ? first.map((f) => [f]) : first.map((f) => [f, 'tempo']);
}

/**
 * A round of touch questions. Level 1 asks one thing a question, dynamics or articulation, as often as each other;
 * level 2 asks both; level 3 asks one of them, as often as each other, then the tempo (ABRSM Grade 2). Each answer
 * asked about comes as often as the others, so no one answer is a safe guess. Dynamics and articulation that are not
 * asked are played at random, as a piece has both; a tempo not asked stays the same.
 */
export function touchRound(level: TouchLevel, key: string, rand: () => number): TouchQuestion[] {
  const n = ROUND_SIZE.touch, dynamicsChoices = HEARD_DYNAMICS[level], asked = touchAsks(level, n, rand);
  /** Each question's answer for `f`: spread evenly over `choices` where it is asked, `other()` where not. */
  const answers = <T>(f: TouchFeature, choices: T[], other: () => T): T[] => {
    const right = evenly(choices, asked.filter((a) => a.includes(f)).length, rand);
    let k = 0;
    return asked.map((a) => (a.includes(f) ? right[k++] : other()));
  };
  const dynamics = answers('dynamics', dynamicsChoices, () => pick(dynamicsChoices, rand));
  const articulation = answers('articulation', HEARD_ARTICULATIONS, () => pick(HEARD_ARTICULATIONS, rand));
  const tempo = answers<HeardTempo>('tempo', HEARD_TEMPOS, () => 'same');
  return asked.map((a, i) => touchQuestion(
    key, { asked: a, dynamics: dynamics[i], articulation: articulation[i], tempo: tempo[i], dynamicsChoices }, tuneDegrees(TOUCH_NOTES, rand),
  ));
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
    const mode = recipe.mode ?? 'major', [, sub, dominant] = HEARD_CHORDS[mode];
    // As many IVs as Vs in the middle of a cadence, so always giving one answer scores half.
    if (recipe.chords <= 3) {
      const middles = shuffle(Array.from({ length: ROUND_SIZE.cadence }, (_, i) => (i % 2 ? dominant : sub)), rand);
      return middles.map((m) => chordsQuestion(key, chordNumerals(recipe.chords, rand, m, mode), mode));
    }
    return distinct(ROUND_SIZE.progression, () => chordNumerals(recipe.chords, rand, undefined, mode), (n) => n.join())
      .map((n) => chordsQuestion(key, n, mode));
  }
  if (recipe.kind === 'clapBack') {
    return distinct(ROUND_SIZE.rhythm, () => sightRhythm(SIGHT_LEVELS[recipe.level], rand, 2, true), (r) => `${r.meter}:${r.durs.join()}`)
      .map((r) => rhythmQuestion(key, r.meter, r.durs));
  }
  if (recipe.kind === 'hearInterval') return intervalRound(recipe.intervals, !!recipe.together, rand);
  if (recipe.kind === 'hearChordQuality') return chordQualityRound(recipe.qualities, rand);
  if (recipe.kind === 'hearTouch') return touchRound(recipe.level, key, rand);
  return [];
}

/**
 * Everything to play for a question, in beats. The first time: a quality or interval question as it is; a tune after its key
 * chord, then again; a progression twice. Heard again: just the pattern, chord, tune or progression, once.
 */
export function earSound(q: EarQuestion, again = false): HeardNote[] {
  if (q.kind === 'quality' || q.kind === 'interval' || q.kind === 'chordQuality' || q.kind === 'touch') return q.notes;
  const len = (ns: HeardNote[]): number => Math.max(...ns.map((n) => n.beat + n.beats));
  const shift = (ns: HeardNote[], by: number): HeardNote[] => ns.map((n) => ({ ...n, beat: n.beat + by }));
  if (q.kind === 'chords') return again ? q.chords : [...q.chords, ...shift(q.chords, len(q.chords) + GAP)];
  if (q.kind === 'rhythm') return shift(q.notes, q.meter);                      // after a bar of count-in clicks
  if (again) return q.tune;
  const first = len(q.cue) + GAP, second = first + len(q.tune) + GAP;
  return [...q.cue, ...shift(q.tune, first), ...shift(q.tune, second)];
}

/** Clicks to play with `earSound`, in beats: a bar counting in a rhythm, every time it is heard. */
export const earClicks = (q: EarQuestion): number[] => (q.kind === 'rhythm' ? Array.from({ length: q.meter }, (_, i) => i) : []);

/**
 * Taps in beats, from the first tap. The player keeps their own tempo, so the taps are stretched to the rhythm's
 * length, first note to last: what is marked is the rhythm, not the speed.
 */
export function tapBeats(q: RhythmQuestion, times: number[]): number[] {
  if (!times.length) return [];
  const rel = times.map((t) => t - times[0]), span = rel[rel.length - 1], want = q.onsets[q.onsets.length - 1];
  return rel.map((t) => (span > 0 ? (t * want) / span : 0));
}

/** Length of what `earSound` plays, in beats. */
export const soundBeats = (notes: HeardNote[]): number => Math.max(0, ...notes.map((n) => n.beat + n.beats));

/** Notes the player has to give to answer a question by playing: the tune's length; none for a quality question. */
export const notesToAnswer = (q: EarQuestion): number =>
  q.kind === 'tune' ? q.tune.length : q.kind === 'rhythm' ? q.onsets.length : q.kind === 'interval' ? 2 : 0;

/** The interval between the first two notes played, in semitones, up positive; null until two are played. */
export const playedInterval = (played: number[]): number | null => (played.length >= 2 ? played[1] - played[0] : null);

/** How many chords the player names. */
export const chordsToName = (q: ChordsQuestion): number => q.asked.length;

/**
 * Marks for one answer: one for the right quality, or the right interval named or played; for a tune, its notes played back in order (any octave); for a
 * progression, one for each chord named right in its place; for how a tune was played, one for each thing asked.
 */
export function earMarks(q: EarQuestion, a: EarAnswer | null): { right: number; total: number } {
  if (q.kind === 'quality') return { right: a === q.answer ? 1 : 0, total: 1 };
  if (q.kind === 'chordQuality') return { right: a === q.quality ? 1 : 0, total: 1 };
  if (q.kind === 'touch') {
    const said = Array.isArray(a) ? a : [];
    return { right: q.asked.filter((f, i) => said[i] === touchAnswer(q, f)).length, total: q.asked.length };
  }
  if (q.kind === 'interval') {
    // Named, or played from any key: then its size and direction must match.
    const played = Array.isArray(a) ? playedInterval(a.filter((m): m is number => typeof m === 'number')) : null;
    const right = typeof a === 'number' ? a === q.semitones : played === (q.direction === 'up' ? q.semitones : -q.semitones);
    return { right: right ? 1 : 0, total: 1 };
  }
  if (q.kind === 'chords') {
    const named = Array.isArray(a) ? a : [];
    return { right: q.asked.filter((at, i) => named[i] === q.numerals[at]).length, total: chordsToName(q) };
  }
  if (q.kind === 'rhythm') {
    const taps = Array.isArray(a) ? a.filter((t): t is number => typeof t === 'number') : [];
    const r = rhythmScore(q.onsets, tapBeats(q, taps), RHYTHM_TOLERANCE);
    return { right: taps.length ? r.matched : 0, total: Math.max(q.onsets.length, taps.length) };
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
