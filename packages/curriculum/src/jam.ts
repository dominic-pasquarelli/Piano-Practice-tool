import { type ScaleType, type Spelled, SCALE_LABEL, chordFromNumeral, chordSymbol, closestVoicing, mod, noteName, pcOf, scaleNotes } from '@ppt/theory';

/** A backing progression for Jam mode. Key-agnostic, like a drill template. */
export interface JamTemplate {
  id: string;
  title: string;
  numerals: string[];
  /** How many beats each chord lasts. */
  beats: number;
}

/** Scales offered for improvising over a major-key progression, most forgiving first. */
export const JAM_SCALES: ScaleType[] = ['majorPentatonic', 'major'];

export interface JamChord {
  numeral: string;
  symbol: string;
  beats: number;
  /** Pitch classes of the chord tones, root first. */
  tones: number[];
  /** What the backing plays: a bass root (C2–B2) plus a voice-led close triad (C3–B3). */
  backing: number[];
}

export interface Jam {
  id: string;
  title: string;
  subtitle: string;
  /** Spelling context (the key's major scale). */
  context: Spelled[];
  /** Pitch classes of the scale to improvise with. */
  scaleTones: number[];
  chords: JamChord[];
}

const BASS_FLOOR = 36;                         // bass roots between C2 and B2
const CHORD_RANGE = { lo: 48, hi: 59 };        // backing triads between C3 and B3, below the right hand
const CHORD_CENTRE = 53;

/** Turn a jam template into concrete chords in a key, with the scale to improvise with. */
export function expandJam(t: JamTemplate, key: string, scale: ScaleType): Jam {
  const context = scaleNotes(key, 'major');
  let near: number[] | number = CHORD_CENTRE;
  const chords = t.numerals.map((numeral) => {
    const chord = chordFromNumeral(key, numeral);
    const tones = chord.tones.map(pcOf);
    const v = closestVoicing(tones, near, CHORD_RANGE);
    near = v.midis;
    return { numeral, symbol: chordSymbol(chord), beats: t.beats, tones, backing: [BASS_FLOOR + mod(tones[0] - BASS_FLOOR, 12), ...v.midis] };
  });
  const k = noteName(context[0]);
  return {
    id: `${t.id}.${key}`,
    title: `${t.title} in ${k} major`,
    subtitle: `Improvise with the ${k} ${SCALE_LABEL[scale]} scale`,
    context,
    scaleTones: scaleNotes(key, scale).map(pcOf),
    chords,
  };
}
