import type { JamTemplate } from './jam';
import type { DrillTemplate, HandChoice } from './recipes';

export interface Stage {
  n: number;
  title: string;
  blurb: string;
}

export const STAGES: Stage[] = [
  { n: 1, title: 'Five-finger patterns', blurb: 'One finger per key. Learn the hand shape and the sound of major and minor.' },
  { n: 2, title: 'Scales', blurb: 'One-octave major scales with thumb-under and cross-over.' },
  { n: 3, title: 'Triads', blurb: 'Three-note chords and their inversions.' },
  { n: 4, title: 'Chords in a key', blurb: 'The seven chords that belong to a key, by Roman numeral.' },
  { n: 5, title: 'Progressions', blurb: 'Common chord progressions with the smoothest hand movement.' },
  { n: 6, title: 'Two hands, two jobs', blurb: 'Left hand holds the bass while the right hand plays the chords.' },
  { n: 8, title: 'Widening', blurb: 'Harmonic minor scales and seventh chords.' },
];

const LRB: HandChoice[] = ['R', 'L', 'B'];
const prog = (id: string, numerals: string[]): DrillTemplate[] => [
  { id: `prog.${id}`, stage: 5, title: numerals.join(' – '), recipe: { kind: 'progression', numerals }, hands: ['R', 'L'] },
  { id: `bass.${id}`, stage: 6, title: `${numerals.join(' – ')} with bass`, recipe: { kind: 'progression', numerals, bass: true }, hands: ['B'], requires: [`prog.${id}`, 'lh.root.1451'] },
];

/** Every drill the app offers. Each one works in all 12 major keys. */
export const DRILLS: DrillTemplate[] = [
  { id: 'five.major', stage: 1, title: 'Major five-finger pattern', recipe: { kind: 'fiveFinger', quality: 'major', direction: 'upDown' }, hands: LRB },
  { id: 'five.minor', stage: 1, title: 'Minor five-finger pattern', recipe: { kind: 'fiveFinger', quality: 'minor', direction: 'upDown' }, hands: LRB },
  { id: 'scale.up', stage: 2, title: 'Major scale, up', recipe: { kind: 'scale', direction: 'up' }, hands: LRB },
  { id: 'scale.updown', stage: 2, title: 'Major scale, up and down', recipe: { kind: 'scale', direction: 'upDown' }, hands: LRB },
  { id: 'triad.I', stage: 3, title: 'Major triad inversions (I)', recipe: { kind: 'triadInversions', numeral: 'I' }, hands: LRB },
  { id: 'triad.vi', stage: 3, title: 'Minor triad inversions (vi)', recipe: { kind: 'triadInversions', numeral: 'vi' }, hands: LRB },
  { id: 'diatonic', stage: 4, title: 'All seven chords of the key', recipe: { kind: 'diatonic' }, hands: LRB },
  // Stage 6 starts with the left hand alone; listed before the progressions so it sorts ahead of the "with bass" drills.
  { id: 'lh.root.1451', stage: 6, title: 'Left-hand roots: I – IV – V – I', recipe: { kind: 'bassLine', numerals: ['I', 'IV', 'V', 'I'], pattern: 'root' }, hands: ['L'], requires: ['prog.1451'] },
  { id: 'lh.fifth.1564', stage: 6, title: 'Root and fifth: I – V – vi – IV', recipe: { kind: 'bassLine', numerals: ['I', 'V', 'vi', 'IV'], pattern: 'rootFifth' }, hands: ['L'] },
  { id: 'lh.broken.1451', stage: 6, title: 'Broken chords: I – IV – V – I', recipe: { kind: 'bassLine', numerals: ['I', 'IV', 'V', 'I'], pattern: 'broken' }, hands: ['L'] },
  ...prog('1451', ['I', 'IV', 'V', 'I']),
  ...prog('1564', ['I', 'V', 'vi', 'IV']),
  ...prog('6415', ['vi', 'IV', 'I', 'V']),
  ...prog('251', ['ii', 'V', 'I']),
  { id: 'minor.up', stage: 8, title: 'Harmonic minor scale, up', recipe: { kind: 'scale', quality: 'harmonicMinor', direction: 'up' }, hands: LRB, requires: ['scale.updown'] },
  { id: 'minor.updown', stage: 8, title: 'Harmonic minor scale, up and down', recipe: { kind: 'scale', quality: 'harmonicMinor', direction: 'upDown' }, hands: LRB },
  { id: 'seventh.diatonic', stage: 8, title: 'Seventh chords of the key', recipe: { kind: 'diatonic', sevenths: true }, hands: LRB, requires: ['diatonic'] },
  { id: 'prog7.251', stage: 8, title: 'ii7 – V7 – Imaj7', recipe: { kind: 'progression', numerals: ['ii7', 'V7', 'Imaj7'] }, hands: ['R', 'L'], requires: ['prog.251'] },
];

export const drillById = (id: string): DrillTemplate | undefined => DRILLS.find((d) => d.id === id);

/** Backing progressions for Jam mode. Each works in all 12 major keys. */
export const JAMS: JamTemplate[] = [
  { id: 'jam.1564', title: 'I – V – vi – IV', numerals: ['I', 'V', 'vi', 'IV'], beats: 4 },
  { id: 'jam.1451', title: 'I – IV – V – I', numerals: ['I', 'IV', 'V', 'I'], beats: 4 },
  { id: 'jam.6415', title: 'vi – IV – I – V', numerals: ['vi', 'IV', 'I', 'V'], beats: 4 },
  { id: 'jam.251', title: 'ii – V – I', numerals: ['ii', 'V', 'I', 'I'], beats: 4 },
  { id: 'jam.1645', title: 'I – vi – IV – V', numerals: ['I', 'vi', 'IV', 'V'], beats: 4 },
];
