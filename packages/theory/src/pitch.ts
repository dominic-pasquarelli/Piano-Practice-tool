/** Pitch maths and note spelling. No knowledge of fingers, devices or UI. */

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11];

/** A note name without octave: letter index 0-6 (C-B) and accidental in semitones (-2..2). */
export interface Spelled {
  letter: number;
  accidental: number;
}
/** A spelled note at a specific octave (scientific pitch: C4 = MIDI 60). */
export interface SpelledPitch extends Spelled {
  octave: number;
}

export const mod = (n: number, m: number): number => ((n % m) + m) % m;

export function parseNote(name: string): Spelled {
  const letter = LETTERS.indexOf(name[0]?.toUpperCase() as (typeof LETTERS)[number]);
  if (letter < 0) throw new Error(`Bad note name: ${name}`);
  let accidental = 0;
  for (const ch of name.slice(1)) {
    if (ch === '#' || ch === '♯') accidental++;
    else if (ch === 'b' || ch === '♭') accidental--;
    else throw new Error(`Bad note name: ${name}`);
  }
  return { letter, accidental };
}

export const pcOf = (s: Spelled): number => mod(LETTER_PC[s.letter] + s.accidental, 12);
export const pcOfName = (name: string): number => pcOf(parseNote(name));

export function accidentalSign(accidental: number): string {
  return accidental > 0 ? '♯'.repeat(accidental) : '♭'.repeat(-accidental);
}
export const noteName = (s: Spelled): string => LETTERS[s.letter] + accidentalSign(s.accidental);
/** Name with octave, in scientific pitch notation: C4 is middle C, and B♯3 sounds the same. */
export const pitchName = (p: SpelledPitch): string => noteName(p) + p.octave;

const SPOKEN_ACCIDENTAL: Record<number, string> = { [-2]: ' double flat', [-1]: ' flat', 0: '', 1: ' sharp', 2: ' double sharp' };
/** A note name in words, for screen readers, which read ♯ and ♭ unreliably: "B flat", "F sharp". */
export const spokenNoteName = (s: Spelled): string => LETTERS[s.letter] + (SPOKEN_ACCIDENTAL[s.accidental] ?? '');
/** With the octave: "B flat 3". */
export const spokenPitchName = (p: SpelledPitch): string => `${spokenNoteName(p)} ${p.octave}`;

/** MIDI number of a spelled note in an octave. */
export const midiOf = (s: Spelled, octave: number): number => (octave + 1) * 12 + LETTER_PC[s.letter] + s.accidental;

/** Diatonic position used for staff placement: C0 = 0, D0 = 1, ... C4 = 28. */
export const staffStep = (p: SpelledPitch): number => p.octave * 7 + p.letter;

/** Spell `semitones` above `root`, using the letter `letterSteps` above the root's letter. */
export function transpose(root: Spelled, letterSteps: number, semitones: number): Spelled {
  const letter = mod(root.letter + letterSteps, 7);
  let accidental = mod(pcOf(root) + semitones - LETTER_PC[letter], 12);
  if (accidental > 6) accidental -= 12;
  return { letter, accidental };
}

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].map(parseNote);
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'].map(parseNote);
const MIXED_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'].map(parseNote);

/**
 * Spell a MIDI note. Notes found in `context` (e.g. a key's scale) take that spelling;
 * others fall back to sharps or flats depending on what the context mostly uses.
 */
export function spellMidi(midi: number, context: Spelled[] = []): SpelledPitch {
  const pc = mod(midi, 12);
  let s = context.find((c) => pcOf(c) === pc);
  if (!s) {
    const bias = context.reduce((a, c) => a + Math.sign(c.accidental), 0);
    s = (bias > 0 ? SHARP_NAMES : bias < 0 ? FLAT_NAMES : MIXED_NAMES)[pc];
  }
  return { ...s, octave: Math.floor((midi - s.accidental) / 12) - 1 };
}

export const isBlackKey = (midi: number): boolean => [1, 3, 6, 8, 10].includes(mod(midi, 12));
