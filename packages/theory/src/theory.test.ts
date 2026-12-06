import { describe, expect, it } from 'vitest';
import {
  MAJOR_KEYS, buildChord, chordFromNumeral, chordSymbol, closeVoicing, closestVoicing, diatonicChords, midiOf,
  noteName, parseNote, pcOf, keyLandmark, recogniseChord, scaleMidi, scaleNotes, spellMidi, spokenNoteName, spokenPitchName, staffStep, voicingsWithin,
} from './index';

const names = (tonic: string, type: Parameters<typeof scaleNotes>[1] = 'major') => scaleNotes(tonic, type).map(noteName).join(' ');

describe('keyLandmark', () => {
  const where = (n: string): string => keyLandmark(parseNote(n));
  it('finds white and black keys from the black-key groups', () => {
    expect(where('C')).toBe('just left of the two black keys');
    expect(where('A')).toBe('in the second gap of the three black keys');
    expect(where('Eb')).toBe('the upper of the two black keys');
    expect(where('F#')).toBe('the lowest of the three black keys');
  });
  it('says which white key a sharp or flat spelling lands on', () => {
    expect(where('E#')).toBe('the white key F, just left of the three black keys');
    expect(where('Cb')).toBe('the white key B, just right of the three black keys');
  });
});

describe('pitch', () => {
  it('names notes in words for screen readers', () => {
    expect(spokenNoteName(parseNote('Bb'))).toBe('B flat');
    expect(spokenNoteName(parseNote('F##'))).toBe('F double sharp');
    expect(spokenPitchName({ ...parseNote('C'), octave: 4 })).toBe('C 4');
  });
  it('converts names to MIDI', () => {
    expect(midiOf(parseNote('C'), 4)).toBe(60);
    expect(midiOf(parseNote('Bb'), 3)).toBe(58);
    expect(midiOf(parseNote('Cb'), 4)).toBe(59);
  });
  it('spells MIDI notes in context', () => {
    const eb = scaleNotes('Eb');
    expect(noteName(spellMidi(63, eb))).toBe('E♭');
    expect(spellMidi(63, eb).octave).toBe(4);
    expect(noteName(spellMidi(61, scaleNotes('A')))).toBe('C♯');
    expect(noteName(spellMidi(61, eb))).toBe('D♭');
    const cb = spellMidi(59, scaleNotes('Gb'));
    expect([noteName(cb), cb.octave]).toEqual(['C♭', 4]);
    expect(staffStep(spellMidi(60))).toBe(28);
  });
});

describe('scales', () => {
  it('spells major scales', () => {
    expect(names('C')).toBe('C D E F G A B');
    expect(names('D')).toBe('D E F♯ G A B C♯');
    expect(names('F#')).toBe('F♯ G♯ A♯ B C♯ D♯ E♯');
    expect(names('Db')).toBe('D♭ E♭ F G♭ A♭ B♭ C');
  });
  it('spells minor and pentatonic scales', () => {
    expect(names('A', 'minor')).toBe('A B C D E F G');
    expect(names('C', 'minor')).toBe('C D E♭ F G A♭ B♭');
    expect(names('A', 'minorPentatonic')).toBe('A C D E G');
    expect(names('C', 'blues')).toBe('C E♭ F G♭ G B♭');
  });
  it('every major key has seven distinct letters and the major step pattern', () => {
    for (const k of MAJOR_KEYS) {
      const s = scaleNotes(k);
      expect(new Set(s.map((n) => n.letter)).size).toBe(7);
      expect(s.map((n) => (pcOf(n) - pcOf(s[0]) + 12) % 12)).toEqual([0, 2, 4, 5, 7, 9, 11]);
    }
  });
  it('produces ascending MIDI', () => {
    expect(scaleMidi('C', 'major', 4)).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(scaleMidi('G', 'major', 3, 5)).toEqual([55, 57, 59, 60, 62]);
  });
});

