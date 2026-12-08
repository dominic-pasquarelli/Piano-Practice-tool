import { type Exercise, type ExpectedNote, type Expression, type Step, type TimeSignature, type VoiceNote, beatStarts, stepsFromVoices } from '@ppt/exercise-engine';
import { type Finger, type Hand, arpeggioFingering, chordFingering, fiveFingerFingering, scaleFingering, twoOctaveFingering } from '@ppt/fingering';
import {
  type ChordQuality, type DiatonicChord, type ScaleType, type Spelled, CHORD_NAME, INVERSION_LABEL, buildChord, chordFromNumeral, chordSymbol, closeVoicing, closestVoicing,
  diatonicChords, intervalOf, intervalsText, keyLandmark, keySignature, mod, noteName, parseNote, pcOf, pcOfName, scaleMidi, scaleNotes, spellMidi,
} from '@ppt/theory';
import { seeded } from './random';
import { type PartNote, SIGHT_LEVELS, type SightLevelId, type TuneMarks, sightTune } from './sightReading';
import { TOUCH_TEXT, type TouchPattern, touchMarks } from './touchDrills';
import { pieceById } from './pieceCatalog';
import { pieceMusic } from './pieces';
import type { TrackId } from './tracks';

/** Which hand(s) play: left, right or both. */
export type HandChoice = 'L' | 'R' | 'B';
export const HAND_LABEL: Record<HandChoice, string> = { L: 'Left hand', R: 'Right hand', B: 'Both hands' };

/** A compact, key-agnostic description of a drill. `expand` turns it into concrete steps. */
/** The levels of the hearing drill "How was it played?": ABRSM's aural test D at Initial, Grade 1 and Grade 2. */
export type TouchLevel = 1 | 2 | 3;

export type Recipe =
  /** Orientation: the five-finger position played in a mixed order, prompted by finger number. */
  | { kind: 'fingerNumbers' }
  /** Orientation: the notes of the key in a mixed order, prompted by name (best with `recall`). */
  | { kind: 'findNotes' }
  /** Orientation: the tonic in every octave of the keyboard, low to high. */
  | { kind: 'octaves' }
  | { kind: 'fiveFinger'; quality: 'major' | 'minor'; direction: 'up' | 'upDown' }
  | { kind: 'scale'; direction: 'up' | 'upDown'; quality?: 'major' | 'harmonicMinor'; octaves?: 1 | 2 }
  /** The key's triad, root position, broken up and down through one or two octaves: root, third, fifth, root. */
  | { kind: 'arpeggio'; quality: 'major' | 'minor'; octaves?: 1 | 2 }
  | { kind: 'triadInversions'; numeral: string }
  /** A triad broken: its lowest, middle, top and middle notes, in root position, then each inversion, then root position an octave up. */
  | { kind: 'brokenTriad'; numeral: string }
  /**
   * Several kinds of chord on the key note, in root position, in the order given: each a half step lower in one note
   * than the last (C+ C Cm C°), so the kinds are learnt by how they differ.
   */
  | { kind: 'chordKinds'; qualities: ChordQuality[]; back?: boolean }
  /** The chords of the key, I to vii° and I again an octave up; in root position, or all in one inversion. */
  | { kind: 'diatonic'; sevenths?: boolean; inversion?: 1 | 2 }
  /** Chords by numeral, with closest voicings. */
  | { kind: 'progression'; numerals: string[]; bass?: boolean; mode?: Mode }
  /**
   * Left hand alone: the root of each chord; root and fifth; root and octave; broken (root, fifth, octave, fifth);
   * or shells for seventh chords (root with the seventh or the third, alternating so the top note moves little).
   */
  | { kind: 'bassLine'; numerals: string[]; pattern: BassPattern; mode?: Mode }
  /** Both hands: the left hand plays each chord's root while the right hand plays its chord tones, one a beat. */
  | { kind: 'bassAndTones'; numerals: string[]; mode?: Mode }
  /**
   * Listening: the app plays a major or minor five-finger pattern on the tonic, or a major or minor triad of the
   * key, and the player says which. The questions are built by `earRound` (listening.ts).
   */
  | { kind: 'hearQuality'; of: 'five' | 'triad' }
  /** Listening: the app plays the key chord, then a tune of `notes` notes in the five-finger position twice; the player plays it back. */
  | { kind: 'playBack'; notes: number }
  /**
   * Listening: the app plays `chords` chords from I, IV and V in keyboard style, twice, starting on I; the player
   * names the others. Three chords: I – IV – I or I – V – I.
   */
  | { kind: 'hearChords'; chords: number; mode?: Mode }
  /**
   * Sight-reading: a new tune every run, read from the staff (sightReading.ts), at a level: one hand in the
   * five-finger position, then both hands, then past the position. The tune comes from the `variant` passed to
   * `expand`. In minor it is in the key's parallel minor.
   */
  | { kind: 'sightRead'; level: SightLevelId; mode?: Mode }
  /**
   * Listening: the app counts in a bar, then plays a rhythm of two bars on one note; the player taps it back on
   * any key. Rhythms are those of sight-reading at `level`.
   */
  | { kind: 'clapBack'; level: SightLevelId }
  /**
   * Listening: the app plays two notes one after the other, going up or down, and with `together` then both at once;
   * the player names the interval from `intervals` (sizes in semitones). As the RCM's ear tests, level by level.
   */
  | { kind: 'hearInterval'; intervals: number[]; together?: boolean }
  /** Listening: the app plays a chord once, its notes together in root position; the player names its quality. */
  | { kind: 'hearChordQuality'; qualities: ChordQuality[] }
  /**
   * Listening: the app plays a short tune, and the player says how it was played, as ABRSM's aural test D asks:
   * level 1 asks one thing (loud or soft, or smooth or detached), level 2 both (with gradual and sudden changes of
   * loudness). The questions are built by `touchRound` (listening.ts).
   */
  | { kind: 'hearTouch'; level: TouchLevel }
  /** A piece to learn (pieceCatalog.ts), opened when its stage's test is passed: never part of a session or a test. */
  | { kind: 'piece'; piece: string; mode: Mode };

