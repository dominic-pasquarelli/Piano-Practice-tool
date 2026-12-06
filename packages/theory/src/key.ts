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
    case 'min6': return n.toLowerCase() + 'm6';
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
 * Look up a chord by Roman numeral: "I", "vi", "vii°" for triads, any numeral with a 7 ("ii7", "V7",
 * "Imaj7", "viiø7") for the seventh chord, and "m6" for a minor sixth chord on the degree ("im6": Cm6 in C minor). The chord is the key's own, except where the numeral's case
 * says otherwise: in a minor key "V" is the major dominant (E in A minor) and "V7" the dominant seventh.
 * Quality marks (°, ø, +, maj) are not read.
 */
export function chordFromNumeral(tonic: string, numeral: string, mode: Extract<ScaleType, 'major' | 'minor'> = 'major'): DiatonicChord {
  const minorSixth = numeral.endsWith('m6');
  const core = numeral.replace(/m6$/, '').replace(/maj|[°ø+]|7/g, '');
  const degree = NUMERALS.indexOf(core.toUpperCase());
  if (degree < 0) throw new Error(`Bad Roman numeral: ${numeral}`);
  if (minorSixth) {
    const root = diatonicChords(tonic, mode)[degree].root;
    return { ...buildChord(root, 'min6'), degree, numeral: numeralFor(degree, 'min6') };
  }
  const sevenths = numeral.includes('7');
  const d = diatonicChords(tonic, mode, sevenths)[degree];
  const upper = core === core.toUpperCase();
  const quality: ChordQuality | null = upper && (d.quality === 'minor' || d.quality === 'min7') ? (sevenths ? 'dom7' : 'major')
    : !upper && (d.quality === 'major' || d.quality === 'dom7' || d.quality === 'maj7') ? (sevenths ? 'min7' : 'minor')
    : null;
  return quality ? { ...buildChord(d.root, quality), degree, numeral: numeralFor(degree, quality) } : d;
}
