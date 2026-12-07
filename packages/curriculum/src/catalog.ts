import type { JamTemplate } from './jam';
import type { DrillTemplate, HandChoice } from './recipes';
import { PIECE_DRILLS } from './pieceCatalog';

export interface Stage {
  n: number;
  title: string;
  blurb: string;
}

/** How a test item is shown: from memory (the name alone), from the staff alone, or by ear. */
export type GateSection = 'memory' | 'staff' | 'listening';

/**
 * A stage test: what it draws items from and how they are played. Content data; the rules that use it
 * (when it opens, passing, sending back, spot checks) are in packages/gates. See docs/07-gates.md.
 */
export interface GateSpec {
  /** The stage it closes; the next stage's new skills open once it is passed. */
  stage: number;
  /** Drills, keys and hands in the test set. Each must be solid before the test first opens. */
  set: { drills: string[]; keys: string[]; hands: HandChoice[] }[];
  /** Items drawn for each section, earlier stages' items included. */
  sections: { see: GateSection; items: number }[];
  /** Tempo items are played at this speed, one step a beat; none for Wait timing. */
  bpm?: number;
}

export const STAGES: Stage[] = [
  { n: 0, title: 'Orientation', blurb: 'Finger numbers, finding notes by name, and the same note in every octave.' },
  { n: 1, title: 'Five-finger patterns', blurb: 'One finger per key. Learn the hand shape and the sound of major and minor.' },
  { n: 2, title: 'Scales', blurb: 'One-octave major scales with thumb-under and cross-over.' },
  { n: 3, title: 'Triads', blurb: 'Three-note chords and their inversions.' },
  { n: 4, title: 'Chords in a key', blurb: 'The seven chords that belong to a key, by Roman numeral.' },
  { n: 5, title: 'Progressions', blurb: 'Common chord progressions with the smoothest hand movement.' },
  { n: 6, title: 'Two hands, two jobs', blurb: 'Left hand holds the bass while the right hand plays the chords.' },
  { n: 8, title: 'Widening', blurb: 'Harmonic minor and two-octave scales, seventh chords, left-hand shells, and progressions in minor keys.' },
];

const LRB: HandChoice[] = ['R', 'L', 'B'];
/** Touch drills are in three keys: the touch is the same in every key, and each key's fingering has its own drill. */
const TOUCH_KEYS = ['C', 'G', 'F'];
const SCALE_UPDOWN = { kind: 'scale', direction: 'upDown' } as const;
const FIVE_UPDOWN = { kind: 'fiveFinger', quality: 'major', direction: 'upDown' } as const;
const prog = (id: string, numerals: string[], requires?: string[]): DrillTemplate[] => [
  { id: `prog.${id}`, stage: 5, title: numerals.join(' – '), recipe: { kind: 'progression', numerals }, hands: ['R', 'L'], ...(requires ? { requires } : {}) },
  { id: `bass.${id}`, stage: 6, title: `${numerals.join(' – ')} with bass`, recipe: { kind: 'progression', numerals, bass: true }, hands: ['B'], requires: [`prog.${id}`, 'lh.root.1451'] },
];