/**
 * Key mode of a recipe built from Roman numerals. 'minor' plays it in the key's parallel minor (D♭ → C♯ minor),
 * where a capital V is the major dominant.
 */
export type Mode = 'major' | 'minor';
/**
 * Chords heard in the chord listening drills: the primary triads, the key chord first and the dominant last.
 * Minor takes its dominant from harmonic minor, as the minor progressions do.
 */
export const HEARD_CHORDS: Record<Mode, string[]> = { major: ['I', 'IV', 'V'], minor: ['i', 'iv', 'V'] };

/** The mode a recipe's numerals are read in: only numeral recipes can be minor. */
export const modeOf = (recipe: Recipe): Mode => ('mode' in recipe && recipe.mode) || 'major';
/**
 * Played in the key's parallel minor: minor scales and drills in minor mode. Stage 1's minor five-finger pattern is
 * not: it is the major pattern with a lowered third, learned beside the major one in the same key.
 */
export const inMinorKey = (t: { recipe: Recipe }): boolean =>
  modeOf(t.recipe) === 'minor' || (t.recipe.kind === 'scale' && t.recipe.quality === 'harmonicMinor') || (t.recipe.kind === 'arpeggio' && t.recipe.quality === 'minor');

export type BassPattern = 'root' | 'rootFifth' | 'octave' | 'broken' | 'shell' | 'shellTenth';

export interface DrillTemplate {
  id: string;
  stage: number;
  title: string;
  recipe: Recipe;
  /** Hand choices this drill supports, in the order they unlock. */
  hands: HandChoice[];
  /** Drills that must be solid (in the first key) before this one unlocks. Default: the drill before it in curriculum order. */
  requires?: string[];
  /** Always played from the name alone: keys, staff and waterfall stay hidden, as in Recall mode. */
  recall?: boolean;
  /** Keys the drill exists in, in unlock order, when not all twelve: a rhythm is the same in every key. */
  keys?: string[];
  /** Played with marks for how (`touchMarks`): a touch drill, judged from the keys like marked sight-reading. */
  touch?: TouchPattern;
  /** The track it is drawn in on the skill tree, where it differs from the one its recipe gives (see `trackOf`). */
  track?: TrackId;
}

/** A listening drill: the app plays and the player answers by ear. It has no steps to follow (see `expand`). */
const LISTENING_KINDS: Recipe['kind'][] = ['hearQuality', 'playBack', 'hearChords', 'clapBack', 'hearInterval', 'hearChordQuality', 'hearTouch'];
export const isListening = (t: DrillTemplate): boolean => LISTENING_KINDS.includes(t.recipe.kind);
/** A new tune every run, read from the staff: never the same twice, so it is never played from lit keys or memory. */
export const isSightReading = (t: DrillTemplate): boolean => t.recipe.kind === 'sightRead';
/** A piece to learn, not a drill: a reward, kept out of sessions and the skill map. */
export const isPiece = (t: DrillTemplate): boolean => t.recipe.kind === 'piece';
/**
 * Drills unlock along lines that run side by side: playing, listening, sight-reading and touch. A drill with no
 * `requires` follows the drill before it on its own line.
 */
export type DrillLine = 'play' | 'ear' | 'sight' | 'touch';
export const lineOf = (t: DrillTemplate): DrillLine => (isListening(t) ? 'ear' : isSightReading(t) ? 'sight' : t.touch ? 'touch' : 'play');
/** Answered by naming what was heard, not with the keys: the hand means nothing, and is left out of its name. */
export const handFree = (t: DrillTemplate): boolean => (['hearQuality', 'hearChords', 'clapBack', 'hearInterval', 'hearChordQuality', 'hearTouch'] as Recipe['kind'][]).includes(t.recipe.kind);

/** Key of progress tracking for one drill in one key for one hand, e.g. "scale.up.G.R". */
export const skillId = (drill: string, key: string, hand: HandChoice): string => `${drill}.${key}.${hand}`;

/** Octave of the tonic for single-line drills, and the pitch chords are voiced around. */
const OCTAVE: Record<Hand, number> = { L: 3, R: 4 };
/**
 * In sight-reading, the highest key note (E3) the left hand's position starts from: higher keys go an octave down, so
 * the left hand's key note is from F2 to E3 and its part, or its tune up to the octave, stays in the bass staff, as
 * printed pieces keep it. Other drills keep the left hand from C3 up.
 */
const READING_LEFT_TOP = 52;
const CENTRE: Record<Hand, number> = { L: 52, R: 64 };
const handsOf = (h: HandChoice): Hand[] => (h === 'B' ? ['L', 'R'] : [h]);

const note = (midi: number, hand: Hand, finger: Finger, ctx: Spelled[]): ExpectedNote => ({ midi, hand, finger, spelling: spellMidi(midi, ctx) });

