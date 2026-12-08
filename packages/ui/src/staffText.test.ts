import { describe, expect, it } from 'vitest';
import type { ExpectedNote, Step } from '@ppt/exercise-engine';
import type { Finger, Hand } from '@ppt/fingering';
import { parseNote, spellMidi } from '@ppt/theory';
import { type StaffText, describeStaff, signatureText, stavesText, stepText } from './staffText';

const note = (midi: number, hand: Hand, finger: Finger, name?: string): ExpectedNote => {
  const spelling = name ? { ...parseNote(name), octave: Math.floor(midi / 12) - 1 } : spellMidi(midi);
  return { midi, hand, finger, spelling };
};
const step = (...expect: ExpectedNote[]): Step => ({ expect, dur: 1, label: '' });
const cMajorUp = [60, 62, 64, 65, 67].map((m, i) => step(note(m, 'R', (i + 1) as Finger)));

describe('stavesText', () => {
  it('names the hands\' staves by their clefs, the right hand\'s first', () => {
    expect(stavesText(['treble'])).toBe('Treble staff');
    expect(stavesText(['treble', 'bass'])).toBe('Treble and bass staves');
    expect(stavesText(['treble', 'treble'])).toBe('Two treble staves');
    // A left hand alone, written high.
    const left = [57, 62].map((m) => step(note(m, 'L', 1)));
    const base: StaffText = { steps: left, status: [], current: null, signature: { accidental: 0, count: 0 }, first: 0, count: 16 };
    expect(describeStaff(base)).toMatch(/^Bass staff, /);
    expect(describeStaff({ ...base, clefs: { L: 'treble' } })).toMatch(/^Treble staff, /);
  });

  it('says where a hand changes clef, and names the staves a page starts with', () => {
    const steps = [step(note(72, 'R', 1), note(48, 'L', 5)), step(note(76, 'R', 3), note(64, 'L', 1)), step(note(74, 'R', 2), note(43, 'L', 5))];
    const base: StaffText = { steps, status: [], current: null, signature: { accidental: 0, count: 0 }, first: 0, count: 16,
      clefChanges: [{ hand: 'L', step: 1, clef: 'treble' }, { hand: 'L', step: 2, clef: 'bass' }] };
    const text = describeStaff(base);
    expect(text).toMatch(/^Treble and bass staves, /);
    expect(text).toContain('(left hand changes to treble clef) chord E 4 E 5');
    expect(text).toContain('(left hand changes to bass clef) chord G 2 D 5');
    // A page starting in the change: its staves as they are there, and no change said at its first step.
    const page = describeStaff({ ...base, first: 1, count: 1 });
    expect(page).toMatch(/^Two treble staves, /);
    expect(page).not.toContain('changes to');
  });
});

describe('signatureText', () => {
  it('names nothing for C major, and each sharp or flat in writing order', () => {
    expect(signatureText({ accidental: 0, count: 0 })).toBe('no key signature');
    expect(signatureText({ accidental: 1, count: 1 })).toBe('key signature of 1 sharp: F sharp');
    expect(signatureText({ accidental: -1, count: 3 })).toBe('key signature of 3 flats: B flat, E flat, A flat');
  });
});

describe('stepText', () => {
  it('says the note and finger, with accidentals in words', () => {
    expect(stepText(step(note(70, 'R', 4, 'Bb')))).toBe('B flat 4, finger 4');
  });
  it('lists a chord low to high and names hands when both play', () => {
    expect(stepText(step(note(67, 'R', 5), note(60, 'R', 1), note(64, 'R', 3)))).toBe('C 4, E 4 and G 4, fingers 1 3 5');
    expect(stepText(step(note(48, 'L', 5), note(64, 'R', 3)))).toBe('right hand E 4, finger 3; left hand C 3, finger 5');
  });
});