/** Every drill the app offers. Each one works in all 12 major keys. */
export const DRILLS: DrillTemplate[] = [
  { id: 'orient.fingers', stage: 0, title: 'Finger numbers', recipe: { kind: 'fingerNumbers' }, hands: ['R', 'L'] },
  { id: 'orient.find', stage: 0, title: 'Find the notes', recipe: { kind: 'findNotes' }, hands: ['R'], recall: true },
  { id: 'orient.octaves', stage: 0, title: 'Every octave', recipe: { kind: 'octaves' }, hands: ['B'], recall: true },
  { id: 'five.major', stage: 1, title: 'Major five-finger pattern', recipe: { kind: 'fiveFinger', quality: 'major', direction: 'upDown' }, hands: LRB },
  { id: 'five.minor', stage: 1, title: 'Minor five-finger pattern', recipe: { kind: 'fiveFinger', quality: 'minor', direction: 'upDown' }, hands: LRB },
  // Listening (docs/07-gates.md): the exam boards' aural tests, from the stage where the sound is first played.
  { id: 'hear.five', stage: 1, title: 'Major or minor? (by ear)', recipe: { kind: 'hearQuality', of: 'five' }, hands: ['R'], requires: ['five.minor'] },
  { id: 'echo.3', stage: 1, title: 'Play it back: 3 notes', recipe: { kind: 'playBack', notes: 3 }, hands: ['R', 'L'], requires: ['hear.five'] },
  // Naming intervals, as the RCM's ear tests add them level by level (stage n is RCM Level n): one skill each, in C
  // only, since an interval sounds the same from any note; each question starts on a new note.
  { id: 'hear.int1', stage: 1, title: 'Minor or major 3rd? (by ear)', recipe: { kind: 'hearInterval', intervals: [3, 4] }, hands: ['R'], keys: ['C'], requires: ['hear.five'] },
  // Clapping back a rhythm: in one key only, since a rhythm is the same in every key.
  { id: 'clap.1', stage: 1, title: 'Clap back a rhythm (by ear)', recipe: { kind: 'clapBack', level: 1 }, hands: ['R'], keys: ['C'], requires: ['hear.five'] },
  // Sight-reading (docs/07-gates.md): the exam boards' unseen tests, a new tune every run in the five-finger position.
  { id: 'sight.five', stage: 1, title: 'Sight-reading: five-finger tunes', recipe: { kind: 'sightRead', level: 1 }, hands: ['R', 'L'], requires: ['five.major'] },
  { id: 'scale.up', stage: 2, title: 'Major scale, up', recipe: { kind: 'scale', direction: 'up' }, hands: LRB },
  { id: 'scale.updown', stage: 2, title: 'Major scale, up and down', recipe: { kind: 'scale', direction: 'upDown' }, hands: LRB },
  { id: 'echo.4', stage: 2, title: 'Play it back: 4 notes', recipe: { kind: 'playBack', notes: 4 }, hands: ['R', 'L'], requires: ['echo.3', 'scale.up'] },
  { id: 'clap.2', stage: 2, title: 'Clap back a rhythm with eighth notes (by ear)', recipe: { kind: 'clapBack', level: 2 }, hands: ['R'], keys: ['C'], requires: ['clap.1', 'scale.up'] },
  { id: 'hear.int2', stage: 2, title: 'Intervals: 3rds and 5th (by ear)', recipe: { kind: 'hearInterval', intervals: [3, 4, 7] }, hands: ['R'], keys: ['C'], requires: ['hear.int1', 'scale.up'] },
  // Hearing how a tune is played, as ABRSM's aural test D asks: at Initial, one thing (loud or quiet, or smooth or
  // detached); at Grade 1, both, with sudden and gradual changes of loudness. In C only: it sounds the same in any key.
  { id: 'hear.touch1', stage: 2, title: 'Loud or soft? Smooth or detached? (by ear)', recipe: { kind: 'hearTouch', level: 1 }, hands: ['R'], keys: ['C'], requires: ['hear.five', 'scale.up'] },
  { id: 'sight.rhythm', stage: 2, title: 'Sight-reading: tunes with rhythm', recipe: { kind: 'sightRead', level: 2 }, hands: ['R', 'L'], requires: ['sight.five', 'scale.up'] },
  // Minor tunes in the minor five-finger position, from A and D minor as the exam boards start (MINOR_KEY_ORDER).
  { id: 'sight.minor', stage: 2, title: 'Sight-reading: minor tunes', recipe: { kind: 'sightRead', level: 2, mode: 'minor' }, hands: ['R', 'L'], requires: ['sight.rhythm', 'five.minor'] },
  // Touch: the marks sight-reading brings in (legato and staccato, forte and piano, accents, then crescendo and
  // diminuendo), practised on the five-finger pattern, the scale, broken chords and two octaves, on their own unlock
  // line. Judged from a MIDI keyboard's key speed and key releases (`touchMarks`).
  { id: 'touch.five.legato', stage: 2, title: 'Five-finger pattern: legato up, staccato down', recipe: FIVE_UPDOWN, hands: LRB, keys: TOUCH_KEYS, touch: 'legatoStaccato', requires: ['five.major'] },
  { id: 'touch.five.terrace', stage: 2, title: 'Five-finger pattern: forte up, piano down', recipe: FIVE_UPDOWN, hands: LRB, keys: TOUCH_KEYS, touch: 'terrace' },
  { id: 'touch.legato', stage: 2, title: 'Scale: legato up, staccato down', recipe: SCALE_UPDOWN, hands: LRB, keys: TOUCH_KEYS, touch: 'legatoStaccato', requires: ['scale.updown', 'touch.five.terrace'] },
  { id: 'touch.accent3', stage: 2, title: 'Scale in threes, accented', recipe: SCALE_UPDOWN, hands: LRB, keys: TOUCH_KEYS, touch: 'accents3' },
  // Triads (docs/09-tracks.md): major and minor on the key note, then inversions, then broken in each position.
  { id: 'triad.mm', stage: 3, title: 'Major and minor triads', recipe: { kind: 'chordKinds', qualities: ['major', 'minor'], back: true }, hands: ['R', 'L'] },
  { id: 'triad.I', stage: 3, title: 'Major triad inversions (I)', recipe: { kind: 'triadInversions', numeral: 'I' }, hands: LRB },
  { id: 'triad.vi', stage: 3, title: 'Minor triad inversions (vi)', recipe: { kind: 'triadInversions', numeral: 'vi' }, hands: LRB },
  { id: 'triad.broken', stage: 3, title: 'Broken triads in each position (I)', recipe: { kind: 'brokenTriad', numeral: 'I' }, hands: LRB, requires: ['triad.I'] },
  { id: 'hear.triad', stage: 3, title: 'Major or minor triad? (by ear)', recipe: { kind: 'hearQuality', of: 'triad' }, hands: ['R'], requires: ['triad.vi', 'hear.five'] },
  // Sight-reading grows as the RCM's piano sight-reading tests do: the tune passed between the hands (Level 1), past
  // the five-finger position (Level 2), hands together for four bars (Levels 3 and 4), then eight (Level 5).
  { id: 'sight.divided', stage: 3, title: 'Sight-reading: tunes between the hands', recipe: { kind: 'sightRead', level: 3 }, hands: ['B'], requires: ['sight.rhythm', 'five.major'] },
  { id: 'hear.int3', stage: 3, title: 'Intervals: 3rds, 4th and 5th (by ear)', recipe: { kind: 'hearInterval', intervals: [3, 4, 5, 7] }, hands: ['R'], keys: ['C'], requires: ['hear.int2', 'triad.I'] },
  { id: 'diatonic', stage: 4, title: 'All seven chords of the key', recipe: { kind: 'diatonic' }, hands: LRB, requires: ['triad.vi'] },
  { id: 'diatonic.inv1', stage: 4, title: 'Chords of the key in first inversion', recipe: { kind: 'diatonic', inversion: 1 }, hands: LRB },
  { id: 'diatonic.inv2', stage: 4, title: 'Chords of the key in second inversion', recipe: { kind: 'diatonic', inversion: 2 }, hands: LRB },
  // All four kinds of triad, beside the chords of the key, where the diminished vii° first appears.
  { id: 'kinds.triads', stage: 4, title: 'Augmented, major, minor, diminished', recipe: { kind: 'chordKinds', qualities: ['augmented', 'major', 'minor', 'diminished'] }, hands: ['R', 'L'], requires: ['diatonic'] },
  { id: 'arp.major', stage: 4, title: 'Major arpeggio, one octave', recipe: { kind: 'arpeggio', quality: 'major' }, hands: LRB, requires: ['triad.broken'] },
  { id: 'arp.minor', stage: 4, title: 'Minor arpeggio, one octave', recipe: { kind: 'arpeggio', quality: 'minor' }, hands: LRB, requires: ['arp.major', 'triad.mm'] },
  { id: 'echo.5', stage: 4, title: 'Play it back: 5 notes', recipe: { kind: 'playBack', notes: 5 }, hands: ['R', 'L'], requires: ['echo.4', 'diatonic'] },
  { id: 'sight.wider', stage: 4, title: 'Sight-reading: wider tunes between the hands', recipe: { kind: 'sightRead', level: 4 }, hands: ['B'], requires: ['sight.divided', 'scale.updown'] },
  { id: 'hear.int4', stage: 4, title: 'Intervals up to the octave (by ear)', recipe: { kind: 'hearInterval', intervals: [3, 4, 5, 7, 12] }, hands: ['R'], keys: ['C'], requires: ['hear.int3', 'diatonic'] },
  { id: 'hear.touch2', stage: 4, title: 'How loud, and smooth or detached? (by ear)', recipe: { kind: 'hearTouch', level: 2 }, hands: ['R'], keys: ['C'], requires: ['hear.touch1', 'diatonic'] },
  { id: 'touch.swell', stage: 4, title: 'Scale: crescendo up, diminuendo down', recipe: SCALE_UPDOWN, hands: LRB, keys: TOUCH_KEYS, touch: 'swell' },
  { id: 'touch.accent4', stage: 4, title: 'Scale in fours, accented', recipe: SCALE_UPDOWN, hands: LRB, keys: TOUCH_KEYS, touch: 'accents4' },
  // Stage 6 starts with the left hand alone; listed before the progressions so it sorts ahead of the "with bass" drills.
  { id: 'lh.root.1451', stage: 6, title: 'Left-hand roots: I – IV – V – I', recipe: { kind: 'bassLine', numerals: ['I', 'IV', 'V', 'I'], pattern: 'root' }, hands: ['L'], requires: ['prog.1451'] },
  { id: 'lh.fifth.1564', stage: 6, title: 'Root and fifth: I – V – vi – IV', recipe: { kind: 'bassLine', numerals: ['I', 'V', 'vi', 'IV'], pattern: 'rootFifth' }, hands: ['L'] },
  { id: 'lh.octave.6415', stage: 6, title: 'Root and octave: vi – IV – I – V', recipe: { kind: 'bassLine', numerals: ['vi', 'IV', 'I', 'V'], pattern: 'octave' }, hands: ['L'] },
  { id: 'lh.broken.1451', stage: 6, title: 'Broken chords: I – IV – V – I', recipe: { kind: 'bassLine', numerals: ['I', 'IV', 'V', 'I'], pattern: 'broken' }, hands: ['L'] },
  ...prog('1451', ['I', 'IV', 'V', 'I'], ['diatonic']),
  ...prog('1564', ['I', 'V', 'vi', 'IV']),
  ...prog('6415', ['vi', 'IV', 'I', 'V']),
  ...prog('251', ['ii', 'V', 'I']),
  // Method books bring in V7 early, between triads; the full four-note chords come in stage 8.
  { id: 'prog.145v7', stage: 5, title: 'I – IV – V7 – I', recipe: { kind: 'progression', numerals: ['I', 'IV', 'V7', 'I'] }, hands: ['R', 'L'], requires: ['prog.1451'] },
  // Hearing the primary chords: RCM Level 5 names I – IV – I or I – V – I heard twice; four chords is our next step.
  // Legato pedalling (a change as each chord sounds) on the chords just learned, in the hand that plays them.
  { id: 'touch.pedal', stage: 5, title: 'I – IV – V – I with legato pedal', recipe: { kind: 'progression', numerals: ['I', 'IV', 'V', 'I'] }, hands: ['R', 'L'], keys: TOUCH_KEYS, touch: 'pedal', requires: ['prog.1451', 'touch.swell'] },
  { id: 'hear.cadence', stage: 5, title: 'I – IV – I or I – V – I? (by ear)', recipe: { kind: 'hearChords', chords: 3 }, hands: ['R'], requires: ['prog.1451', 'hear.triad'] },
  { id: 'hear.int5', stage: 5, title: 'Intervals with 6ths, then together (by ear)', recipe: { kind: 'hearInterval', intervals: [3, 4, 5, 7, 8, 9, 12], together: true }, hands: ['R'], keys: ['C'], requires: ['hear.int4', 'prog.1451'] },
  // RCM Level 5's chord test: major, minor or dominant 7th, in root position, played once with its notes together.
  { id: 'hear.dom7', stage: 5, title: 'Major, minor or dominant 7th? (by ear)', recipe: { kind: 'hearChordQuality', qualities: ['major', 'minor', 'dom7'] }, hands: ['R'], keys: ['C'], requires: ['hear.triad', 'prog.145v7'] },
  { id: 'sight.together', stage: 5, title: 'Sight-reading: hands together', recipe: { kind: 'sightRead', level: 5 }, hands: ['B'], requires: ['sight.wider'] },
  { id: 'hear.int6', stage: 6, title: 'Intervals with 2nds, then together (by ear)', recipe: { kind: 'hearInterval', intervals: [1, 2, 3, 4, 5, 7, 8, 9, 12], together: true }, hands: ['R'], keys: ['C'], requires: ['hear.int5', 'bass.1451'] },
  { id: 'sight.eight', stage: 6, title: 'Sight-reading: eight bars, hands together', recipe: { kind: 'sightRead', level: 6 }, hands: ['B'], requires: ['sight.together', 'bass.1451'] },
  { id: 'hear.chords4', stage: 6, title: 'Which chords? Four chords (by ear)', recipe: { kind: 'hearChords', chords: 4 }, hands: ['R'], requires: ['hear.cadence', 'bass.1451'] },
  // ABRSM Grade 2's aural test D: one of dynamics or articulation, then the tempo.
  { id: 'hear.touch3', stage: 6, title: 'Getting slower or faster? (by ear)', recipe: { kind: 'hearTouch', level: 3 }, hands: ['R'], keys: ['C'], requires: ['hear.touch2', 'bass.1451'] },
  // Stage 6 exit check: the left hand keeps the bass going while the right hand plays chord tones in time.
  { id: 'tones.1564', stage: 6, title: 'Bass and chord tones: I – V – vi – IV', recipe: { kind: 'bassAndTones', numerals: ['I', 'V', 'vi', 'IV'] }, hands: ['B'], requires: ['bass.1564', 'lh.broken.1451'] },
  { id: 'touch.broken', stage: 6, title: 'Broken chords, roots accented: I – IV – V – I', recipe: { kind: 'bassLine', numerals: ['I', 'IV', 'V', 'I'], pattern: 'broken' }, hands: ['L'], keys: TOUCH_KEYS, touch: 'brokenChords', requires: ['lh.broken.1451', 'touch.accent4'] },
  { id: 'minor.up', stage: 8, title: 'Harmonic minor scale, up', recipe: { kind: 'scale', quality: 'harmonicMinor', direction: 'up' }, hands: LRB, requires: ['scale.updown'] },
  { id: 'minor.updown', stage: 8, title: 'Harmonic minor scale, up and down', recipe: { kind: 'scale', quality: 'harmonicMinor', direction: 'upDown' }, hands: LRB },
  { id: 'seventh.diatonic', stage: 8, title: 'Seventh chords of the key', recipe: { kind: 'diatonic', sevenths: true }, hands: LRB, requires: ['diatonic'] },
  { id: 'prog7.251', stage: 8, title: 'ii7 – V7 – Imaj7', recipe: { kind: 'progression', numerals: ['ii7', 'V7', 'Imaj7'] }, hands: ['R', 'L'], requires: ['prog.251'] },
  // Intervals by ear as RCM Levels 7 and 8 add them: the 7ths, then the tritone, so every interval to the octave.
  { id: 'hear.int7', stage: 8, title: 'Intervals with 7ths, then together (by ear)', recipe: { kind: 'hearInterval', intervals: [1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12], together: true }, hands: ['R'], keys: ['C'], requires: ['hear.int6', 'seventh.diatonic'] },
  { id: 'hear.int8', stage: 8, title: 'Every interval to the octave (by ear)', recipe: { kind: 'hearInterval', intervals: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], together: true }, hands: ['R'], keys: ['C'], requires: ['hear.int7', 'prog7.251'] },
  // The seventh chords stage 8 plays, named by ear. Our own step past the RCM's Level 5 test, so not in the stage 8 test.
  // Every kind of chord the RCM's ear tests ask by Level 8 (augmented, diminished 7th), played before it is named by ear:
  // on one root, each a half step lower in one note than the last.
  { id: 'kinds.sevenths', stage: 8, title: 'Major 7th down to diminished 7th', recipe: { kind: 'chordKinds', qualities: ['maj7', 'dom7', 'min7', 'm7b5', 'dim7'] }, hands: ['R', 'L'], requires: ['seventh.diatonic', 'kinds.triads'] },
  { id: 'hear.sevenths', stage: 8, title: 'Which seventh chord? (by ear)', recipe: { kind: 'hearChordQuality', qualities: ['maj7', 'min7', 'dom7', 'm7b5'] }, hands: ['R'], keys: ['C'], requires: ['hear.dom7', 'seventh.diatonic'] },
  // RCM Levels 7 and 8: major, minor and augmented triads, dominant 7th and diminished 7th, in the stage 8 test.
  { id: 'hear.chords7', stage: 8, title: 'Which kind of chord? (by ear)', recipe: { kind: 'hearChordQuality', qualities: ['major', 'minor', 'augmented', 'dom7', 'dim7'] }, hands: ['R'], keys: ['C'], requires: ['hear.dom7', 'kinds.sevenths'] },
  { id: 'scale2.updown', stage: 8, title: 'Major scale, two octaves', recipe: { kind: 'scale', direction: 'upDown', octaves: 2 }, hands: LRB, requires: ['scale.updown'] },
  { id: 'lh.shell.251', stage: 8, title: 'Left-hand shells: ii7 – V7 – Imaj7', recipe: { kind: 'bassLine', numerals: ['ii7', 'V7', 'Imaj7'], pattern: 'shell' }, hands: ['L'], requires: ['prog7.251'] },
  { id: 'prog7.1625', stage: 8, title: 'Imaj7 – vi7 – ii7 – V7', recipe: { kind: 'progression', numerals: ['Imaj7', 'vi7', 'ii7', 'V7'] }, hands: ['R', 'L'], requires: ['prog7.251'] },
  { id: 'prog7.36251', stage: 8, title: 'iii7 – vi7 – ii7 – V7 – Imaj7', recipe: { kind: 'progression', numerals: ['iii7', 'vi7', 'ii7', 'V7', 'Imaj7'] }, hands: ['R', 'L'] },
  // Minor keys: the drills play in the key's parallel minor (C → C minor), like the harmonic minor scales, and
  // unlock in MINOR_KEY_ORDER (A, D and E minor first).
  { id: 'mprog.1451', stage: 8, title: 'i – iv – V – i (minor)', recipe: { kind: 'progression', numerals: ['i', 'iv', 'V', 'i'], mode: 'minor' }, hands: ['R', 'L'], requires: ['minor.up', 'prog.1451'] },
  { id: 'mprog.1673', stage: 8, title: 'i – VI – III – VII (minor)', recipe: { kind: 'progression', numerals: ['i', 'VI', 'III', 'VII'], mode: 'minor' }, hands: ['R', 'L'] },
  { id: 'mbass.1451', stage: 8, title: 'i – iv – V – i with bass (minor)', recipe: { kind: 'progression', numerals: ['i', 'iv', 'V', 'i'], bass: true, mode: 'minor' }, hands: ['B'], requires: ['mprog.1451', 'bass.1451'] },
  // Naming i, iv and V by ear in minor keys, as stages 5 and 6 do in major: first the middle chord, then four chords.
  { id: 'hear.mcadence', stage: 8, title: 'i – iv – i or i – V – i? (minor, by ear)', recipe: { kind: 'hearChords', chords: 3, mode: 'minor' }, hands: ['R'], requires: ['mprog.1451', 'hear.chords4'] },
  { id: 'hear.mchords4', stage: 8, title: 'Which chords? Four chords (minor, by ear)', recipe: { kind: 'hearChords', chords: 4, mode: 'minor' }, hands: ['R'], requires: ['hear.mcadence', 'mbass.1451'] },
  { id: 'sight.mtogether', stage: 8, title: 'Sight-reading: hands together in minor', recipe: { kind: 'sightRead', level: 7, mode: 'minor' }, hands: ['B'], requires: ['sight.eight', 'sight.minor'] },
  { id: 'mprog7.251', stage: 8, title: 'iiø7 – V7 – i7 (minor)', recipe: { kind: 'progression', numerals: ['iiø7', 'V7', 'i7'], mode: 'minor' }, hands: ['R', 'L'], requires: ['mprog.1451', 'prog7.251'] },
  // The left hand in minor keys: the stage 6 patterns again, then shells for the minor ii–V–i.
  { id: 'mlh.root.1451', stage: 8, title: 'Left-hand roots: i – iv – V – i (minor)', recipe: { kind: 'bassLine', numerals: ['i', 'iv', 'V', 'i'], pattern: 'root', mode: 'minor' }, hands: ['L'], requires: ['mprog.1451', 'lh.root.1451'] },
  { id: 'mlh.fifth.1673', stage: 8, title: 'Root and fifth: i – VI – III – VII (minor)', recipe: { kind: 'bassLine', numerals: ['i', 'VI', 'III', 'VII'], pattern: 'rootFifth', mode: 'minor' }, hands: ['L'], requires: ['mlh.root.1451', 'mprog.1673'] },
  { id: 'mlh.broken.1451', stage: 8, title: 'Broken chords: i – iv – V – i (minor)', recipe: { kind: 'bassLine', numerals: ['i', 'iv', 'V', 'i'], pattern: 'broken', mode: 'minor' }, hands: ['L'], requires: ['mlh.root.1451', 'lh.broken.1451'] },
  { id: 'mtones.1673', stage: 8, title: 'Bass and chord tones: i – VI – III – VII (minor)', recipe: { kind: 'bassAndTones', numerals: ['i', 'VI', 'III', 'VII'], mode: 'minor' }, hands: ['B'], requires: ['mlh.fifth.1673', 'tones.1564'] },
  { id: 'mlh.shell.251', stage: 8, title: 'Left-hand shells: iiø7 – V7 – i7 (minor)', recipe: { kind: 'bassLine', numerals: ['iiø7', 'V7', 'i7'], pattern: 'shell', mode: 'minor' }, hands: ['L'], requires: ['mprog7.251', 'lh.shell.251'] },
  // From the research (docs/06-research.md): the minor ii–V–i often ends on a minor sixth chord, and shells can
  // put the third a tenth above the root for a fuller bass, for hands that reach it.
  { id: 'mprog6.251', stage: 8, title: 'iiø7 – V7 – im6 (minor)', recipe: { kind: 'progression', numerals: ['iiø7', 'V7', 'im6'], mode: 'minor' }, hands: ['R', 'L'], requires: ['mprog7.251'] },
  { id: 'lh.shell10.251', stage: 8, title: 'Shells with tenths: ii7 – V7 – Imaj7', recipe: { kind: 'bassLine', numerals: ['ii7', 'V7', 'Imaj7'], pattern: 'shellTenth' }, hands: ['L'], requires: ['lh.shell.251'] },
  { id: 'minor2.updown', stage: 8, title: 'Harmonic minor scale, two octaves', recipe: { kind: 'scale', quality: 'harmonicMinor', direction: 'upDown', octaves: 2 }, hands: LRB, requires: ['minor.updown', 'scale2.updown'] },
  { id: 'arp2.major', stage: 8, title: 'Major arpeggio, two octaves', recipe: { kind: 'arpeggio', quality: 'major', octaves: 2 }, hands: LRB, requires: ['arp.major', 'scale2.updown'] },
  { id: 'arp2.minor', stage: 8, title: 'Minor arpeggio, two octaves', recipe: { kind: 'arpeggio', quality: 'minor', octaves: 2 }, hands: LRB, requires: ['arp.minor', 'arp2.major'] },
  // Touch over two octaves: the accent falls on a different finger each octave, and the swell is twice as long.
  { id: 'touch2.accent3', stage: 8, title: 'Two-octave scale in threes, accented', recipe: { ...SCALE_UPDOWN, octaves: 2 }, hands: LRB, keys: TOUCH_KEYS, touch: 'accents3', requires: ['scale2.updown', 'touch.accent4'] },
  { id: 'touch2.swell', stage: 8, title: 'Two-octave scale: crescendo up, diminuendo down', recipe: { ...SCALE_UPDOWN, octaves: 2 }, hands: LRB, keys: TOUCH_KEYS, touch: 'swell' },
];