function upDown<T>(items: T[], direction: 'up' | 'upDown'): T[] {
  return direction === 'up' ? items : [...items, ...items.slice(0, -1).reverse()];
}

/** Minor drills on these keys use the enharmonic tonic that is easier to read (C♯ minor, not D♭ minor). */
const MINOR_TONIC: Record<string, string> = { Db: 'C#', Ab: 'G#' };
/** Tonic of the parallel minor of a major key, as minor drills and jams spell it. */
export const minorTonic = (key: string): string => MINOR_TONIC[key] ?? key;

/** The scale a drill is in, and its tonic: the key itself, or its parallel minor. */
function scaleOf(recipe: Recipe, key: string): { scale: ScaleType; tonic: string } {
  // Minor progressions are spelled against harmonic minor, so the dominant's raised seventh (B♯ in C♯ minor) is in the context.
  const scale: ScaleType = recipe.kind === 'fiveFinger' ? recipe.quality
    : recipe.kind === 'scale' ? recipe.quality ?? 'major'
    : recipe.kind === 'arpeggio' ? (recipe.quality === 'minor' ? 'harmonicMinor' : 'major')
    : modeOf(recipe) === 'minor' ? 'harmonicMinor'
    : 'major';
  return { scale, tonic: scale === 'major' ? key : minorTonic(key) };
}

/** Where left-hand bass notes sit: root between F2 and E3. */
const BASS_FLOOR = 41;

/** A melodic line played by one or both hands in parallel octaves, each hand starting in `octave(hand)`. */
function lineSteps(
  key: string, mode: ScaleType, count: number, fingers: (h: Hand) => Finger[], hand: HandChoice, direction: 'up' | 'upDown', ctx: Spelled[],
  octave: (h: Hand) => number = (h) => OCTAVE[h],
): Step[] {
  const hs = handsOf(hand);
  const lines = hs.map((h) => ({ h, midis: scaleMidi(key, mode, octave(h), count), f: fingers(h) }));
  const idx = upDown(Array.from({ length: count }, (_, i) => i), direction);
  return idx.map((i) => {
    const expect = lines.map((l) => note(l.midis[i], l.h, l.f[i], ctx));
    return { expect, dur: 1, label: noteName(expect[0].spelling), roman: String((i % 7) + 1), detail: `Scale degree ${(i % 7) + 1}` };
  });
}

/** The kinds a chordKinds drill plays, in order: with `back`, back up through them to the first. */
const chordKindsOrder = (r: Extract<Recipe, { kind: 'chordKinds' }>): ChordQuality[] =>
  (r.back ? [...r.qualities, ...r.qualities.slice(0, -1).reverse()] : r.qualities);

/** Spelling context for a chord's notes: its own tones first, so borrowed chords (V in minor) are spelled as the chord. */
const chordContext = (chord: DiatonicChord, ctx: Spelled[]): Spelled[] => [...chord.tones, ...ctx];

function chordStep(chord: DiatonicChord, voicing: { midis: number[]; inversion: number }, hand: Hand, ctx: Spelled[], dur = 2): Step {
  const fingers = chordFingering(hand, voicing.inversion, voicing.midis.length, voicing.midis);
  const spell = chordContext(chord, ctx);
  return {
    expect: voicing.midis.map((m, i) => note(m, hand, fingers[i], spell)),
    dur,
    label: chordSymbol(chord, voicing.inversion),
    roman: chord.numeral,
    detail: `${chord.numeral} · ${INVERSION_LABEL[voicing.inversion]}`,
  };
}

const BASS_PATTERN: Record<BassPattern, { title: string; what: string }> = {
  root: { title: 'Bass roots', what: 'the root of each chord' },
  rootFifth: { title: 'Root and fifth', what: 'root and fifth together' },
  octave: { title: 'Root and octave', what: 'root and octave together' },
  broken: { title: 'Broken chords', what: 'root, fifth, octave, fifth' },
  shell: { title: 'Shells', what: 'root with the seventh or third' },
  shellTenth: { title: 'Shells with tenths', what: 'root with the seventh, or with the third an octave up' },
};

/** Orientation drills: fingers in a mixed order, and scale degrees in a mixed order (0 = tonic, 7 = tonic above). */
const FINGER_ORDER: Finger[] = [1, 3, 5, 2, 4, 1, 5, 3, 2, 4];
const FIND_ORDER = [0, 4, 2, 5, 1, 3, 6, 7];
/** Lowest and highest keys of the 49-key range drills are written for. */
const KEYS_LO = 36, KEYS_HI = 84;
/** Right-hand chord tones per chord in `bassAndTones`: low, middle, high, middle of the voicing. */
const TONE_PATTERN = [0, 1, 2, 1];

/** Lowest tonic of a two-octave scale, so that it fits the 49 keys: right hand from C4 or the octave below, left hand from C2. */
function twoOctaveStart(tonicPc: number, hand: Hand): number {
  return hand === 'L' ? KEYS_LO + tonicPc : tonicPc === 0 ? 60 : 48 + tonicPc;
}

/** Where left-hand shells start: the first top note is placed nearest A3; with tenths, nearest C♯4, so the low roots stay on the keyboard. */
const SHELL_START = 57, SHELL_TENTH_START = 61;

/** An arpeggio note's place in the chord. */
const ARPEGGIO_DEGREE = ['Root', 'Third', 'Fifth'];
/** The tonic's key in an octave, as a scale played there starts: `scaleMidi`'s first note. */
const midiOfTonic = (tonic: string, octave: number): number => scaleMidi(tonic, 'major', octave, 1)[0];

