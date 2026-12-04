import { type Chord, type ChordQuality, buildChord, qualityOf } from './chord';
import { type ScaleType, scaleNotes } from './scale';

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

export interface DiatonicChord extends Chord {
  /** 0-based scale degree of the root. */
  degree: number;
  /** Roman numeral with case and symbols showing quality, e.g. "ii", "V", "vii°", "Imaj7", "viiø7". */
  numeral: string;
}

export function numeralFor(degree: number, quality: ChordQuality): string {
  const n = NUMERALS[degree];
  switch (quality) {
    case 'minor': return n.toLowerCase();
    case 'diminished': return n.toLowerCase() + '°';
    case 'augmented': return n + '+';
    case 'maj7': return n + 'maj7';
    case 'dom7': return n + '7';
    case 'min7': return n.toLowerCase() + '7';
    case 'm7b5': return n.toLowerCase() + 'ø7';
    case 'dim7': return n.toLowerCase() + '°7';
    default: return n;
  }
}

/** The seven triads (or seventh chords) built on each degree of a key. */
export function diatonicChords(tonic: string, mode: Extract<ScaleType, 'major' | 'minor'> = 'major', sevenths = false): DiatonicChord[] {
  const scale = scaleNotes(tonic, mode);
  return scale.map((root, degree) => {
    const tones = [0, 2, 4, ...(sevenths ? [6] : [])].map((o) => scale[(degree + o) % 7]);
    const quality = qualityOf(tones);
    if (!quality) throw new Error(`No chord quality on degree ${degree} of ${tonic} ${mode}`);
    return { ...buildChord(root, quality), degree, numeral: numeralFor(degree, quality) };
  });
}

/**
 * Look up a diatonic chord by Roman numeral: "I", "vi", "vii°" for triads, any numeral with a 7
 * ("ii7", "V7", "Imaj7", "viiø7") for the diatonic seventh chord. Case and quality marks are ignored.
 */
export function chordFromNumeral(tonic: string, numeral: string, mode: Extract<ScaleType, 'major' | 'minor'> = 'major'): DiatonicChord {
  const degree = NUMERALS.indexOf(numeral.replace(/maj|[°ø+]|7/g, '').toUpperCase());
  if (degree < 0) throw new Error(`Bad Roman numeral: ${numeral}`);
  return diatonicChords(tonic, mode, numeral.includes('7'))[degree];
}
