import type { Exercise, ExpectedNote, Step } from '@ppt/exercise-engine';
import { type Finger, type Hand, chordFingering, fiveFingerFingering, scaleFingering } from '@ppt/fingering';
import {
  type DiatonicChord, type ScaleType, type Spelled, INVERSION_LABEL, chordFromNumeral, chordSymbol, closeVoicing, closestVoicing,
  diatonicChords, keySignature, mod, noteName, pcOf, pcOfName, scaleMidi, scaleNotes, spellMidi,
} from '@ppt/theory';

/** Which hand(s) play: left, right or both. */
export type HandChoice = 'L' | 'R' | 'B';
export const HAND_LABEL: Record<HandChoice, string> = { L: 'Left hand', R: 'Right hand', B: 'Both hands' };

/** A compact, key-agnostic description of a drill. `expand` turns it into concrete steps. */
export type Recipe =
  | { kind: 'fiveFinger'; quality: 'major' | 'minor'; direction: 'up' | 'upDown' }
  | { kind: 'scale'; direction: 'up' | 'upDown'; quality?: 'major' | 'harmonicMinor' }
  | { kind: 'triadInversions'; numeral: string }
  | { kind: 'diatonic'; sevenths?: boolean }
  | { kind: 'progression'; numerals: string[]; bass?: boolean }
  /** Left hand alone: the root of each chord, root and fifth together, or broken (root, fifth, octave, fifth). */
  | { kind: 'bassLine'; numerals: string[]; pattern: 'root' | 'rootFifth' | 'broken' };

export interface DrillTemplate {
  id: string;
  stage: number;
  title: string;
  recipe: Recipe;
  /** Hand choices this drill supports, in the order they unlock. */
  hands: HandChoice[];
  /** Drills that must be solid (in the first key) before this one unlocks. Default: the drill before it in curriculum order. */
  requires?: string[];
}

/** Key of progress tracking for one drill in one key for one hand, e.g. "scale.up.G.R". */
export const skillId = (drill: string, key: string, hand: HandChoice): string => `${drill}.${key}.${hand}`;

/** Octave of the tonic for single-line drills, and the pitch chords are voiced around. */
const OCTAVE: Record<Hand, number> = { L: 3, R: 4 };
const CENTRE: Record<Hand, number> = { L: 52, R: 64 };
const handsOf = (h: HandChoice): Hand[] => (h === 'B' ? ['L', 'R'] : [h]);

const note = (midi: number, hand: Hand, finger: Finger, ctx: Spelled[]): ExpectedNote => ({ midi, hand, finger, spelling: spellMidi(midi, ctx) });

function upDown<T>(items: T[], direction: 'up' | 'upDown'): T[] {
  return direction === 'up' ? items : [...items, ...items.slice(0, -1).reverse()];
}

/** Minor drills on these keys use the enharmonic tonic that is easier to read (C♯ minor, not D♭ minor). */
const MINOR_TONIC: Record<string, string> = { Db: 'C#', Ab: 'G#' };

/** The scale a drill is in, and its tonic: the key itself, or its parallel minor. */
function scaleOf(recipe: Recipe, key: string): { scale: ScaleType; tonic: string } {
  const scale: ScaleType = recipe.kind === 'fiveFinger' ? recipe.quality : recipe.kind === 'scale' ? recipe.quality ?? 'major' : 'major';
  return { scale, tonic: scale === 'major' ? key : MINOR_TONIC[key] ?? key };
}

/** Where left-hand bass notes sit: root between F2 and E3. */
const BASS_FLOOR = 41;

/** A melodic line played by one or both hands in parallel octaves. */
function lineSteps(key: string, mode: ScaleType, count: number, fingers: (h: Hand) => Finger[], hand: HandChoice, direction: 'up' | 'upDown', ctx: Spelled[]): Step[] {
  const hs = handsOf(hand);
  const lines = hs.map((h) => ({ h, midis: scaleMidi(key, mode, OCTAVE[h], count), f: fingers(h) }));
  const idx = upDown(Array.from({ length: count }, (_, i) => i), direction);
  return idx.map((i) => {
    const expect = lines.map((l) => note(l.midis[i], l.h, l.f[i], ctx));
    return { expect, dur: 1, label: noteName(expect[0].spelling), roman: String((i % 7) + 1), detail: `Scale degree ${(i % 7) + 1}` };
  });
}

function chordStep(chord: DiatonicChord, voicing: { midis: number[]; inversion: number }, hand: Hand, ctx: Spelled[], dur = 2): Step {
  const fingers = chordFingering(hand, voicing.inversion, voicing.midis.length, voicing.midis);
  return {
    expect: voicing.midis.map((m, i) => note(m, hand, fingers[i], ctx)),
    dur,
    label: chordSymbol(chord, voicing.inversion),
    roman: chord.numeral,
    detail: `${chord.numeral} · ${INVERSION_LABEL[voicing.inversion]}`,
  };
}

const BASS_PATTERN = {
  root: { title: 'Bass roots', what: 'the root of each chord' },
  rootFifth: { title: 'Root and fifth', what: 'root and fifth together' },
  broken: { title: 'Broken chords', what: 'root, fifth, octave, fifth' },
} as const;