describe('describeStaff', () => {
  const base: Omit<StaffText, 'steps'> = { status: [], current: null, signature: { accidental: 0, count: 0 }, first: 0, count: 16 };
  it('describes the staff, the notes and nothing else before playing', () => {
    expect(describeStaff({ ...base, steps: cMajorUp }))
      .toBe('Treble staff, no key signature. 5 steps: C 4, D 4, E 4, F 4, G 4.');
  });
  it('adds the step being played and how many are done', () => {
    expect(describeStaff({ ...base, steps: cMajorUp, current: 2, status: ['hit', 'miss'] }))
      .toBe('Treble staff, no key signature. 5 steps: C 4, D 4, E 4, F 4, G 4. Now step 3: E 4, finger 3. 2 played, 1 missed.');
  });
  it('names each of a hand\'s two voices, and the voice that rests', () => {
    const v = (midi: number, finger: Finger, voice: 1 | 2, beats?: number): ExpectedNote => ({ ...note(midi, 'L', finger), voice, ...(beats ? { beats } : {}) });
    // 3/4: << r4 D3 2 // B2 2 B2 4 >>
    const steps = [step(v(47, 5, 2, 2)), step(v(50, 4, 1, 2)), step(v(47, 5, 2))];
    expect(describeStaff({ ...base, steps, time: { top: 3, bottom: 4 }, current: 0 })).toBe(
      'Bass staff, no key signature, 3/4 time. 3 steps: B 2 (lower voice) (upper voice rests), D 3 (upper voice), B 2 (lower voice). Now step 1: B 2, finger 5 (lower voice).',
    );
    expect(stepText(step(v(47, 5, 2), v(50, 4, 1)))).toBe('D 3, finger 4 (upper voice) and B 2, finger 5 (lower voice)');
  });

  it('says where a triplet begins and ends', () => {
    // 2/4: A B C as a triplet, then D.
    const steps = [69, 71, 72].map((m) => ({ ...step(note(m, 'R', 1)), dur: 1 / 3 })).concat({ ...step(note(74, 'R', 1)), dur: 1 });
    expect(describeStaff({ ...base, steps, time: { top: 2, bottom: 4 } }))
      .toBe('Treble staff, no key signature, 2/4 time. 4 steps: A 4 (triplet begins), B 4, C 5 (triplet ends), D 5.');
  });

  it('names both staves, chords and the page shown for long drills', () => {
    const steps = [...cMajorUp, step(note(48, 'L', 5), note(52, 'L', 3), note(55, 'L', 1))];
    expect(describeStaff({ ...base, steps, signature: { accidental: 1, count: 1 }, first: 4, count: 4 }))
      .toBe('Treble and bass staves, key signature of 1 sharp: F sharp. Steps 5 to 6 of 6: G 4, chord C 3 E 3 G 3.');
  });
});

