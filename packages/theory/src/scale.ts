import { type Spelled, midiOf, parseNote, pcOf, transpose } from './pitch';

export type ScaleType = 'major' | 'minor' | 'harmonicMinor' | 'majorPentatonic' | 'minorPentatonic' | 'blues';

/** [letter steps, semitones] above the tonic for each scale degree. */
const FORMULAS: Record<ScaleType, [number, number][]> = {
  major: [[0, 0], [1, 2], [2, 4], [3, 5], [4, 7], [5, 9], [6, 11]],
  minor: [[0, 0], [1, 2], [2, 3], [3, 5], [4, 7], [5, 8], [6, 10]],
  harmonicMinor: [[0, 0], [1, 2], [2, 3], [3, 5], [4, 7], [5, 8], [6, 11]],
  majorPentatonic: [[0, 0], [1, 2], [2, 4], [4, 7], [5, 9]],
  minorPentatonic: [[0, 0], [2, 3], [3, 5], [4, 7], [6, 10]],
  blues: [[0, 0], [2, 3], [3, 5], [4, 6], [4, 7], [6, 10]],
};

export const SCALE_LABEL: Record<ScaleType, string> = {
  major: 'major',
  minor: 'natural minor',
  harmonicMinor: 'harmonic minor',
  majorPentatonic: 'major pentatonic',
  minorPentatonic: 'minor pentatonic',
  blues: 'blues',
};

/** Keys in circle-of-fifths order, spelled the conventional way. */
export const MAJOR_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'] as const;
export const MINOR_KEYS = ['A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'Bb', 'F', 'C', 'G', 'D'] as const;

/** The notes of a scale, correctly spelled, one octave without the repeated tonic. */
export function scaleNotes(tonic: string | Spelled, type: ScaleType = 'major'): Spelled[] {
  const root = typeof tonic === 'string' ? parseNote(tonic) : tonic;
  return FORMULAS[type].map(([l, s]) => transpose(root, l, s));
}

/**
 * Ascending MIDI notes of a scale starting on the tonic at `octave`.
 * `count` notes are returned; pass `notes.length * octaves + 1` for full octaves.
 */
export function scaleMidi(tonic: string, type: ScaleType, octave: number, count?: number): number[] {
  const notes = scaleNotes(tonic, type);
  const start = midiOf(notes[0], octave);
  const offsets = notes.map((n) => (pcOf(n) - pcOf(notes[0]) + 12) % 12);
  const n = count ?? notes.length + 1;
  return Array.from({ length: n }, (_, i) => start + offsets[i % notes.length] + 12 * Math.floor(i / notes.length));
}
