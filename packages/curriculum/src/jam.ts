import { type ScaleType, type Spelled, SCALE_LABEL, chordFromNumeral, chordSymbol, closestVoicing, mod, noteName, pcOf, scaleNotes } from '@ppt/theory';
import { minorTonic } from './recipes';

/** A backing progression for Jam mode. Key-agnostic, like a drill template. */
export interface JamTemplate {
  id: string;
  title: string;
  /** Roman numerals in the jam's mode. In minor, a capital V is the major dominant. */
  numerals: string[];
  /** How many beats each chord lasts. */
  beats: number;
  /** Major (default) plays in the chosen key; minor plays in its parallel minor (C → C minor). */
  mode?: 'major' | 'minor';
  /** Scales to offer, first is the default. Default: by mode, see JAM_SCALES. */
  scales?: ScaleType[];
}

/** Scales offered for improvising, most forgiving first. */
export const JAM_SCALES: Record<'major' | 'minor', ScaleType[]> = {
  major: ['majorPentatonic', 'major'],
  minor: ['minorPentatonic', 'blues', 'minor'],
};
export const jamScales = (t: JamTemplate): ScaleType[] => t.scales ?? JAM_SCALES[t.mode ?? 'major'];

export interface JamChord {
  numeral: string;
  symbol: string;
  beats: number;
  /** Pitch classes of the chord tones, root first. */
  tones: number[];
  /** What the backing plays: a bass root (C2–B2) plus a voice-led close triad (C3–B3). */
  backing: number[];
  /** Chord tones from outside the key, each with the key note of the same letter it alters (B♭ → B in C minor's V). */
  altered: { from: number; to: number }[];
}

export interface Jam {
  id: string;
  title: string;
  subtitle: string;
  /** Spelling context: the key's scale (the chosen scale when it has seven notes). */
  context: Spelled[];
  /** Pitch classes of the scale to improvise with. While a chord plays, use `chordScaleTones`. */
  scaleTones: number[];
  chords: JamChord[];
}

const BASS_FLOOR = 36;                         // bass roots between C2 and B2
const CHORD_RANGE = { lo: 48, hi: 59 };        // backing triads between C3 and B3, below the right hand
const CHORD_CENTRE = 53;
const SEVEN_NOTE: ScaleType[] = ['major', 'minor', 'harmonicMinor'];

/** Turn a jam template into concrete chords in a key, with the scale to improvise with. */
export function expandJam(t: JamTemplate, key: string, scale: ScaleType): Jam {
  const mode = t.mode ?? 'major';
  const tonic = mode === 'minor' ? minorTonic(key) : key;
  const context = scaleNotes(tonic, SEVEN_NOTE.includes(scale) ? scale : mode);
  const keyNotes = scaleNotes(tonic, mode);
  let near: number[] | number = CHORD_CENTRE;
  const chords = t.numerals.map((numeral) => {
    const chord = chordFromNumeral(tonic, numeral, mode);
    const tones = chord.tones.map(pcOf);
    const v = closestVoicing(tones, near, CHORD_RANGE);
    near = v.midis;
    const altered = chord.tones.flatMap((n) => {
      const same = keyNotes.find((k) => k.letter === n.letter);
      return same && pcOf(same) !== pcOf(n) ? [{ from: pcOf(same), to: pcOf(n) }] : [];
    });
    return { numeral, symbol: chordSymbol(chord), beats: t.beats, tones, backing: [BASS_FLOOR + mod(tones[0] - BASS_FLOOR, 12), ...v.midis], altered };
  });
  const k = noteName(context[0]);
  return {
    id: `${t.id}.${key}`,
    title: `${t.title} in ${k} ${mode}`,
    subtitle: `Improvise with the ${k} ${SCALE_LABEL[scale]} scale`,
    context,
    scaleTones: scaleNotes(tonic, scale).map(pcOf),
    chords,
  };
}

/**
 * The scale to use while one chord plays. A chord tone from outside the key (the raised seventh of the
 * major V in a minor key) takes the place of the scale note it alters, so the lit notes never rub
 * against the chord: over E major in A minor, G♯ replaces G. Teachers give the same advice for
 * pentatonic and blues over a minor key's V.
 */
export function chordScaleTones(jam: Jam, chordIndex: number): number[] {
  return jam.scaleTones.map((pc) => jam.chords[chordIndex].altered.find((a) => a.from === pc)?.to ?? pc);
}

/** One note of a call phrase, in beats from the start of its bar. */
export interface PhraseNote {
  beat: number;
  midi: number;
  dur: number;
}

/** One-bar rhythms for a call, in beats; every one leaves the last beat free so the phrase breathes. */
const RHYTHMS = [[0, 1, 2], [0, 0.5, 1, 2], [0, 1, 1.5, 2], [0, 0.5, 1, 1.5, 2], [0.5, 1, 2, 2.5], [0, 1, 2, 2.5]];
/** Where calls are played: around middle C, inside the right hand's reach. */
export const PHRASE_RANGE = { lo: 60, hi: 76 };

/** Small seeded random number generator (mulberry32), so a phrase can be rebuilt from its seed. */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * A short call for call-and-response over one chord of a jam: three to five notes of the jam's scale (as it is over that chord),
 * moving by small steps, starting and ending on a chord tone. The same seed gives the same phrase.
 */
export function makePhrase(jam: Jam, chordIndex: number, seed: number, range = PHRASE_RANGE): PhraseNote[] {
  const rnd = random(seed);
  const pick = <T>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)];
  const chordTones = jam.chords[chordIndex].tones, scale = chordScaleTones(jam, chordIndex);
  const notes: number[] = [];
  for (let m = range.lo; m <= range.hi; m++) if (scale.includes(mod(m, 12))) notes.push(m);
  const isChordTone = (i: number): boolean => chordTones.includes(mod(notes[i], 12));
  // Start on a chord tone in the lower octave of the range (any scale note if the scale has none of them).
  const low = notes.map((_, i) => i).filter((i) => notes[i] < range.lo + 12);
  const starts = low.filter(isChordTone).length ? low.filter(isChordTone) : low;
  const rhythm = pick(RHYTHMS);
  let at = pick(starts);
  const path = [at];
  for (let k = 1; k < rhythm.length; k++) {
    at = Math.max(0, Math.min(notes.length - 1, at + pick([-2, -1, -1, 1, 1, 2])));
    path.push(at);
  }
  // Land on the nearest chord tone, if the scale has one.
  const last = path[path.length - 1];
  for (let d = 0; d < notes.length; d++) {
    const hit = [last - d, last + d].find((i) => i >= 0 && i < notes.length && isChordTone(i));
    if (hit != null) { path[path.length - 1] = hit; break; }
  }
  return rhythm.map((beat, k) => ({ beat, midi: notes[path[k]], dur: (rhythm[k + 1] ?? beat + 1) - beat }));
}
