import { type Spelled, mod, noteName, pcOf, spellMidi, transpose } from './pitch';

export type ChordQuality =
  | 'major' | 'minor' | 'diminished' | 'augmented' | 'sus2' | 'sus4'
  | 'maj7' | 'min7' | 'dom7' | 'm7b5' | 'dim7' | 'min6';

/** [letter steps, semitones] above the root for each chord tone. */
const FORMULAS: Record<ChordQuality, [number, number][]> = {
  major: [[0, 0], [2, 4], [4, 7]],
  minor: [[0, 0], [2, 3], [4, 7]],
  diminished: [[0, 0], [2, 3], [4, 6]],
  augmented: [[0, 0], [2, 4], [4, 8]],
  sus2: [[0, 0], [1, 2], [4, 7]],
  sus4: [[0, 0], [3, 5], [4, 7]],
  maj7: [[0, 0], [2, 4], [4, 7], [6, 11]],
  min7: [[0, 0], [2, 3], [4, 7], [6, 10]],
  dom7: [[0, 0], [2, 4], [4, 7], [6, 10]],
  m7b5: [[0, 0], [2, 3], [4, 6], [6, 10]],
  dim7: [[0, 0], [2, 3], [4, 6], [6, 9]],
  /** Minor triad with a major sixth: the usual jazz minor tonic (Cm6 = C E♭ G A). */
  min6: [[0, 0], [2, 3], [4, 7], [5, 9]],
};

export const CHORD_SUFFIX: Record<ChordQuality, string> = {
  major: '', minor: 'm', diminished: '°', augmented: '+', sus2: 'sus2', sus4: 'sus4',
  maj7: 'maj7', min7: 'm7', dom7: '7', m7b5: 'm7♭5', dim7: '°7', min6: 'm6',
};

/** Each quality in words, as an ear test names it: "dominant 7th", "half-diminished 7th". */
export const CHORD_NAME: Record<ChordQuality, string> = {
  major: 'major', minor: 'minor', diminished: 'diminished', augmented: 'augmented', sus2: 'suspended 2nd', sus4: 'suspended 4th',
  maj7: 'major 7th', min7: 'minor 7th', dom7: 'dominant 7th', m7b5: 'half-diminished 7th', dim7: 'diminished 7th', min6: 'minor sixth chord',
};

export const INVERSION_LABEL = ['root position', 'first inversion', 'second inversion', 'third inversion'];

export interface Chord {
  root: Spelled;
  quality: ChordQuality;
  /** Chord tones in root-position order, correctly spelled. */
  tones: Spelled[];
}

export function buildChord(root: Spelled, quality: ChordQuality): Chord {
  return { root, quality, tones: FORMULAS[quality].map(([l, s]) => transpose(root, l, s)) };
}

/** Chord symbol such as "Am" or, with a bass note other than the root, "G/B". */
export function chordSymbol(chord: Chord, inversion = 0): string {
  const base = noteName(chord.root) + CHORD_SUFFIX[chord.quality];
  return inversion === 0 ? base : `${base}/${noteName(chord.tones[inversion])}`;
}

/** Work out a chord quality from the intervals between spelled tones (root first). */
export function qualityOf(tones: Spelled[]): ChordQuality | null {
  const ivs = tones.map((t) => mod(pcOf(t) - pcOf(tones[0]), 12)).join(',');
  for (const q of Object.keys(FORMULAS) as ChordQuality[]) {
    if (FORMULAS[q].map(([, s]) => s).join(',') === ivs) return q;
  }
  return null;
}

export interface RecognisedChord {
  chord: Chord;
  inversion: number;
  symbol: string;
}

/**
 * Name the chord formed by a set of held MIDI notes, or null if it is not a known chord.
 * Octave doublings are ignored; the lowest note decides the inversion.
 */
export function recogniseChord(midis: number[], context: Spelled[] = []): RecognisedChord | null {
  if (midis.length < 3) return null;
  const sorted = [...midis].sort((a, b) => a - b);
  const pcs = [...new Set(sorted.map((m) => mod(m, 12)))];
  const bassPc = mod(sorted[0], 12);
  let best: RecognisedChord | null = null;
  for (const rootPc of pcs) {
    for (const quality of Object.keys(FORMULAS) as ChordQuality[]) {
      const want = FORMULAS[quality].map(([, s]) => mod(rootPc + s, 12));
      if (want.length !== pcs.length || !want.every((p) => pcs.includes(p))) continue;
      const chord = buildChord(spellMidi(rootPc, context), quality);
      const inversion = want.indexOf(bassPc);
      if (!best || inversion < best.inversion) best = { chord, inversion, symbol: chordSymbol(chord, inversion) };
    }
  }
  return best;
}