/** Octave name of a midi note, e.g. 60 → 4. */
const octaveOf = (midi: number): number => Math.floor(midi / 12) - 1;

/** The hearing drill "How was it played?" at each level. */
const HEAR_TOUCH: Record<TouchLevel, { title: string; what: string }> = {
  1: { title: 'Loud or soft? Smooth or detached?', what: 'say one thing about how a tune was played' },
  2: { title: 'How loud, and smooth or detached?', what: 'say how loud a tune was, or how its loudness changed, and how its notes joined' },
  3: { title: 'Getting slower or faster?', what: 'say how loud a tune was or how its notes joined, then whether it got slower or faster' },
};

/**
 * A drill's title and subtitle (`what`) in a key. Every drill's title differs from every other's in the same key, so a
 * skill is told apart by its title alone, as the stats, the skill map and a stage test's items from memory show it.
 */
function describe(recipe: Recipe, key: string): { title: string; what: string; kind: Exercise['kind'] } {
  const { tonic } = scaleOf(recipe, key);
  const k = noteName(scaleNotes(tonic)[0]);
  const mode = modeOf(recipe);
  const prog = (numerals: string[]): string => `${numerals.join(' – ')} in ${k} ${mode}`;
  switch (recipe.kind) {
    case 'fingerNumbers': return { title: `Finger numbers in ${k} position`, what: 'play the finger the prompt names', kind: 'sequence' };
    case 'findNotes': return { title: `Find the notes of ${k} major`, what: 'find each note from its name', kind: 'sequence' };
    case 'octaves': return { title: `Every ${k} on the keyboard`, what: 'low to high, one in each octave', kind: 'sequence' };
    case 'fiveFinger': return { title: `${k} ${recipe.quality} five-finger pattern`, what: recipe.direction === 'up' ? 'up' : 'up and down', kind: 'sequence' };
    case 'scale': {
      const name = `${k} ${recipe.quality === 'harmonicMinor' ? 'harmonic minor' : 'major'} scale`, way = recipe.direction === 'up' ? 'up' : 'up and down';
      return recipe.octaves === 2
        ? { title: `${name}, two octaves${recipe.direction === 'up' ? ' up' : ''}`, what: `two octaves ${way}`, kind: 'sequence' }
        : { title: `${name}, ${way}`, what: 'one octave', kind: 'sequence' };
    }
    case 'arpeggio': return recipe.octaves === 2
      ? { title: `${k} ${recipe.quality} arpeggio, two octaves`, what: 'root position, two octaves up and down', kind: 'sequence' }
      : { title: `${k} ${recipe.quality} arpeggio`, what: 'root position, one octave up and down', kind: 'sequence' };
    case 'chordKinds': return {
      title: chordKindsOrder(recipe).map((q) => chordSymbol(buildChord(parseNote(key), q))).join(' – '),
      what: recipe.back ? 'one note a half step lower, then back, root position' : 'one note a half step lower each time, root position',
      kind: 'chords',
    };
    case 'triadInversions': return { title: `${chordSymbol(chordFromNumeral(key, recipe.numeral))} triad inversions`, what: 'root position, first, second, root', kind: 'chords' };
    case 'brokenTriad': return {
      title: `${chordSymbol(chordFromNumeral(key, recipe.numeral))} broken triad`, what: 'low, middle, top, middle: root position, first, second, root', kind: 'sequence',
    };
    case 'diatonic': return recipe.sevenths
      ? { title: `Seventh chords of ${k} major`, what: 'Imaj7 to viiø7 in root position, then Imaj7', kind: 'chords' }
      : recipe.inversion
        ? { title: `Chords of ${k} major in ${INVERSION_LABEL[recipe.inversion]}`, what: `I to vii° and I again, each in ${INVERSION_LABEL[recipe.inversion]}`, kind: 'chords' }
        : { title: `Chords of ${k} major`, what: 'I to vii° in root position', kind: 'chords' };
    case 'progression': return recipe.bass
      ? { title: `${prog(recipe.numerals)}, with bass`, what: 'bass note + closest voicings', kind: 'chords' }
      : { title: prog(recipe.numerals), what: 'closest voicings', kind: 'chords' };
    case 'bassLine': return {
      title: `${BASS_PATTERN[recipe.pattern].title}: ${prog(recipe.numerals)}`,
      what: BASS_PATTERN[recipe.pattern].what,
      kind: recipe.pattern === 'broken' ? 'sequence' : 'chords',
    };
    case 'bassAndTones': return { title: `Bass and chord tones: ${prog(recipe.numerals)}`, what: 'left-hand root, right-hand chord tones', kind: 'sequence' };
    case 'hearQuality': return recipe.of === 'five'
      ? { title: `Major or minor? Five-finger patterns on ${k}`, what: 'say major or minor', kind: 'sequence' }
      : { title: `Major or minor? Triads in ${k} major`, what: 'say major or minor', kind: 'sequence' };
    case 'playBack': return { title: `Play it back in ${k} major, ${recipe.notes} notes`, what: 'by ear, heard twice', kind: 'sequence' };
    case 'hearChords': {
      const [home, sub, dominant] = HEARD_CHORDS[mode];
      return recipe.chords <= 3
        ? { title: `${home} – ${sub} – ${home} or ${home} – ${dominant} – ${home}? In ${k} ${mode}`, what: 'name the middle chord, heard twice', kind: 'chords' }
        : { title: `Which chords? ${recipe.chords} chords in ${k} ${mode}`, what: `name them from ${home}, ${sub} and ${dominant}, heard twice`, kind: 'chords' };
    }
    case 'clapBack': return {
      title: recipe.level === 1 ? 'Clap back a rhythm' : 'Clap back a rhythm with eighth notes',
      what: 'tap two bars back on any key',
      kind: 'sequence',
    };
    case 'hearInterval': return {
      title: recipe.intervals.length === 2 && intervalsText(recipe.intervals).endsWith('s')
        ? `Minor or major ${intervalOf(recipe.intervals[0]).number}?` : `Which interval? ${intervalsText(recipe.intervals)}`,
      what: recipe.together ? 'name it, heard one note after the other, then together' : 'name it, heard going up or down',
      kind: 'sequence',
    };
    case 'hearChordQuality': {
      const names = recipe.qualities.map((q) => CHORD_NAME[q]);
      const list = `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
      return {
        title: names.every((n) => n.endsWith('7th')) ? 'Which seventh chord?' : names.length > 4 ? 'Which kind of chord?' : `${list[0].toUpperCase()}${list.slice(1)}?`,
        what: 'name it, heard once with its notes together',
        kind: 'sequence',
      };
    }
    case 'hearTouch': return { ...HEAR_TOUCH[recipe.level], kind: 'sequence' };
    case 'sightRead': return { title: `Sight-reading in ${k} ${mode}: ${SIGHT_NAME[recipe.level]}`, what: SIGHT_WHAT[recipe.level], kind: 'sequence' };
    case 'piece': {
      const p = pieceById(recipe.piece);
      if (!p) return { title: recipe.piece, what: 'a piece', kind: 'sequence' };
      return { title: p.title, what: `${p.composer}${p.arranged ? `, ${p.arranged}` : ''} · ${p.bpm} bpm`, kind: 'sequence' };
    }
  }
}

/** A tune's marks (by note) on its steps: `at` is when each of the tune's notes starts, `handOf` which hand plays it. */
function expressionOf(marks: TuneMarks, steps: Step[], at: number[], handOf: (note: number) => Hand): Expression {
  const starts = beatStarts(steps.map((s) => s.dur));
  const stepOf = (note: number): number => starts.findIndex((t) => Math.abs(t - at[note]) < 1e-9);
  const onNote = (n: number): { hand: Hand; step: number } => ({ hand: handOf(n), step: stepOf(n) });
  const span = (from: number, to: number): { hand: Hand; from: number; to: number } => ({ hand: handOf(from), from: stepOf(from), to: stepOf(to) });
  return {
    dynamics: marks.dynamics.map((d) => ({ step: stepOf(d.note), mark: d.mark })),
    slurs: marks.slurs.map((s) => span(s.from, s.to)),
    staccato: marks.staccato.map(onNote),
    hairpins: marks.hairpins.map((h) => ({ ...span(h.from, h.to), kind: h.kind })),
    accents: marks.accents.map(onNote),
  };
}

/** Each sight-reading level in a few words, for the drill's title. */
const SIGHT_NAME: Record<SightLevelId, string> = {
  1: 'five-finger tunes',
  2: 'tunes with rhythm',
  3: 'tunes between the hands',
  4: 'wider tunes between the hands',
  5: 'hands together',
  6: 'eight bars',
  7: 'eight bars and 6/8',
};

/** What each sight-reading level asks, for the drill's subtitle. */
const SIGHT_WHAT: Record<SightLevelId, string> = {
  1: 'a new tune each time, read from the staff',
  2: 'a new tune each time, with rhythms',
  3: 'a new tune each time, passed between the hands',
  4: 'a new tune each time, between the hands and past five notes',
  5: 'a new tune each time, hands together',
  6: 'a new piece each time: eight bars, hands together, the tune in either hand',
  7: 'a new piece each time: eight bars, the tune in either hand, in 6/8 too',
};

/** Title and subtitle of a drill in a key for a hand, without building its steps. */
export function describeSkill(template: DrillTemplate, key: string, hand: HandChoice): { title: string; subtitle: string } {
  const d = describe(template.recipe, key), touch = template.touch && TOUCH_TEXT[template.touch];
  return {
    title: touch ? `${d.title}, ${touch.name}` : d.title,
    subtitle: `${handFree(template) ? 'By ear' : HAND_LABEL[hand]} · ${touch ? `${d.what}, ${touch.what}` : d.what}`,
  };
}

export interface ExpandOptions {
  /** Which of a drill's many versions: sight-reading builds its tune from it. Other drills ignore it. */
  variant?: number;
  /** Keys on the player's keyboard: a piece too wide for it is played with its bars for a smaller one. 49 if not given. */
  keys?: number;
}

/** Turn a template into a concrete exercise in a key, for a hand choice. */
export function expand(template: DrillTemplate, key: string, hand: HandChoice, opts: ExpandOptions = {}): Exercise {
  const { recipe } = template;
  const { scale, tonic } = scaleOf(recipe, key);
  const ctx = scaleNotes(tonic, scale);
  const d = describe(recipe, key);
  let steps: Step[];
  let time: TimeSignature | undefined;
  let expression: Expression | undefined;
  let target: number | undefined, pickup = 0;
  let clefs: Exercise['clefs'], clefChanges: Exercise['clefChanges'];

  switch (recipe.kind) {
    case 'fingerNumbers': {
      const h: Hand = hand === 'L' ? 'L' : 'R';
      const midis = scaleMidi(tonic, 'major', OCTAVE[h], 5), fingers = fiveFingerFingering(h);
      steps = FINGER_ORDER.map((f) => {
        const m = midis[fingers.indexOf(f)];
        return { expect: [note(m, h, f, ctx)], dur: 1, label: String(f), roman: noteName(spellMidi(m, ctx)), detail: `Finger ${f}` };
      });
      break;
    }
    case 'findNotes': {
      const midis = scaleMidi(tonic, 'major', OCTAVE.R, 8);
      steps = FIND_ORDER.map((i) => {
        const sp = spellMidi(midis[i], ctx);
        const where = keyLandmark(sp);
        return { expect: [note(midis[i], 'R', 2, ctx)], dur: 1, label: noteName(sp), roman: String((i % 7) + 1), detail: i === 7 ? `The tonic, an octave up: ${where}` : `Degree ${i + 1}: ${where}` };
      });
      break;
    }
    case 'octaves': {
      const pc = pcOfName(tonic);
      const midis: number[] = [];
      for (let m = KEYS_LO + mod(pc - KEYS_LO, 12); m <= KEYS_HI; m += 12) midis.push(m);
      steps = midis.map((m) => {
        const name = `${noteName(spellMidi(m, ctx))}${octaveOf(m)}`;
        return { expect: [note(m, m < 60 ? 'L' : 'R', 2, ctx)], dur: 1, label: name, roman: m === 60 ? 'mid' : '·', detail: m === 60 ? 'Middle C' : `Octave ${octaveOf(m)}` };
      });
      break;
    }
    case 'fiveFinger':
      steps = lineSteps(tonic, scale, 5, fiveFingerFingering, hand, recipe.direction, ctx);
      break;
    case 'scale': {
      const kind = recipe.quality ?? 'major';
      const one = (h: Hand): Finger[] => scaleFingering(kind, pcOfName(tonic), h)!;
      steps = recipe.octaves === 2
        ? lineSteps(tonic, scale, 15, (h) => twoOctaveFingering(one(h), h), hand, recipe.direction, ctx, (h) => octaveOf(twoOctaveStart(pcOfName(tonic), h)))
        : lineSteps(tonic, scale, 8, one, hand, recipe.direction, ctx);
      break;
    }
    case 'arpeggio': {
      // From the scale's start (two octaves: where a two-octave scale starts, to fit the 49 keys), up and down.
      const chord = buildChord(parseNote(tonic), recipe.quality), spell = [...chord.tones, ...ctx], pc = pcOfName(tonic);
      const octaves = recipe.octaves ?? 1, count = 3 * octaves + 1;
      const steps3 = [0, mod(pcOf(chord.tones[1]) - pc, 12), mod(pcOf(chord.tones[2]) - pc, 12)];
      const lines = handsOf(hand).map((h) => {
        const root = octaves === 2 ? twoOctaveStart(pc, h) : midiOfTonic(tonic, OCTAVE[h]), f = arpeggioFingering(recipe.quality, pc, h, octaves);
        return Array.from({ length: count }, (_, i) => note(root + 12 * Math.floor(i / 3) + steps3[i % 3], h, f[i], spell));
      });
      steps = upDown(Array.from({ length: count }, (_, i) => i), 'upDown').map((i) => ({
        expect: lines.map((l) => l[i]), dur: 1, label: noteName(lines[0][i].spelling), roman: ['1', '3', '5'][i % 3], detail: ARPEGGIO_DEGREE[i % 3],
      }));
      break;
    }
    // Each kind on the key note, root position, around the hand's centre (C4 for the right hand, C3 for the left).
    case 'chordKinds': {
      const root = parseNote(tonic);
      steps = chordKindsOrder(recipe).map((quality): Step => {
        const chord = buildChord(root, quality), spell = [...chord.tones, ...ctx];
        const perHand = handsOf(hand).map((h) => {
          const floor = CENTRE[h] - 12, low = floor + mod(pcOf(root) - floor, 12);
          const midis = chord.tones.map((t) => low + mod(pcOf(t) - pcOf(root), 12));
          const fingers = chordFingering(h, 0, midis.length, midis);
          return midis.map((m, i) => note(m, h, fingers[i], spell));
        });
        return { expect: perHand.flat(), dur: 2, label: chordSymbol(chord), detail: `${CHORD_NAME[quality]} · root position` };
      });
      break;
    }
    case 'triadInversions': {
      const chord = chordFromNumeral(key, recipe.numeral);
      const pcs = chord.tones.map(pcOf);
      steps = [0, 1, 2, 3].map((n) => {
        const perHand = handsOf(hand).map((h) => {
          const floor = CENTRE[h] - 12;
          const root = floor + mod(pcs[0] - floor, 12);
          return chordStep(chord, closeVoicing(pcs, n % 3, root + (n === 3 ? 12 : 0)), h, ctx);
        });
        return { ...perHand[0], expect: perHand.flatMap((s) => s.expect) };
      });
      break;
    }
    case 'brokenTriad': {
      // The positions of triadInversions, each broken into low, middle, top, middle; ending on the low note, held.
      const chord = chordFromNumeral(key, recipe.numeral);
      const pcs = chord.tones.map(pcOf), spell = chordContext(chord, ctx);
      const lines = handsOf(hand).map((h) => {
        const floor = CENTRE[h] - 12, root = floor + mod(pcs[0] - floor, 12);
        return [0, 1, 2, 3].flatMap((n) => {
          const v = closeVoicing(pcs, n % 3, root + (n === 3 ? 12 : 0)), f = chordFingering(h, n % 3);
          return [0, 1, 2, 1].map((i) => ({ n, note: note(v.midis[i], h, f[i], spell) }));
        });
      });
      const last = lines.map((l) => l[l.length - 4]);                  // the low note of root position, an octave up
      steps = [...lines[0].map((_, i) => lines.map((l) => l[i])), last].map((at, i, all) => ({
        expect: at.map((x) => x.note), dur: i === all.length - 1 ? 2 : 1, label: noteName(at[0].note.spelling), detail: `${chordSymbol(chord, at[0].n % 3)} · ${INVERSION_LABEL[at[0].n % 3]}`,
      }));
      break;
    }
    case 'diatonic': {
      // Triads end on I an octave up; sevenths return to the first I, since an octave up would leave the 49-key range.
      // In an inversion, the first chord's lowest note is in the octave where root position's root would be, so the
      // chords climb no higher than root position's do.
      const chords = diatonicChords(key, 'major', !!recipe.sevenths);
      const lift = recipe.sevenths ? 0 : 12, inversion = recipe.inversion ?? 0;
      steps = [...chords, chords[0]].map((chord, n) => {
        const perHand = handsOf(hand).map((h) => {
          const floor = CENTRE[h] - 12;
          const tonicMidi = floor + mod(pcOf(chords[0].root) - floor, 12);
          const first = chords[0].tones.map(pcOf), shift = closeVoicing(first, inversion, floor).midis[0] - closeVoicing(first, inversion, tonicMidi).midis[0];
          const v = closeVoicing(chord.tones.map(pcOf), inversion, tonicMidi + mod(pcOf(chord.root) - tonicMidi, 12) + (n === 7 ? lift : 0));
          return chordStep(chord, { ...v, midis: v.midis.map((m) => m + shift) }, h, ctx);
        });
        return { ...perHand[0], expect: perHand.flatMap((s) => s.expect) };
      });
      break;
    }
    case 'progression': {
      const chordHands: Hand[] = recipe.bass ? ['R'] : handsOf(hand);
      const prev: Partial<Record<Hand, number[]>> = {};
      steps = recipe.numerals.map((numeral) => {
        const chord = chordFromNumeral(tonic, numeral, modeOf(recipe));
        const pcs = chord.tones.map(pcOf);
        const perHand = chordHands.map((h) => {
          const v = closestVoicing(pcs, prev[h] ?? CENTRE[h]);
          prev[h] = v.midis;
          return chordStep(chord, v, h, ctx);
        });
        const expect = perHand.flatMap((s) => s.expect);
        if (recipe.bass) {
          const bass = 41 + mod(pcs[0] - 41, 12);             // root between F2 and E3
          expect.unshift(note(bass, 'L', 5, chordContext(chord, ctx)));
        }
        return { ...perHand[0], expect };
      });
      break;
    }
    case 'bassLine': {
      let shellIndex = 0, shellTop = recipe.pattern === 'shellTenth' ? SHELL_TENTH_START : SHELL_START;
      steps = recipe.numerals.flatMap((numeral): Step[] => {
        const chord = chordFromNumeral(tonic, numeral, modeOf(recipe));
        const spell = chordContext(chord, ctx);
        const L = (m: number, f: Finger): ExpectedNote => note(m, 'L', f, spell);
        const root = BASS_FLOOR + mod(pcOf(chord.root) - BASS_FLOOR, 12);
        const fifth = root + mod(pcOf(chord.tones[2]) - pcOf(chord.root), 12);
        const symbol = chordSymbol(chord);
        if (recipe.pattern === 'root') return [{ expect: [L(root, 5)], dur: 2, label: symbol, roman: numeral, detail: `${numeral} · root` }];
        if (recipe.pattern === 'rootFifth') return [{ expect: [L(root, 5), L(fifth, 1)], dur: 2, label: symbol, roman: numeral, detail: `${numeral} · root and fifth` }];
        if (recipe.pattern === 'octave') return [{ expect: [L(root, 5), L(root + 12, 1)], dur: 2, label: symbol, roman: numeral, detail: `${numeral} · root and octave` }];
        if (recipe.pattern === 'shell' || recipe.pattern === 'shellTenth') {
          // Alternate root + seventh and root + third; the top note is placed nearest the previous top note.
          // With tenths, the root under a third goes down an octave: a fuller bass, and a stretch.
          const pcs = chord.tones.map(pcOf), useSeventh = shellIndex++ % 2 === 0 && pcs.length > 3;
          const tenth = recipe.pattern === 'shellTenth' && !useSeventh;
          const topPc = useSeventh ? pcs[3] : pcs[1];
          const top = shellTop + mod(topPc - shellTop + 6, 12) - 6;
          shellTop = top;
          const low = top - mod(top - pcs[0], 12) - (tenth ? 12 : 0);
          const what = useSeventh ? 'seventh' : tenth ? 'tenth' : 'third';
          return [{ expect: [L(low, useSeventh || tenth ? 5 : 3), L(top, 1)], dur: 2, label: symbol, roman: numeral, detail: `${numeral} · root and ${what}` }];
        }
        return ([[root, 5, 'root'], [fifth, 2, 'fifth'], [root + 12, 1, 'octave'], [fifth, 2, 'fifth']] as const).map(([m, f, what], i) => ({
          expect: [L(m, f)], dur: 1, label: noteName(spellMidi(m, spell)), roman: i === 0 ? numeral : '·', detail: `${symbol} · ${what}`,
        }));
      });
      break;
    }
    case 'bassAndTones': {
      let prev: number[] | number = CENTRE.R;
      steps = recipe.numerals.flatMap((numeral): Step[] => {
        const chord = chordFromNumeral(tonic, numeral, modeOf(recipe));
        const spell = chordContext(chord, ctx);
        const pcs = chord.tones.map(pcOf);
        const v = closestVoicing(pcs, prev);
        prev = v.midis;
        const fingers = chordFingering('R', v.inversion, v.midis.length, v.midis);
        const root = BASS_FLOOR + mod(pcs[0] - BASS_FLOOR, 12), symbol = chordSymbol(chord);
        return TONE_PATTERN.map((t, i) => {
          const tone = note(v.midis[t], 'R', fingers[t], spell);
          return {
            expect: i === 0 ? [note(root, 'L', 5, spell), tone] : [tone],
            dur: 1, label: noteName(tone.spelling), roman: i === 0 ? numeral : '·', detail: `${symbol} · ${i === 0 ? 'root in the bass' : 'chord tone'}`,
          };
        });
      });
      break;
    }
    // Listening drills have no steps to follow: their exercise is the key's five-finger position, where tunes are
    // played back (and where the computer keyboard is parked). What is heard comes from `earRound`.
    case 'hearQuality':
    case 'playBack':
    case 'hearChords':
    case 'clapBack':
    case 'hearInterval':
    case 'hearChordQuality':
    case 'hearTouch':
      // Harmonic minor's first five notes are the minor five-finger position.
      steps = lineSteps(tonic, scale, 5, fiveFingerFingering, hand === 'L' ? 'L' : 'R', 'up', ctx);
      break;
    // A tune: each note is its hand's step for its degree, in the five-finger position or a scale's octave, lasting
    // its length. Hands together, the other hand is a second voice in its five-finger position (under the tune, or
    // over it when the tune is in the left hand), and a step starts wherever either hand starts a note.
    case 'sightRead': {
      const level = SIGHT_LEVELS[recipe.level];
      const fingers = level.span === 5 ? fiveFingerFingering
        : (h: Hand): Finger[] => scaleFingering(scale === 'harmonicMinor' ? 'harmonicMinor' : 'major', pcOfName(tonic), h)!;
      const tune = sightTune(level, seeded(opts.variant ?? 0), scale === 'harmonicMinor');
      // The left hand reads in the bass staff: its key note from F2 to E3 (A minor's from A2, not A3).
      const octave = (h: Hand): number => (h === 'L' && scaleMidi(tonic, scale, OCTAVE.L, 1)[0] > READING_LEFT_TOP ? OCTAVE.L - 1 : OCTAVE[h]);
      const position = (h: Hand): Step[] => lineSteps(tonic, scale, level.span, fingers, h, 'up', ctx, octave);
      const lines: Record<Hand, Step[]> = { R: position('R'), L: position('L') };
      // The other hand's part, in its five-finger position: under the tune in the left hand, over it in the right.
      const part: Record<Hand, Step[]> = {
        L: lineSteps(tonic, scale, 5, fiveFingerFingering, 'L', 'up', ctx, octave), R: lineSteps(tonic, scale, 5, fiveFingerFingering, 'R', 'up', ctx),
      };
      const alone: Hand = hand === 'L' ? 'L' : 'R';
      let at = 0;
      // A note with a rest after it is written shorter than the time until the next note.
      const melody: VoiceNote[] = tune.degrees.map((deg, i) => {
        const n = { at, beats: tune.durs[i] - (tune.rests?.[i] ?? 0), step: lines[tune.hands?.[i] ?? alone][deg] };
        at += tune.durs[i];
        return n;
      });
      const voice = (notes: PartNote[] | undefined, h: Hand): VoiceNote[] => (notes ?? []).map((n) => ({ at: n.at, beats: n.beats, step: part[h][n.degree] }));
      steps = stepsFromVoices([melody, voice(tune.left, 'L'), voice(tune.right, 'R')], at);
      time = tune.time;
      if (tune.marks) expression = expressionOf(tune.marks, steps, melody.map((n) => n.at), (i) => tune.hands?.[i] ?? alone);
      break;
    }
    // A piece: each hand's part a voice, as written, with its marks.
    case 'piece': {
      const p = pieceById(recipe.piece);
      if (!p) throw new Error(`No piece ${recipe.piece}`);
      const music = pieceMusic(p, hand, opts.keys);
      ({ steps, time, expression, clefChanges } = music);
      pickup = music.pickup;
      target = p.bpm;
      clefs = p.clefs;
      break;
    }
  }
  if (template.touch) expression = touchMarks(steps, template.touch);

  return {
    id: skillId(template.id, key, hand),
    skill: skillId(template.id, key, hand),
    ...describeSkill(template, key, hand),
    kind: d.kind,
    context: ctx,
    signature: keySignature(tonic, scale),
    steps,
    ...(time ? { time } : {}),
    ...(expression ? { expression } : {}),
    ...(target ? { target } : {}),
    ...(pickup ? { pickup } : {}),
    ...(clefs ? { clefs } : {}),
    ...(clefChanges ? { clefChanges } : {}),
  };
}
