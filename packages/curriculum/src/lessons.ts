import { type Step, type TimeSignature, barBeats, parseTime, stepsFromVoices } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';
import { type KeySignature, keySignature, midiOf, mod, parseNote } from '@ppt/theory';
import type { HeardNote } from './listening';
import { parsePart, partVoice } from './pieces';
import type { TrackId } from './tracks';

/**
 * Lessons: read, then play (docs/09-tracks.md). A short page of words, keys, staves and sounds, then 3 to 5 questions
 * answered on the keyboard. Each lesson opens the drills that use it: a drill it opens stays locked until it is done.
 * Content data: add lessons here.
 */
export interface Lesson {
  id: string;
  track: TrackId;
  stage: number;
  title: string;
  /** Lessons to read before this one. */
  requires?: string[];
  /** Drills that need it done before their first skill unlocks. */
  opens: string[];
  page: LessonBlock[];
  questions: LessonQuestion[];
}

export type LessonBlock =
  | { kind: 'text'; text: string }
  /** Keys lit on a keyboard, named: notes with octaves, e.g. 'C4', 'Eb4'. */
  | { kind: 'keys'; notes: string[]; caption?: string }
  /** Music on a staff, in the piece notation (parsePart), in a major key's signature (default C) and a time (default 4/4). */
  | { kind: 'staff'; notes: string; hand?: Hand; key?: string; time?: string; caption?: string }
  /** A button that plays music, in the piece notation, a chord in angle brackets. */
  | { kind: 'listen'; notes: string; caption: string };

export interface LessonQuestion {
  prompt: string;
  /** The answer's notes with octaves, e.g. 'F#4'. In order, or all together when `together`. */
  notes: string[];
  together?: boolean;
  /** The octave counts: the exact keys. Otherwise only the note names do, in any octave. */
  exact?: boolean;
  /** Together: the first note of `notes` must be the lowest played (an inversion). */
  lowest?: boolean;
  /** Something to look at with the question: a staff to read from. */
  show?: Extract<LessonBlock, { kind: 'staff' }>;
  /** Said after a wrong answer. */
  hint: string;
}