/** A drill, or a piece's drill, by its id. */
export const drillById = (id: string): DrillTemplate | undefined => DRILLS.find((d) => d.id === id) ?? PIECE_DRILLS.find((d) => d.id === id);

const FIRST_KEYS = ['C', 'G', 'D', 'A', 'F'];
const THREE_KEYS = ['C', 'G', 'F'];
/** Minor keys tested in stage 8 (drills play the parallel minor): the exam boards' first minor keys, A, E and D minor. */
const MINOR_KEYS = ['A', 'E', 'D'];
/** Two-octave scales in stage 8 widen to the flat keys that start on a black key. */
const WIDER_KEYS = ['D', 'Bb', 'Eb'];
/**
 * Stage tests, from the exit checks in docs/04-curriculum.md and the tempos in docs/07-gates.md. Stage 7 (freestyle)
 * has no drills and no test. Stages 1 to 6 and 8 have a listening section: major or minor and playing back, then
 * naming I, IV and V, and in stage 8 i, iv and V; stages 1 to 6 also name intervals.
 */
export const GATES: GateSpec[] = [
  { stage: 0, set: [{ drills: ['orient.find'], keys: ['C', 'G'], hands: ['R'] }, { drills: ['orient.fingers'], keys: ['C'], hands: ['R', 'L'] }, { drills: ['orient.octaves'], keys: ['C'], hands: ['B'] }],
    sections: [{ see: 'memory', items: 3 }, { see: 'staff', items: 2 }] },
  { stage: 1, set: [{ drills: ['five.major', 'five.minor'], keys: FIRST_KEYS, hands: ['R', 'L', 'B'] }, { drills: ['hear.five', 'echo.3'], keys: ['C', 'G', 'D'], hands: ['R'] }, { drills: ['clap.1', 'hear.int1'], keys: ['C'], hands: ['R'] }, { drills: ['sight.five'], keys: ['C', 'G', 'D'], hands: ['R', 'L'] }],
    sections: [{ see: 'memory', items: 4 }, { see: 'staff', items: 4 }, { see: 'listening', items: 2 }], bpm: 100 },
  { stage: 2, set: [{ drills: ['scale.up', 'scale.updown'], keys: FIRST_KEYS, hands: ['R', 'L'] }, { drills: ['echo.4'], keys: ['C', 'G', 'D'], hands: ['R'] }, { drills: ['clap.2', 'hear.int2'], keys: ['C'], hands: ['R'] }, { drills: ['sight.rhythm'], keys: ['C', 'G', 'D'], hands: ['R', 'L'] }, { drills: ['sight.minor'], keys: ['A', 'D'], hands: ['R', 'L'] }],
    sections: [{ see: 'memory', items: 4 }, { see: 'staff', items: 4 }, { see: 'listening', items: 2 }], bpm: 108 },
  { stage: 3, set: [{ drills: ['triad.I', 'triad.vi'], keys: THREE_KEYS, hands: ['R', 'L'] }, { drills: ['hear.triad'], keys: THREE_KEYS, hands: ['R'] }, { drills: ['hear.int3'], keys: ['C'], hands: ['R'] },
    { drills: ['sight.divided'], keys: THREE_KEYS, hands: ['B'] }],
    sections: [{ see: 'memory', items: 4 }, { see: 'staff', items: 3 }, { see: 'listening', items: 2 }], bpm: 60 },
  { stage: 4, set: [{ drills: ['diatonic'], keys: THREE_KEYS, hands: ['R', 'L'] }, { drills: ['echo.5'], keys: THREE_KEYS, hands: ['R'] }, { drills: ['hear.int4'], keys: ['C'], hands: ['R'] },
    { drills: ['sight.wider'], keys: THREE_KEYS, hands: ['B'] }],
    sections: [{ see: 'memory', items: 4 }, { see: 'staff', items: 3 }, { see: 'listening', items: 2 }], bpm: 60 },
  { stage: 5, set: [{ drills: ['prog.1451', 'prog.1564', 'prog.6415', 'prog.251'], keys: THREE_KEYS, hands: ['R', 'L'] }, { drills: ['hear.cadence'], keys: THREE_KEYS, hands: ['R'] }, { drills: ['hear.int5', 'hear.dom7'], keys: ['C'], hands: ['R'] },
    { drills: ['sight.together'], keys: THREE_KEYS, hands: ['B'] }],
    sections: [{ see: 'memory', items: 4 }, { see: 'staff', items: 3 }, { see: 'listening', items: 2 }], bpm: 60 },
  { stage: 6, set: [{ drills: ['lh.root.1451', 'lh.fifth.1564', 'bass.1451', 'bass.1564', 'tones.1564'], keys: THREE_KEYS, hands: ['L', 'B'] }, { drills: ['hear.chords4'], keys: THREE_KEYS, hands: ['R'] }, { drills: ['hear.int6'], keys: ['C'], hands: ['R'] },
    { drills: ['sight.eight'], keys: THREE_KEYS, hands: ['B'] }],
    sections: [{ see: 'memory', items: 4 }, { see: 'staff', items: 3 }, { see: 'listening', items: 2 }], bpm: 60 },
  // Stage 8's exit check ("mostly solid across keys") is not a test: this set is our own pick of its new skills.
  { stage: 8, set: [
    { drills: ['minor.updown', 'mprog.1451'], keys: MINOR_KEYS, hands: ['R', 'L'] },
    { drills: ['scale2.updown'], keys: WIDER_KEYS, hands: ['R', 'L'] },
    { drills: ['seventh.diatonic', 'prog7.251'], keys: THREE_KEYS, hands: ['R', 'L'] },
    { drills: ['lh.shell.251'], keys: THREE_KEYS, hands: ['L'] },
    { drills: ['hear.mchords4'], keys: MINOR_KEYS, hands: ['R'] },
    { drills: ['hear.int8', 'hear.chords7'], keys: ['C'], hands: ['R'] },
    { drills: ['sight.mtogether'], keys: MINOR_KEYS, hands: ['B'] },
  ], sections: [{ see: 'memory', items: 4 }, { see: 'staff', items: 3 }, { see: 'listening', items: 2 }], bpm: 60 },
];