function describe(recipe: Recipe, key: string): { title: string; what: string; kind: Exercise['kind'] } {
  const { tonic } = scaleOf(recipe, key);
  const k = noteName(scaleNotes(tonic)[0]);
  const prog = (numerals: string[]): string => `${numerals.join(' – ')} in ${k} major`;
  switch (recipe.kind) {
    case 'fiveFinger': return { title: `${k} ${recipe.quality} five-finger pattern`, what: recipe.direction === 'up' ? 'up' : 'up and down', kind: 'sequence' };
    case 'scale': return {
      title: `${k} ${recipe.quality === 'harmonicMinor' ? 'harmonic minor' : 'major'} scale`,
      what: recipe.direction === 'up' ? 'one octave up' : 'one octave up and down',
      kind: 'sequence',
    };
    case 'triadInversions': return { title: `${chordSymbol(chordFromNumeral(key, recipe.numeral))} triad inversions`, what: 'root position, first, second, root', kind: 'chords' };
    case 'diatonic': return recipe.sevenths
      ? { title: `Seventh chords of ${k} major`, what: 'Imaj7 to viiø7 in root position, then Imaj7', kind: 'chords' }
      : { title: `Chords of ${k} major`, what: 'I to vii° in root position', kind: 'chords' };
    case 'progression': return { title: prog(recipe.numerals), what: recipe.bass ? 'bass note + closest voicings' : 'closest voicings', kind: 'chords' };
    case 'bassLine': return {
      title: `${BASS_PATTERN[recipe.pattern].title}: ${prog(recipe.numerals)}`,
      what: BASS_PATTERN[recipe.pattern].what,
      kind: recipe.pattern === 'broken' ? 'sequence' : 'chords',
    };
  }
}

/** Title and subtitle of a drill in a key for a hand, without building its steps. */
export function describeSkill(template: DrillTemplate, key: string, hand: HandChoice): { title: string; subtitle: string } {
  const d = describe(template.recipe, key);
  return { title: d.title, subtitle: `${HAND_LABEL[hand]} · ${d.what}` };
}

/** Turn a template into a concrete exercise in a key, for a hand choice. */
export function expand(template: DrillTemplate, key: string, hand: HandChoice): Exercise {
  const { recipe } = template;
  const { scale, tonic } = scaleOf(recipe, key);
  const ctx = scaleNotes(tonic, scale);
  const d = describe(recipe, key);
  let steps: Step[];

  switch (recipe.kind) {
    case 'fiveFinger':
      steps = lineSteps(tonic, scale, 5, fiveFingerFingering, hand, recipe.direction, ctx);
      break;
    case 'scale': {
      const kind = recipe.quality ?? 'major';
      steps = lineSteps(tonic, scale, 8, (h) => scaleFingering(kind, pcOfName(tonic), h)!, hand, recipe.direction, ctx);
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
    case 'diatonic': {
      // Triads end on I an octave up; sevenths return to the first I, since an octave up would leave the 49-key range.
      const chords = diatonicChords(key, 'major', !!recipe.sevenths);
      const lift = recipe.sevenths ? 0 : 12;
      steps = [...chords, chords[0]].map((chord, n) => {
        const perHand = handsOf(hand).map((h) => {
          const floor = CENTRE[h] - 12;
          const tonicMidi = floor + mod(pcOf(chords[0].root) - floor, 12);
          return chordStep(chord, closeVoicing(chord.tones.map(pcOf), 0, tonicMidi + mod(pcOf(chord.root) - tonicMidi, 12) + (n === 7 ? lift : 0)), h, ctx);
        });
        return { ...perHand[0], expect: perHand.flatMap((s) => s.expect) };
      });
      break;
    }
    case 'progression': {
      const chordHands: Hand[] = recipe.bass ? ['R'] : handsOf(hand);
      const prev: Partial<Record<Hand, number[]>> = {};
      steps = recipe.numerals.map((numeral) => {
        const chord = chordFromNumeral(key, numeral);
        const pcs = chord.tones.map(pcOf);
        const perHand = chordHands.map((h) => {
          const v = closestVoicing(pcs, prev[h] ?? CENTRE[h]);
          prev[h] = v.midis;
          return chordStep(chord, v, h, ctx);
        });
        const expect = perHand.flatMap((s) => s.expect);
        if (recipe.bass) {
          const bass = 41 + mod(pcs[0] - 41, 12);             // root between F2 and E3
          expect.unshift(note(bass, 'L', 5, ctx));
        }
        return { ...perHand[0], expect };
      });
      break;
    }
    case 'bassLine': {
      const L = (m: number, f: Finger): ExpectedNote => note(m, 'L', f, ctx);
      steps = recipe.numerals.flatMap((numeral): Step[] => {
        const chord = chordFromNumeral(key, numeral);
        const root = BASS_FLOOR + mod(pcOf(chord.root) - BASS_FLOOR, 12);
        const fifth = root + mod(pcOf(chord.tones[2]) - pcOf(chord.root), 12);
        const symbol = chordSymbol(chord);
        if (recipe.pattern === 'root') return [{ expect: [L(root, 5)], dur: 2, label: symbol, roman: numeral, detail: `${numeral} · root` }];
        if (recipe.pattern === 'rootFifth') return [{ expect: [L(root, 5), L(fifth, 1)], dur: 2, label: symbol, roman: numeral, detail: `${numeral} · root and fifth` }];
        return ([[root, 5, 'root'], [fifth, 2, 'fifth'], [root + 12, 1, 'octave'], [fifth, 2, 'fifth']] as const).map(([m, f, what], i) => ({
          expect: [L(m, f)], dur: 1, label: noteName(spellMidi(m, ctx)), roman: i === 0 ? numeral : '·', detail: `${symbol} · ${what}`,
        }));
      });
      break;
    }
  }

  return {
    id: skillId(template.id, key, hand),
    skill: skillId(template.id, key, hand),
    ...describeSkill(template, key, hand),
    kind: d.kind,
    context: ctx,
    signature: keySignature(tonic, scale),
    steps,
  };
}