const NOTE = /^([A-G](?:##|#|bb|b)?)(-?\d)$/;
/** A note with its octave, e.g. 'Eb4', as a MIDI number. */
export function lessonMidi(name: string): number {
  const m = NOTE.exec(name);
  if (!m) throw new Error(`Not a note with an octave: ${name}`);
  return midiOf(parseNote(m[1]), Number(m[2]));
}

/**
 * Whether the notes played answer the question: in order (as many as asked), or held together (the set of keys).
 * Only the note names count unless the question is `exact`; with `lowest`, the lowest key played must be its first note.
 */
export function checkAnswer(q: LessonQuestion, played: number[]): boolean {
  const want = q.notes.map(lessonMidi);
  const same = (a: number, b: number): boolean => (q.exact ? a === b : mod(a - b, 12) === 0);
  if (!q.together) return played.length === want.length && want.every((w, i) => same(played[i], w));
  const keys = [...new Set(played)];
  const covers = (xs: number[], ys: number[]): boolean => xs.every((x) => ys.some((y) => same(x, y)));
  if (!covers(want, keys) || !covers(keys, want)) return false;
  return !q.lowest || same(Math.min(...keys), want[0]);
}

/** A key as a question counts it: the key itself when `exact`, else its note name (pitch class). */
const counted = (q: LessonQuestion, midi: number): number => (q.exact ? midi : mod(midi, 12));

/** How many notes the answer takes: the keys to play in order, or the different notes of a chord. */
export const answerLength = (q: LessonQuestion): number => (q.together ? new Set(q.notes.map((n) => counted(q, lessonMidi(n)))).size : q.notes.length);

/**
 * Whether enough has been played to mark the answer: as many notes as asked, in order; or, for a chord, as many
 * different notes as it has, played in any order (a mouse plays a chord one key at a time).
 */
export const answerReady = (q: LessonQuestion, played: number[]): boolean => playedCount(q, played) >= answerLength(q);

/** How much of the answer is played: the notes so far, or a chord's different notes so far. */
export const playedCount = (q: LessonQuestion, played: number[]): number => (q.together ? new Set(played.map((m) => counted(q, m))).size : played.length);

const PITCHES = /([A-G](?:##|#|bb|b)?)(\d)/g;
/** The lowest and highest notes written, e.g. ['C4', 'G4']. */
function compass(notes: string): [string, string] {
  const all = [...notes.matchAll(PITCHES)].map((m) => m[0]).sort((a, b) => lessonMidi(a) - lessonMidi(b));
  if (!all.length) throw new Error(`No notes in ${notes}`);
  return [all[0], all[all.length - 1]];
}

/**
 * A staff block's music: its steps, time and key signature, ready for the Staff. Fingers follow from the hand's
 * thumb on the lowest note (right hand) or the highest (left), so a part wider than five notes gives its fingers.
 */
export function lessonStaff(b: Extract<LessonBlock, { kind: 'staff' }>): { steps: Step[]; time: TimeSignature; signature: KeySignature } {
  const hand = b.hand ?? 'R', time = parseTime(b.time ?? '4/4'), [low, high] = compass(b.notes);
  const part = parsePart(b.notes, hand, hand === 'R' ? low : high, barBeats(time));
  return { steps: stepsFromVoices([partVoice(part, hand)], part.beats), time, signature: keySignature(b.key ?? 'C') };
}

const LENGTH: Record<string, number> = { 1: 4, 2: 2, 4: 1, 8: 0.5 };
const SOUND_TOKEN = /^(?:<([^<>]+)>|(r)|([A-G](?:##|#|bb|b)?\d))(?::(\d+)(\.?))?$/;
/**
 * A listen block's notes, to play: notes, chords in angle brackets and rests, each with a length as in the piece
 * notation (`:4`, `:2.`), kept until the next one gives another; bar lines are only for reading.
 */
export function lessonSound(notes: string): HeardNote[] {
  const out: HeardNote[] = [];
  let at = 0, beats = 1;
  for (const token of (notes.match(/<[^<>]*>\S*|\S+/g) ?? []).filter((t) => t !== '|')) {
    const m = SOUND_TOKEN.exec(token);
    if (!m || (m[4] && !LENGTH[m[4]])) throw new Error(`Cannot read ${token} in ${notes}`);
    if (m[4]) beats = LENGTH[m[4]] * (m[5] ? 1.5 : 1);
    const keys = m[1] ? m[1].trim().split(/\s+/) : m[3] ? [m[3]] : [];
    for (const k of keys) out.push({ midi: lessonMidi(k), beat: at, beats });
    at += beats;
  }
  return out;
}

export const LESSONS: Lesson[] = [
  {
    id: 'lesson.keys', track: 'theory', stage: 0, title: 'Notes on the keyboard', opens: ['orient.find'],
    page: [
      { kind: 'text', text: 'The white keys are named with the first seven letters, A to G, and then the names start again. The black keys come in groups of two and three: they are how you find your way.' },
      { kind: 'keys', notes: ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'], caption: 'C is the white key just left of a group of two black keys. F is just left of a group of three.' },
      { kind: 'text', text: 'The C nearest the middle of the keyboard is middle C. Every C sounds like the others, only higher or lower: the same note in another octave. The same goes for every letter.' },
      { kind: 'keys', notes: ['C3', 'C4', 'C5'], caption: 'Three Cs, an octave apart.' },
      { kind: 'listen', notes: 'C3:4 C4 C5 r |', caption: 'Hear them' },
    ],
    questions: [
      { prompt: 'Play any C.', notes: ['C4'], hint: 'C is the white key just left of a group of two black keys.' },
      { prompt: 'Play any F.', notes: ['F4'], hint: 'F is the white key just left of a group of three black keys.' },
      { prompt: 'Play D, then E, then G.', notes: ['D4', 'E4', 'G4'], hint: 'D sits between the two black keys of a group of two; E is just right of them; G is two white keys up from E.' },
      { prompt: 'Play any A.', notes: ['A4'], hint: 'In a group of three black keys, A sits between the second and the third.' },
    ],
  },
  {
    id: 'lesson.staff', track: 'reading', stage: 1, title: 'The staff: clefs and middle C', opens: ['sight.five'],
    page: [
      { kind: 'text', text: 'Music is written on a staff of five lines. Each line, and each space between two lines, is a note: the higher on the staff, the higher the note. Going up, line and space take turns, one letter at a time.' },
      { kind: 'staff', notes: 'C4:4 D4 E4 F4 | G4:1 |', caption: 'The treble clef, for the right hand: middle C on a short line of its own below the staff, then D, E, F and G going up.' },
      { kind: 'text', text: 'The treble clef curls around the second line from the bottom: that line is G. The bass clef, for the left hand, has two dots either side of its fourth line: that line is F, below middle C.' },
      { kind: 'staff', notes: 'C3:4 D3 E3 F3 | G3:1 |', hand: 'L', caption: 'The bass clef: C, D, E, F and G, an octave below middle C.' },
    ],
    questions: [
      { prompt: 'Play this note.', notes: ['C4'], exact: true, show: { kind: 'staff', notes: 'C4:1 |' }, hint: 'A note on its own short line just below the treble staff is middle C.' },
      { prompt: 'Play this note.', notes: ['G4'], exact: true, show: { kind: 'staff', notes: 'G4:1 |' }, hint: 'The second line from the bottom, where the treble clef curls, is the G above middle C.' },
      { prompt: 'Play this note.', notes: ['F3'], exact: true, show: { kind: 'staff', notes: 'F3:1 |', hand: 'L' }, hint: 'The bass staff\'s fourth line, between the clef\'s two dots, is the F below middle C.' },
      { prompt: 'Play these notes, one after the other.', notes: ['E4', 'F4', 'G4', 'E4'], exact: true, show: { kind: 'staff', notes: 'E4:4 F4 G4 E4 |' }, hint: 'The bottom line of the treble staff is E; the space above it is F; the next line is G.' },
    ],
  },
  {
    id: 'lesson.beat', track: 'rhythm', stage: 1, title: 'Note lengths and the beat', opens: ['clap.1'],
    page: [
      { kind: 'text', text: 'Music moves over a steady beat, like a clock\'s tick. A note\'s shape says how many beats it lasts: a quarter note one, a half note two, a dotted half note three, and a whole note four.' },
      { kind: 'staff', notes: 'C5:4 C5 C5:2 | C5:2. C5:4 | C5:1 |', caption: 'Quarter, quarter, half; dotted half, quarter; whole.' },
      { kind: 'listen', notes: 'C5:4 C5 C5:2 | C5:2. C5:4 | C5:1 |', caption: 'Hear it' },
      { kind: 'text', text: 'Bar lines split the music into bars. The time signature\'s top number says how many beats each bar holds: four in 4/4, three in 3/4.' },
    ],
    questions: [
      { prompt: 'How many beats does a half note last? Play C that many times.', notes: ['C4', 'C4'], hint: 'Two: a half note is half of a whole note, which lasts four.' },
      { prompt: 'How many beats does a whole note last? Play C that many times.', notes: ['C4', 'C4', 'C4', 'C4'], hint: 'Four: a whole note fills a bar of 4/4.' },
      { prompt: 'How many beats does a dotted half note last? Play C that many times.', notes: ['C4', 'C4', 'C4'], hint: 'Three: the dot adds half of the note\'s length again, so two beats and one more.' },
      { prompt: 'How many beats are in a bar of 3/4? Play C that many times.', notes: ['C4', 'C4', 'C4'], hint: 'Three: the top number of the time signature.' },
    ],
  },
  {
    id: 'lesson.steps', track: 'theory', stage: 1, title: 'Half steps, whole steps and intervals', opens: ['five.minor', 'hear.int1'],
    page: [
      { kind: 'text', text: 'From any key to the very next one, black or white, is a half step. Two half steps make a whole step. E to F and B to C are half steps, as there is no black key between them.' },
      { kind: 'keys', notes: ['E4', 'F4'], caption: 'E to F: a half step.' },
      { kind: 'keys', notes: ['C4', 'D4'], caption: 'C to D: a whole step, over the black key between them.' },
      { kind: 'text', text: 'The major five-finger pattern goes up a whole step, a whole step, a half step and a whole step: C D E F G. Lower its third note a half step and it is minor: C D E♭ F G.' },
      { kind: 'keys', notes: ['C4', 'D4', 'E4', 'F4', 'G4'], caption: 'C major five-finger pattern.' },
      { kind: 'keys', notes: ['C4', 'D4', 'Eb4', 'F4', 'G4'], caption: 'C minor five-finger pattern.' },
      { kind: 'text', text: 'The distance from one note to another is an interval. C up to E is a major 3rd, four half steps; C up to E♭ is a minor 3rd, three.' },
      { kind: 'listen', notes: 'C4:4 E4:2 r:4 | C4:4 Eb4:2 r:4 |', caption: 'A major 3rd, then a minor 3rd' },
    ],
    questions: [
      { prompt: 'Play the note a half step above E.', notes: ['F4'], hint: 'There is no black key between E and F, so F is a half step above E.' },
      { prompt: 'Play the note a whole step above C.', notes: ['D4'], hint: 'Two half steps up from C, over the black key: D.' },
      { prompt: 'Play the G minor five-finger pattern, up.', notes: ['G4', 'A4', 'Bb4', 'C5', 'D5'], hint: 'G major is G A B C D: lower its third, B, to B♭.' },
      { prompt: 'Play A, then the note a minor 3rd above it.', notes: ['A4', 'C5'], hint: 'Three half steps up from A: B♭, B, C.' },
    ],
  },
  {
    id: 'lesson.keysig', track: 'reading', stage: 2, title: 'Key signatures', requires: ['lesson.staff'], opens: ['sight.rhythm'],
    page: [
      { kind: 'text', text: 'A major scale from G needs F♯ to keep its pattern of whole and half steps. Rather than mark every F, the music writes the sharp once, after the clef: the key signature. Every F is then played as F♯, in every octave.' },
      { kind: 'staff', notes: 'G4:4-1 A4 B4 C5-1 | D5 E5 F#5 G5 |', key: 'G', caption: 'G major: one sharp, F♯.' },
      { kind: 'text', text: 'D major has two sharps, F♯ and C♯. F major has one flat, B♭.' },
      { kind: 'staff', notes: 'F4:4-1 G4 A4 Bb4-4 | C5-1 D5 E5 F5 |', key: 'F', caption: 'F major: one flat, B♭.' },
    ],
    questions: [
      { prompt: 'In G major: play this note.', notes: ['F#5'], exact: true, show: { kind: 'staff', notes: 'F#5:1 |', key: 'G' }, hint: 'G major\'s key signature has F♯: this F is played as F♯.' },
      { prompt: 'In F major: play this note.', notes: ['Bb4'], exact: true, show: { kind: 'staff', notes: 'Bb4:1 |', key: 'F' }, hint: 'F major\'s key signature has B♭: this B is played as B♭.' },
      { prompt: 'In D major: play this note.', notes: ['C#5'], exact: true, show: { kind: 'staff', notes: 'C#5:1 |', key: 'D' }, hint: 'D major has two sharps, F♯ and C♯: this C is played as C♯.' },
      { prompt: 'Play the G major scale, one octave up.', notes: ['G4', 'A4', 'B4', 'C5', 'D5', 'E5', 'F#5', 'G5'], hint: 'G A B C D E F♯ G: every note white but F♯.' },
    ],
  },
  {
    id: 'lesson.triads', track: 'theory', stage: 3, title: 'Triads: root, third and fifth', requires: ['lesson.steps'], opens: ['triad.mm', 'hear.triad'],
    page: [
      { kind: 'text', text: 'A triad is three notes stacked in thirds: a root, the third above it, and the fifth above the root. From C, play every other white key: C, E, G.' },
      { kind: 'keys', notes: ['C4', 'E4', 'G4'], caption: 'C major triad: C (the root), E (the third), G (the fifth).' },
      { kind: 'text', text: 'In a major triad the third is four half steps above the root (a major 3rd). In a minor triad it is three (a minor 3rd). The fifth is seven half steps above the root in both.' },
      { kind: 'keys', notes: ['C4', 'Eb4', 'G4'], caption: 'C minor triad: the third a half step lower.' },
      { kind: 'listen', notes: '<C4 E4 G4>:2 <C4 Eb4 G4> |', caption: 'Major, then minor' },
    ],
    questions: [
      { prompt: 'Play the C major triad, all three notes together.', notes: ['C4', 'E4', 'G4'], together: true, hint: 'C, E and G: every other white key from C.' },
      { prompt: 'Play the G major triad, together.', notes: ['G4', 'B4', 'D5'], together: true, hint: 'G, B and D: four half steps up from G to B, then three more to D.' },
      { prompt: 'Play the A minor triad, together.', notes: ['A4', 'C5', 'E5'], together: true, hint: 'A, C and E: three half steps up from A to C, then four more to E.' },
      { prompt: 'Play the D major triad, together.', notes: ['D4', 'F#4', 'A4'], together: true, hint: 'D, F♯ and A: D minor is D F A, and major raises its third to F♯.' },
    ],
  },
  {
    id: 'lesson.inversions', track: 'theory', stage: 3, title: 'Inversions', requires: ['lesson.triads'], opens: ['triad.I', 'triad.broken'],
    page: [
      { kind: 'text', text: 'A triad\'s notes can be stacked in any order and it is still the same chord. With the root at the bottom it is in root position. Move the root up an octave and the third is at the bottom: the first inversion. Move the third up too and the fifth is at the bottom: the second inversion.' },
      { kind: 'keys', notes: ['C4', 'E4', 'G4'], caption: 'Root position: C at the bottom.' },
      { kind: 'keys', notes: ['E4', 'G4', 'C5'], caption: 'First inversion: E at the bottom.' },
      { kind: 'keys', notes: ['G4', 'C5', 'E5'], caption: 'Second inversion: G at the bottom.' },
      { kind: 'listen', notes: '<C4 E4 G4>:2 <E4 G4 C5> | <G4 C5 E5>:1 |', caption: 'Hear the three' },
    ],
    questions: [
      { prompt: 'Play the C major triad in first inversion, together.', notes: ['E4', 'G4', 'C5'], together: true, lowest: true, hint: 'E at the bottom: E, G, C.' },
      { prompt: 'Play the C major triad in second inversion, together.', notes: ['G4', 'C5', 'E5'], together: true, lowest: true, hint: 'G at the bottom: G, C, E.' },
      { prompt: 'Play the F major triad in root position, together.', notes: ['F4', 'A4', 'C5'], together: true, lowest: true, hint: 'F at the bottom: F, A, C.' },
      { prompt: 'Play the G major triad in first inversion, together.', notes: ['B3', 'D4', 'G4'], together: true, lowest: true, hint: 'G major is G, B, D; its first inversion has the third, B, at the bottom: B, D, G.' },
    ],
  },
];

export const lessonById = (id: string): Lesson | undefined => LESSONS.find((l) => l.id === id);
/** The lessons that open a drill: all must be done before its first skill unlocks. */
export const lessonsOpening = (drill: string): Lesson[] => LESSONS.filter((l) => l.opens.includes(drill));
