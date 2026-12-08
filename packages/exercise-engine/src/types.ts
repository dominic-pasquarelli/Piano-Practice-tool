import type { FingeredNote, Hand } from '@ppt/fingering';
import type { KeySignature, Spelled, SpelledPitch } from '@ppt/theory';
import type { TimeSignature } from './time';

export interface ExpectedNote extends FingeredNote {
  /** How the note is written, for labels and the staff. */
  spelling: SpelledPitch;
  /** Its written length in beats, when it differs from its step's: held past it (a left-hand note under a moving tune, a note tied over a bar line) or cut short by a rest. */
  beats?: number;
  /**
   * Where its notation writes it as tied notes (a piece's `E4:8.~ E4:4`), their lengths in order, adding up to its
   * written length; the staff ties them as written. Without it the staff writes the length as best fits the bar.
   */
  tied?: number[];
  /** Which of a hand's two voices it is in, where the hand plays two lines at once (a piece): 1 the upper, stems up; 2 the lower, stems down. */
  voice?: Voice;
}

/** One of two voices in one hand: 1 the upper, 2 the lower. */
export type Voice = 1 | 2;

export interface Step {
  /** One note = sequence step, several = chord step. All must be down to complete the step. */
  expect: ExpectedNote[];
  /** Length in beats; also the block height in the waterfall. */
  dur: number;
  /** Big prompt text: a note name or chord symbol. */
  label: string;
  /** Secondary line, e.g. "V · first inversion". */
  detail?: string;
  /** Roman numeral or scale degree for the progression strip. */
  roman?: string;
  /**
   * Keys never counted wrong at this step or just after it: an ornament's notes beside the written one, and grace notes
   * before it, which are shown but not judged, so playing them costs nothing.
   */
  spare?: number[];
}

/** The clef a staff is written in. */
export type Clef = 'treble' | 'bass';

/** A hand's clef: its own in `clefs`, else the right hand's treble and the left hand's bass. */
export const clefOf = (hand: Hand, clefs?: Partial<Record<Hand, Clef>>): Clef => clefs?.[hand] ?? (hand === 'R' ? 'treble' : 'bass');

/** A hand's staff changing clef part way through, from a step on: a left hand going up into the treble clef. */
export interface ClefChange {
  hand: Hand;
  step: number;
  clef: Clef;
}

/** A hand's clef at a step: the last change at or before it, else its clef from the start (`clefOf`). */
export function clefAt(hand: Hand, step: number, clefs?: Partial<Record<Hand, Clef>>, changes: ClefChange[] = []): Clef {
  let clef = clefOf(hand, clefs), at = -1;
  for (const c of changes) if (c.hand === hand && c.step <= step && c.step >= at) ({ clef, step: at } = c);
  return clef;
}

export interface Exercise {
  id: string;
  /** Key into progress tracking, e.g. "scale.major.G.R". */
  skill: string;
  title: string;
  subtitle: string;
  kind: 'sequence' | 'chords';
  /** Scale of the key the drill is in, for spelling and highlighting. */
  context: Spelled[];
  /** Key signature the staff is written in. Without one, every accidental is written on its note. */
  signature?: KeySignature;
  steps: Step[];
  /** The time signature, for drills written with one and with bar lines (sight-reading). */
  time?: TimeSignature;
  /** Beats before the first bar line, when the music starts part way through a bar (an upbeat, or pickup). */
  pickup?: number;
  /** A hand's staff when it is not the usual one (`clefOf`): a left hand written high, in the treble clef. */
  clefs?: Partial<Record<Hand, Clef>>;
  /** Where a hand's staff changes clef part way through, in step order. */
  clefChanges?: ClefChange[];
  /** How to play it, marked on the staff: loud or soft, smooth or short, growing or fading, accented (sight-reading from stage 2). */
  expression?: Expression;
  /** The tempo it counts as learned at, in Tempo mode (a piece's marked tempo). Without one, any tempo will do. */
  target?: number;
}

/** How loud: piano (soft), mezzo piano, mezzo forte, forte (loud). */
export type Dynamic = 'p' | 'mp' | 'mf' | 'f';

/** Marks for how the notes are played, by step. Judged by `judgeTouch`. */
export interface Expression {
  /** A dynamic from a step on, until the next one. */
  dynamics: { step: number; mark: Dynamic }[];
  /** Legato: a hand's notes from one step to another under one slur, each held until the next is played. In a hand of two voices, `voice` says whose. */
  slurs: { hand: Hand; voice?: Voice; from: number; to: number }[];
  /** Staccato: a hand's note at a step, played short. */
  staccato: { hand: Hand; voice?: Voice; step: number }[];
  /** Crescendo (getting louder) or diminuendo (getting softer) over a hand's notes from one step to another. */
  hairpins: { hand: Hand; from: number; to: number; kind: 'cresc' | 'dim' }[];
  /** Accents: a hand's note at a step, played harder than the notes around it. */
  accents: { hand: Hand; voice?: Voice; step: number }[];
  /** Ornaments over (or, in a lower voice, under) a hand's note at a step. Shown, never judged. */
  ornaments?: { hand: Hand; voice?: Voice; step: number; kind: Ornament }[];
  /**
   * Grace notes before a hand's note at a step, quick and taking no time of their own as written; `slash` for an
   * acciaccatura (crushed in), printed with a stroke. Shown, never judged.
   */
  graces?: { hand: Hand; voice?: Voice; step: number; notes: SpelledPitch[]; slash?: boolean }[];
  /** The sustain pedal, for the whole keyboard: pressed, let up, or changed (let up and pressed again) at a step. */
  pedal?: { step: number; mark: PedalMark }[];
}

/**
 * A pedal mark: `down` (printed Ped.) presses the sustain pedal as the step's notes are played, `up` (✱) lets it up,
 * and `change` (✱ Ped.) lets it up as the new notes sound and presses it again at once, so the old notes stop and
 * the new ones are held (legato pedalling).
 */
export type PedalMark = 'down' | 'up' | 'change';

/**
 * Ornaments a piece may mark on a note: a trill (tr, the note and the one above, quickly, for its length), a short
 * trill or upper mordent (the note, the one above, the note), a mordent (the note, the one below, the note) and a
 * turn (the note above, the note, the one below, the note).
 */
export type Ornament = 'trill' | 'prall' | 'mordent' | 'turn';
export const ORNAMENTS: Ornament[] = ['trill', 'prall', 'mordent', 'turn'];

export type Mode = 'wait' | 'tempo';
export type StepStatus = 'hit' | 'miss';

export interface StepResult {
  stepIndex: number;
  /** 0-based repetition count when looping. */
  pass: number;
  status: StepStatus;
  /** True when the step was hit with no wrong notes first. */
  clean: boolean;
  /** Tempo mode: signed offset from the beat in ms (negative = early). */
  timingMs?: number;
  /** 'unknown' unless a FingerObserver is attached. */
  fingerCheck: 'ok' | 'wrong' | 'unknown';
}

/** Optional seam for webcam verification; nothing implements it yet. */
export interface FingerObserver {
  fingerOn(midi: number, atMs: number): { hand: 'L' | 'R'; finger: 1 | 2 | 3 | 4 | 5; confidence: number } | null;
}

export type RunEvent =
  | { type: 'step'; result: StepResult; notes: number[] }
  | { type: 'wrong'; midi: number }
  | { type: 'beat'; beat: number; accent: boolean }
  | { type: 'pass'; pass: number; clean: number }
  | { type: 'finish' };