describe('describeStaff with marks for how to play', () => {
  it('reads dynamics before the note they start at, staccato after it, and where a slur begins and ends', () => {
    const base: StaffText = { steps: cMajorUp, status: [], current: null, signature: { accidental: 0, count: 0 }, first: 0, count: 16 };
    const expression = {
      dynamics: [{ step: 0, mark: 'f' as const }, { step: 3, mark: 'p' as const }],
      slurs: [{ hand: 'R' as const, from: 0, to: 2 }],
      staccato: [{ hand: 'R' as const, step: 3 }],
      hairpins: [], accents: [],
    };
    expect(describeStaff({ ...base, expression })).toBe(
      'Treble staff, no key signature. 5 steps: forte C 4 (slur begins), D 4, E 4 (slur ends), piano F 4 staccato, G 4.',
    );
    // With both hands at a step, the staccato note's hand is named.
    const together = [step(note(48, 'L', 5), note(67, 'R', 5)), step(note(65, 'R', 4))];
    expect(describeStaff({ ...base, steps: together, expression: { dynamics: [], slurs: [], staccato: [{ hand: 'R', step: 0 }, { hand: 'R', step: 1 }], hairpins: [], accents: [] } }))
      .toBe('Treble and bass staves, no key signature. 2 steps: chord C 3 G 4 (right hand staccato), F 4 staccato.');
  });

  it('reads mezzo dynamics, accents, and where a crescendo or diminuendo begins and ends', () => {
    const base: StaffText = { steps: cMajorUp, status: [], current: null, signature: { accidental: 0, count: 0 }, first: 0, count: 16 };
    expect(describeStaff({ ...base, expression: {
      dynamics: [{ step: 0, mark: 'mp' }, { step: 4, mark: 'f' }], slurs: [], staccato: [],
      hairpins: [{ hand: 'R', from: 2, to: 3, kind: 'cresc' }], accents: [{ hand: 'R', step: 1 }],
    } })).toBe('Treble staff, no key signature. 5 steps: mezzo piano C 4, D 4 accented, E 4 (crescendo begins), F 4 (crescendo ends), forte G 4.');
    const together = [step(note(48, 'L', 5), note(67, 'R', 5)), step(note(65, 'R', 4))];
    expect(describeStaff({ ...base, steps: together, expression: {
      dynamics: [{ step: 0, mark: 'mf' }], slurs: [], staccato: [], hairpins: [{ hand: 'R', from: 0, to: 1, kind: 'dim' }], accents: [{ hand: 'L', step: 0 }],
    } })).toBe('Treble and bass staves, no key signature. 2 steps: mezzo forte chord C 3 G 4 (left hand accented) (diminuendo begins), F 4 (diminuendo ends).');
    expect(describeStaff({ ...base, steps: together, expression: {
      dynamics: [], slurs: [], staccato: [{ hand: 'R', step: 0 }, { hand: 'L', step: 0 }], hairpins: [], accents: [],
    } })).toBe('Treble and bass staves, no key signature. 2 steps: chord C 3 G 4 (both hands staccato), F 4.');
  });
  it('says where the pedal goes down, is changed and is let up', () => {
    const base: StaffText = { steps: cMajorUp, status: [], current: null, signature: { accidental: 0, count: 0 }, first: 0, count: 16 };
    expect(describeStaff({ ...base, expression: {
      dynamics: [], slurs: [], staccato: [], hairpins: [], accents: [],
      pedal: [{ step: 0, mark: 'down' }, { step: 2, mark: 'change' }, { step: 4, mark: 'up' }],
    } })).toBe('Treble staff, no key signature. 5 steps: C 4 (pedal down), D 4, E 4 (pedal changed), F 4, G 4 (pedal up).');
  });
});

describe('ornaments and grace notes in words', () => {
  const base: StaffText = { steps: cMajorUp, status: [], current: null, signature: { accidental: 0, count: 0 }, first: 0, count: 5 };
  it('says grace notes before their note and an ornament after it, naming the hand when both play', () => {
    const expression = {
      dynamics: [], slurs: [], staccato: [], hairpins: [], accents: [],
      ornaments: [{ hand: 'R' as const, step: 1, kind: 'trill' as const }, { hand: 'R' as const, step: 3, kind: 'prall' as const }],
      graces: [{ hand: 'R' as const, step: 2, notes: [{ ...parseNote('F'), octave: 4 }] }, { hand: 'R' as const, step: 4, notes: [{ ...parseNote('A'), octave: 4 }, { ...parseNote('Bb'), octave: 4 }] }],
    };
    expect(describeStaff({ ...base, expression })).toBe(
      'Treble staff, no key signature. 5 steps: C 4, D 4 (trill), grace note F 4 before E 4, F 4 (short trill), grace notes A 4 B flat 4 before G 4.',
    );
    const together = [step(note(60, 'R', 1), note(48, 'L', 5))];
    expect(describeStaff({ ...base, steps: together, count: 1, expression: { ...expression, ornaments: [{ hand: 'L', step: 0, kind: 'mordent' }], graces: [{ hand: 'R', step: 0, notes: [{ ...parseNote('D'), octave: 4 }] }] } }))
      .toBe('Treble and bass staves, no key signature. 1 step: right hand grace note D 4 before chord C 3 C 4 (left hand mordent).');
  });
});
