import type { Exercise, ExpectedNote, Step } from '@ppt/exercise-engine';
import { type Finger, type Hand, chordFingering, fiveFingerFingering, majorScaleFingering } from '@ppt/fingering';
import {
  type DiatonicChord, type Spelled, INVERSION_LABEL, chordFromNumeral, chordSymbol, closeVoicing, closestVoicing,
  diatonicChords, mod, noteName, pcOf, pcOfName, scaleMidi, scaleNotes, spellMidi,
} from '@ppt/theory';

/** Which hand(s) play: left, right or both. */
export type HandChoice = 'L' | 'R' | 'B';
export const HAND_LABEL: Record<HandChoice, string> = { L: 'Left hand', R: 'Right hand', B: 'Both hands' };

/** A compact, key-agnostic description of a drill. `expand` turns it into concrete steps. */
export type Recipe =
  | { kind: 'fiveFinger'; quality: 'major' | 'minor'; direction: 'up' | 'upDown' }
  | { kind: 'scale'; direction: 'up' | 'upDown' }
  | { kind: 'triadInversions'; numeral: string }
  | { kind: 'diatonic' }
  | { kind: 'progression'; numerals: string[]; bass?: boolean };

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

/** A melodic line played by one or both hands in parallel octaves. */
function lineSteps(key: string, mode: 'major' | 'minor', count: number, fingers: (h: Hand) => Finger[], hand: HandChoice, direction: 'up' | 'upDown', ctx: Spelled[]): Step[] {
  const hs = handsOf(hand);
  const lines = hs.map((h) => ({ h, midis: scaleMidi(key, mode, OCTAVE[h], count), f: fingers(h) }));
  const idx = upDown(Array.from({ length: count }, (_, i) => i), direction);
  return idx.map((i) => {
    const expect = lines.map((l) => note(l.midis[i], l.h, l.f[i], ctx));
    return { expect, dur: 1, label: noteName(expect[0].spelling), roman: String((i % 7) + 1), detail: `Scale degree ${(i % 7) + 1}` };
  });
}

function chordStep(chord: DiatonicChord, voicing: { midis: number[]; inversion: number }, hand: Hand, ctx: Spelled[], dur = 2): Step {
  const fingers = chordFingering(hand, voicing.inversion, voicing.midis.length);
  return {
    expect: voicing.midis.map((m, i) => note(m, hand, fingers[i], ctx)),
    dur,
    label: chordSymbol(chord, voicing.inversion),
    roman: chord.numeral,
    detail: `${chord.numeral} · ${INVERSION_LABEL[voicing.inversion]}`,
  };
}

function describe(recipe: Recipe, key: string): { title: string; what: string; kind: Exercise['kind'] } {
  const k = noteName(scaleNotes(key)[0]);
  switch (recipe.kind) {
    case 'fiveFinger': return { title: `${k} ${recipe.quality} five-finger pattern`, what: recipe.direction === 'up' ? 'up' : 'up and down', kind: 'sequence' };
    case 'scale': return { title: `${k} major scale`, what: recipe.direction === 'up' ? 'one octave up' : 'one octave up and down', kind: 'sequence' };
    case 'triadInversions': return { title: `${chordSymbol(chordFromNumeral(key, recipe.numeral))} triad inversions`, what: 'root position, first, second, root', kind: 'chords' };
    case 'diatonic': return { title: `Chords of ${k} major`, what: 'I to vii° in root position', kind: 'chords' };
    case 'progression': return { title: `${recipe.numerals.join(' – ')} in ${k} major`, what: recipe.bass ? 'bass note + closest voicings' : 'closest voicings', kind: 'chords' };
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
  const mode = recipe.kind === 'fiveFinger' ? recipe.quality : 'major';
  const ctx = scaleNotes(key, mode);
  const d = describe(recipe, key);
  let steps: Step[];

  switch (recipe.kind) {
    case 'fiveFinger':
      steps = lineSteps(key, mode, 5, fiveFingerFingering, hand, recipe.direction, ctx);
      break;
    case 'scale':
      steps = lineSteps(key, 'major', 8, (h) => majorScaleFingering(pcOfName(key), h)!, hand, recipe.direction, ctx);
      break;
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
      const chords = diatonicChords(key);
      steps = [...chords, chords[0]].map((chord, n) => {
        const perHand = handsOf(hand).map((h) => {
          const floor = CENTRE[h] - 12;
          const tonic = floor + mod(pcOf(chords[0].root) - floor, 12);
          return chordStep(chord, closeVoicing(chord.tones.map(pcOf), 0, tonic + mod(pcOf(chord.root) - tonic, 12) + (n === 7 ? 12 : 0)), h, ctx);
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
  }

  return {
    id: skillId(template.id, key, hand),
    skill: skillId(template.id, key, hand),
    ...describeSkill(template, key, hand),
    kind: d.kind,
    context: ctx,
    steps,
  };
}