export const gateFor = (stage: number): GateSpec | undefined => GATES.find((g) => g.stage === stage);

/** Backing progressions for Jam mode. Each works in all 12 keys; minor ones are played in the key's parallel minor. */
export const JAMS: JamTemplate[] = [
  { id: 'jam.1564', title: 'I – V – vi – IV', numerals: ['I', 'V', 'vi', 'IV'], beats: 4 },
  { id: 'jam.1451', title: 'I – IV – V – I', numerals: ['I', 'IV', 'V', 'I'], beats: 4 },
  { id: 'jam.6415', title: 'vi – IV – I – V', numerals: ['vi', 'IV', 'I', 'V'], beats: 4 },
  { id: 'jam.251', title: 'ii – V – I', numerals: ['ii', 'V', 'I', 'I'], beats: 4 },
  { id: 'jam.1645', title: 'I – vi – IV – V', numerals: ['I', 'vi', 'IV', 'V'], beats: 4 },
  { id: 'jam.m.1673', title: 'i – VI – III – VII', numerals: ['i', 'VI', 'III', 'VII'], beats: 4, mode: 'minor' },
  { id: 'jam.m.1767', title: 'i – VII – VI – VII', numerals: ['i', 'VII', 'VI', 'VII'], beats: 4, mode: 'minor' },
  { id: 'jam.m.1451', title: 'i – iv – V – i', numerals: ['i', 'iv', 'V', 'i'], beats: 4, mode: 'minor', scales: ['harmonicMinor', 'minorPentatonic', 'blues'] },
];