describe('chords', () => {
  it('builds and names chords', () => {
    const am = buildChord(parseNote('A'), 'minor');
    expect(am.tones.map(noteName)).toEqual(['A', 'C', 'E']);
    expect(chordSymbol(am, 1)).toBe('Am/C');
    expect(buildChord(parseNote('B'), 'diminished').tones.map(noteName)).toEqual(['B', 'D', 'F']);
  });
  it('finds diatonic chords and numerals', () => {
    expect(diatonicChords('C').map((c) => c.numeral)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
    expect(diatonicChords('A', 'minor').map((c) => c.numeral)).toEqual(['i', 'ii°', 'III', 'iv', 'v', 'VI', 'VII']);
    expect(chordSymbol(chordFromNumeral('G', 'vi'))).toBe('Em');
    expect(chordSymbol(chordFromNumeral('Eb', 'IV'))).toBe('A♭');
  });
  it('recognises held chords', () => {
    expect(recogniseChord([60, 64, 67])?.symbol).toBe('C');
    expect(recogniseChord([59, 62, 67])?.symbol).toBe('G/B');
    expect(recogniseChord([60, 64, 69, 72])?.symbol).toBe('Am/C');
    expect(recogniseChord([60, 64, 67, 70])?.symbol).toBe('C7');
    expect(recogniseChord([60, 61, 62])).toBeNull();
  });
});

describe('voicing', () => {
  it('builds close voicings', () => {
    expect(closeVoicing([0, 4, 7], 0, 60).midis).toEqual([60, 64, 67]);
    expect(closeVoicing([7, 11, 2], 1, 55).midis).toEqual([59, 62, 67]);
  });
  it('voice-leads I-V-vi-IV in C with minimal movement', () => {
    const pcs = ['I', 'V', 'vi', 'IV'].map((n) => chordFromNumeral('C', n).tones.map(pcOf));
    let prev = closestVoicing(pcs[0], 64);
    const out = [prev.midis];
    for (const p of pcs.slice(1)) { prev = closestVoicing(p, prev.midis); out.push(prev.midis); }
    expect(out).toEqual([[60, 64, 67], [59, 62, 67], [60, 64, 69], [60, 65, 69]]);
  });
});

describe('voicings within a range', () => {
  it('lists every close voicing that fits and keeps closest voicing inside the range', () => {
    expect(voicingsWithin([0, 4, 7], 48, 59).map((v) => v.midis)).toEqual([[48, 52, 55]]);
    expect(voicingsWithin([7, 11, 2], 48, 59).map((v) => v.midis)).toEqual([[50, 55, 59]]);
    const v = closestVoicing([0, 4, 7], [55, 59, 62], { lo: 48, hi: 59 });
    expect(v.midis).toEqual([48, 52, 55]);
  });
});

describe('harmonic minor and seventh chords', () => {
  it('spells harmonic minor with the raised seventh', () => {
    expect(scaleNotes('A', 'harmonicMinor').map(noteName).join(' ')).toBe('A B C D E F G♯');
    expect(scaleNotes('C', 'harmonicMinor').map(noteName).join(' ')).toBe('C D E♭ F G A♭ B');
  });
  it('names and builds diatonic seventh chords', () => {
    expect(diatonicChords('C', 'major', true).map((c) => c.numeral)).toEqual(['Imaj7', 'ii7', 'iii7', 'IVmaj7', 'V7', 'vi7', 'viiø7']);
    expect(chordSymbol(chordFromNumeral('C', 'V7'))).toBe('G7');
    expect(chordSymbol(chordFromNumeral('F', 'Imaj7'))).toBe('Fmaj7');
    expect(chordSymbol(chordFromNumeral('C', 'viiø7'))).toBe('Bm7♭5');
    expect(chordSymbol(chordFromNumeral('C', 'ii'))).toBe('Dm');
  });
});


describe('numerals in minor keys', () => {
  it('reads the key\'s own chords, and a capital V as the major dominant', () => {
    const sym = (n: string) => chordSymbol(chordFromNumeral('A', n, 'minor'));
    expect(['i', 'iv', 'v', 'VI', 'III', 'VII'].map(sym)).toEqual(['Am', 'Dm', 'Em', 'F', 'C', 'G']);
    expect(sym('V')).toBe('E');
    expect(chordFromNumeral('A', 'V', 'minor').tones.map(noteName)).toEqual(['E', 'G♯', 'B']);
    expect(chordFromNumeral('C', 'V7', 'minor').numeral).toBe('V7');
    expect(chordFromNumeral('C', 'V7', 'minor').tones.map(noteName)).toEqual(['G', 'B', 'D', 'F']);
  });
  it('builds a minor sixth chord with the major sixth, spelled from its root', () => {
    const cm6 = chordFromNumeral('C', 'im6', 'minor');
    expect(cm6.tones.map(noteName)).toEqual(['C', 'E♭', 'G', 'A']);
    expect(chordSymbol(cm6)).toBe('Cm6');
    expect(cm6.numeral).toBe('im6');
    expect(chordFromNumeral('C#', 'im6', 'minor').tones.map(noteName)).toEqual(['C♯', 'E', 'G♯', 'A♯']);
    expect(recogniseChord([60, 63, 67, 69])?.symbol).toBe('Cm6');
  });
  it('leaves major-key numerals as they were', () => {
    expect(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'].map((n) => chordSymbol(chordFromNumeral('C', n)))).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°']);
  });
});
