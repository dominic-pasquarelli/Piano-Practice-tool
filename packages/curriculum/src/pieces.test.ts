import { describe, expect, it } from 'vitest';
import { pitchName } from '@ppt/theory';
import { DRILLS, LICENCE_URLS, PIECES, PIECE_DRILLS, type Piece, STAGES, drillById, expand, isPiece, lengthOf, parsePart, parseSkill, partVoice, pieceById, pieceKeys, ornamentText, pieceMusic, pieceProblems, skillTitle, smallerText, spareKeys, withBars, writtenParts } from './index';

const names = (text: string, hand: 'R' | 'L' = 'R', thumb = 'C4', bar = 4) =>
  parsePart(text, hand, thumb, bar).notes.map((n) => `${n.notes.map((x) => `${pitchName(x.pitch)}-${x.finger}`).join(' ')}@${n.at}+${n.beats}`);

describe('the notation of a part', () => {
  it('reads notes, lengths that carry on, rests and bars, with fingers from the hand position', () => {
    expect(names('E4:4 D4 C4:2 | G4:8 F4 E4:4. r:8 C4:4 |')).toEqual(['E4-3@0+1', 'D4-2@1+1', 'C4-1@2+2', 'G4-5@4+0.5', 'F4-4@4.5+0.5', 'E4-3@5+1.5', 'C4-1@7+1']);
    // The left hand counts down from its thumb.
    expect(names('C3:2 G3 |', 'L', 'G3')).toEqual(['C3-5@0+2', 'G3-1@2+2']);
  });

  it('moves the position to a given finger, and spells sharps and flats as written', () => {
    expect(names('D4:4 A4-4 B4 F#4-3 |', 'R', 'D4')).toEqual(['D4-1@0+1', 'A4-4@1+1', 'B4-5@2+1', 'F♯4-3@3+1']);
    expect(names('Bb3:1 |', 'L', 'Bb3')).toEqual(['B♭3-1@0+4']);
  });

  it('reads chords low to high, each note its own finger, the thumb setting the position', () => {
    expect(names('<C3 E3 G3>:2 <B2-5 D3-3 G3-1> |', 'L', 'G3')).toEqual(['C3-5 E3-3 G3-1@0+2', 'B2-5 D3-3 G3-1@2+2']);
    expect(() => parsePart('<C4-1 E4-3 G4-2>:1 |', 'R', 'C4', 4)).toThrow(/do not run up/);
  });

  it('joins tied notes into one, and reads marks', () => {
    const part = parsePart('C4:2\\p( D4~ | D4:4 E4-.) F4-> E4\\< | D4:2 C4\\f |', 'R', 'C4', 4);
    expect(part.notes.map((n) => [n.at, n.beats])).toEqual([[0, 2], [2, 3], [5, 1], [6, 1], [7, 1], [8, 2], [10, 2]]);
    expect(part.notes[0].marks).toEqual({ dynamic: 'p', slurStart: true });
    expect(part.notes[2].marks).toEqual({ staccato: true, slurEnd: true });
    expect(part.notes[3].marks).toEqual({ accent: true });
    expect(part.notes[6].marks).toEqual({ dynamic: 'f' });
    expect(part.beats).toBe(12);
    // A tied note keeps its written notes' lengths, for the staff; its steps carry them.
    expect(part.notes.map((n) => n.tied)).toEqual([undefined, [2, 1], undefined, undefined, undefined, undefined, undefined]);
    expect(partVoice(part, 'R')[1].step.expect[0].tied).toEqual([2, 1]);
  });

  it('reads triplets, three in the time of two, in groups that fill a beat or half a beat', () => {
    const part = parsePart('A4:8t B4 C5 D5:4 | C5:4t D5:8t E5:16t D5 C5 B4:8 |', 'R', 'A4', 2);
    expect(part.notes.map((n) => Math.round(n.beats * 6))).toEqual([2, 2, 2, 6, 4, 2, 1, 1, 1, 3]);   // in sixths of a beat
    expect(part.beats).toBeCloseTo(4);
    expect(() => parsePart('A4:8t B4 C5:4 |', 'R', 'A4', 2)).toThrow('a triplet that does not fill a beat or half a beat');
    expect(() => parsePart('A4:8t B4 | C5 D5:4 |', 'R', 'A4', 2 / 3)).toThrow('a triplet that does not fill a beat or half a beat');
    // A rest can take a note's place, first or in the middle; the group still has to fill its beat.
    const rested = parsePart('r:8t B4 C5 A4:8t r C5 |', 'R', 'A4', 2);
    expect(rested.notes.map((n) => [Math.round(n.at * 3), pitchName(n.notes[0].pitch)])).toEqual([[1, 'B4'], [2, 'C5'], [3, 'A4'], [5, 'C5']]);
    expect(() => parsePart('r:8t B4 C5:4 |', 'R', 'A4', 2)).toThrow('a triplet that does not fill a beat or half a beat');
    // A note tied on to the next group is one note, its written parts kept.
    const tied = parsePart('A4:8t B4 C5~ C5 B4 A4 |', 'R', 'A4', 2);
    expect(tied.notes.map((n) => Math.round(n.beats * 3))).toEqual([1, 1, 2, 1, 1]);
    expect(tied.notes[2].tied!.map((b) => Math.round(b * 3))).toEqual([1, 1]);
    // Thirds added up over many bars still land exactly on the bar line.
    const long = parsePart('A4:8t B4 C5 '.repeat(2 * 300).replace(/((?:\S+ ){6})/g, '$1| '), 'R', 'A4', 2);
    expect(long.notes[long.notes.length - 1].at + 1 / 3).toBe(600);
    expect(long.beats).toBe(600);
    expect(() => parsePart('A4:2t B4 C5 |', 'R', 'A4', 4)).toThrow('only quarters, eighths and sixteenths');
  });

  it('reads ornaments after a note and grace notes before it, which move no fingers and take no time', () => {
    const part = parsePart('C4:4\\trill D4\\prall {Bb4}A4-4 {/F4 G4}G4-5\\mordent | {D4 E4}<C4 E4 G4>:2 E4:4\\turn r |', 'R', 'C4', 4);
    expect(part.notes.map((n) => [n.at, n.beats])).toEqual([[0, 1], [1, 1], [2, 1], [3, 1], [4, 2], [6, 1]]);
    expect(part.notes.map((n) => n.marks.ornament)).toEqual(['trill', 'prall', undefined, 'mordent', undefined, 'turn']);
    expect(part.notes[2].marks.grace!.notes.map(pitchName)).toEqual(['B♭4']);
    expect(part.notes[2].marks.grace!.slash).toBeUndefined();
    expect(part.notes[3].marks.grace!.slash).toBe(true);
    expect(part.notes[3].marks.grace!.notes.map(pitchName)).toEqual(['F4', 'G4']);
    expect(part.notes[4].marks.grace!.notes.map(pitchName)).toEqual(['D4', 'E4']);
    // A grace note's pitch sets no finger: the E after the chord is still finger 3.
    expect(part.notes[5].notes[0].finger).toBe(3);
    expect(() => parsePart('{D4}r:1 |', 'R', 'C4', 4)).toThrow('grace notes before a rest');
    expect(() => parsePart('C4:2~ {D4}C4 |', 'R', 'C4', 4)).toThrow('grace notes before the second half of a tie');
    expect(() => parsePart('{D4-2}C4:1 |', 'R', 'C4', 4)).toThrow('cannot read the grace note "D4-2"');
  });

  it('spares the keys an ornament or grace notes add, so playing them is never wrong', () => {
    const part = parsePart('D4:4\\trill E4\\mordent {Bb4}A4-4 G4\\turn |', 'R', 'C4', 4);
    expect(part.notes.map(spareKeys)).toEqual([[62, 63, 64], [62, 63, 64], [70], [65, 66, 67, 68, 69]]);
    // Hands together, each step keeps its hand's spare keys.
    const steps = partVoice(part, 'R').map((n) => n.step.spare);
    expect(steps[2]).toEqual([70]);
  });

  it('says which bar is wrong, and why', () => {
    expect(() => parsePart('C4:4 D4 E4 | F4:1 |', 'R', 'C4', 4)).toThrow('Right hand, bar 1: 3 beats, not 4');
    expect(() => parsePart('C4:1 | A4:4 |', 'R', 'C4', 4)).toThrow('Right hand, bar 2: A4 is outside the hand\'s position; give it a finger');
    expect(() => parsePart('C4:2~ D4 |', 'R', 'C4', 4)).toThrow(/a tie joins different notes/);
    expect(() => parsePart('C4:4\\ff |', 'R', 'C4', 1)).toThrow(/not a dynamic the app judges/);
    expect(() => parsePart('C4:4 H4 |', 'R', 'C4', 2)).toThrow('cannot read "H4"');
    expect(() => parsePart('C4:1 | D4:2 |', 'R', 'C4', 4)).toThrow('Right hand, bar 2: 2 beats, not 4');
    expect(() => parsePart('C4:1 | D4:2', 'R', 'C4', 4)).toThrow('the last bar has 2 beats');
    expect(() => parsePart('C4:16. D4 |', 'R', 'C4', 4)).toThrow('a dotted sixteenth is shorter than the staff writes');
  });

  it('reads sixteenths and dotted eighths', () => {
    expect(names('C4:16 D4 E4 F4 G4:8. E4:16 C4:2 |')).toEqual([
      'C4-1@0+0.25', 'D4-2@0.25+0.25', 'E4-3@0.5+0.25', 'F4-4@0.75+0.25', 'G4-5@1+0.75', 'E4-3@1.75+0.25', 'C4-1@2+2',
    ]);
    expect([lengthOf('4'), lengthOf('8.'), lengthOf('16')]).toEqual([1, 0.75, 0.25]);
    expect(() => lengthOf('16.')).toThrow();
  });

  it('reads an upbeat: a short first bar, numbered 0, and a last bar short by as much', () => {
    const part = parsePart('G4:4 | C5:2 B4:4 | C5:2 |', 'R', 'G4', 3, 1);
    expect(part.notes.map((n) => [n.bar, n.at])).toEqual([[0, 0], [1, 1], [1, 3], [2, 4]]);
    expect(partVoice(part, 'R').map((v) => v.step.detail)).toEqual(['Upbeat', 'Bar 1', 'Bar 1', 'Bar 2']);
    expect(() => parsePart('G4:2 | C5:2. |', 'R', 'G4', 3, 1)).toThrow('Right hand, the upbeat: 2 beats, not 1');
    expect(() => parsePart('G4:4 | C5:2. | C5:4 |', 'R', 'G4', 3, 1)).toThrow('Right hand, bar 2: 1 beats, not 3');
    expect(parsePart('G4:4 | C5:2. | C5:2. |', 'R', 'G4', 3, 1).beats).toBe(7);    // a whole last bar is fine too
  });

  it('reads two voices in one hand, each with its own rhythm and rests, from one hand position', () => {
    // Minuet in G, bar 25: over B2 a half and a quarter, the upper voice rests a beat, then holds D3. D3 is fingered
    // from the position before the voices (thumb on G3), and so is C3 after them.
    const part = parsePart('G3:2. | << r:4 D3:2 // B2:2-5 B2:4 >> | C3:2. |', 'L', 'G3', 3);
    expect(part.notes.map((n) => [n.at, n.beats, n.voice ?? 0, n.notes.map((x) => `${pitchName(x.pitch)}-${x.finger}`).join()])).toEqual([
      [0, 3, 0, 'G3-1'], [3, 2, 2, 'B2-5'], [4, 2, 1, 'D3-4'], [5, 1, 2, 'B2-5'], [6, 3, 0, 'C3-5'],
    ]);
    // Bar lines may fall inside them; each voice must match the other.
    expect(parsePart('<< D3:2. | E3 // B2:2 B2:4 | C3:2 C3:4 >> |', 'L', 'E3', 3).beats).toBe(6);
    expect(() => parsePart('<< D3:2. // B2:2-5 >> |', 'L', 'G3', 3)).toThrow('Left hand, bar 1, lower voice: the voices are of different lengths (upper 3 beats, lower 2)');
    expect(parsePart('<< D3:2 // B2:2-5 >> B2:4-5 |', 'L', 'G3', 3).beats).toBe(3);        // the voices may end inside a bar
    expect(() => parsePart('<< D3:2.~ // B2:2.-5 >> | D3:2. |', 'L', 'G3', 3)).toThrow(/tie cannot run into or out of two voices/);
    expect(() => parsePart('<< D3:2. // B2:2.-5 |', 'L', 'G3', 3)).toThrow(/no ">>"/);
  });

  it('plays two voices in one hand as steps, each note marked with its voice and held its own length', () => {
    // Parts are read once for each piece: a new piece for each change.
    const tune = (notes: string): Piece => ({
      id: 'test-voices', title: 'Voices', composer: 'Test', stage: 4, key: 'G', mode: 'major', time: '3/4', bpm: 90,
      parts: { L: { thumb: 'D3', notes } }, together: false, uses: [], source: { from: 'test', licence: 'Public domain' },
    });
    expect(pieceProblems(tune('<< r:4 D3:2-1( // B2:2-3 B2:4-3) >> |'))).toEqual(['L: a slur is never closed']);   // each voice closes its own
    const both = tune('<< r:4 D3:2-1-. // B2:2-3( B2:4-3) >> |');
    expect(pieceProblems(both)).toEqual([]);
    const { steps, expression } = pieceMusic(both, 'L');
    expect(steps.map((s) => [s.dur, s.expect.map((n) => `${n.midi}v${n.voice}${n.beats ? `+${n.beats}` : ''}`).join(' ')])).toEqual([
      [1, '47v2+2'], [1, '50v1+2'], [1, '47v2'],
    ]);
    expect(expression).toMatchObject({ staccato: [{ hand: 'L', voice: 1, step: 1 }], slurs: [{ hand: 'L', voice: 2, from: 0, to: 2 }] });
    // A note both voices start together is one key, as printed music shares a notehead: one finger for both.
    expect(pieceProblems(tune('<< D3:2. // D3:2 B2:4 >> |'))).toEqual([]);
    expect(pieceMusic(tune('<< D3:2. // D3:2 B2:4 >> |'), 'L').steps[0].expect.map((n) => n.midi)).toEqual([50, 50]);
    expect(pieceProblems(tune('<< D3:2.-1 // D3:2-2 B2:4-3 >> |'))).toEqual(['L: the voices share D3 in bar 1 with different fingers']);
    expect(pieceProblems(tune('<< D3:2. // B2:4 D3:2 >> |'))).toEqual(['L: one voice plays D3 while the other holds it, in bar 1']);
  });

  it('plays an upbeat as written: the exercise starts before the first bar line', () => {
    const tune: Piece = {
      id: 'test-upbeat', title: 'Upbeat', composer: 'Test', stage: 3, key: 'C', mode: 'major', time: '3/4', pickup: '4', bpm: 90,
      parts: { R: { thumb: 'C4', notes: 'G4:4\\mf | E4:2. | C4:2 |' }, L: { thumb: 'C3', notes: 'r:4 | C3:2.-5 | G2:2-1 |' } },
      together: true, uses: [], source: { from: 'test', licence: 'Public domain' },
    };
    expect(pieceProblems(tune)).toEqual([]);
    const both = pieceMusic(tune, 'B');
    expect([both.pickup, both.steps.map((s) => s.dur)]).toEqual([1, [1, 3, 2]]);
    // The left hand alone comes in on the first bar line: no upbeat, and the piece's mf on its first note.
    const left = pieceMusic(tune, 'L');
    expect([left.pickup, left.steps.map((s) => s.dur), left.expression?.dynamics]).toEqual([0, [3, 2], [{ step: 0, mark: 'mf' }]]);
  });

  it('reads the sustain pedal on the note it moves with, played with the hand it is written in', () => {
    const marks = parsePart('C3:2\\sustainOn G3 | C3\\sustainOff\\sustainOn G3\\sustainOff |', 'L', 'G3', 4).notes.map((n) => n.marks.pedal);
    expect(marks).toEqual(['down', undefined, 'change', 'up']);
    const tune: Piece = {
      id: 'test-pedal', title: 'Pedal', composer: 'Test', stage: 5, key: 'C', mode: 'major', time: '4/4', bpm: 60,
      parts: { R: { thumb: 'C4', notes: 'E4:1 | D4:2 E4 |' }, L: { thumb: 'G3', notes: 'C3:2\\sustainOn G3 | G2:4-5\\sustainOff\\sustainOn B2 D3:2 |' } },
      together: true, uses: [], source: { from: 'test', licence: 'Public domain' },
    };
    expect(pieceProblems(tune)).toEqual([]);
    // Both hands: a step wherever either starts a note; the change at bar 2's first.
    const both = pieceMusic(tune, 'B');
    expect([both.steps.map((s) => s.dur), both.expression?.pedal]).toEqual([[2, 2, 1, 1, 2], [{ step: 0, mark: 'down' }, { step: 2, mark: 'change' }]]);
    expect(pieceMusic(tune, 'L').expression?.pedal).toEqual([{ step: 0, mark: 'down' }, { step: 2, mark: 'change' }]);
    expect(pieceMusic(tune, 'R').expression).toBeUndefined();
  });

  it('finds the pedal pressed while down, let up or changed while up, and on the second half of a tie', () => {
    const tune = (L: string): Piece => ({
      id: 'test-pedal', title: 'Pedal', composer: 'Test', stage: 5, key: 'C', mode: 'major', time: '4/4', bpm: 60,
      parts: { L: { thumb: 'G3', notes: L } }, together: false, uses: [], source: { from: 'test', licence: 'Public domain' },
    });
    expect(pieceProblems(tune('C3:2\\sustainOn G3\\sustainOn | C3\\sustainOff G3\\sustainOff |'))).toEqual([
      'the pedal is pressed in bar 1 while it is down', 'the pedal is let up in bar 2 while it is up',
    ]);
    expect(pieceProblems(tune('C3:1\\sustainOff\\sustainOn |'))).toEqual(['the pedal is changed in bar 1 while it is up']);
    expect(() => parsePart('C3:2~ C3\\sustainOn r |', 'L', 'G3', 4)).toThrow('the pedal on the second half of a tie');
  });

  it('reads a clef change before the note it comes at, and gives it the step of that hand\'s next note', () => {
    const part = parsePart('C3:2 r:4 \\clef treble E4-1 | \\clef bass r:2 G2-5 |', 'L', 'G3', 4);
    expect(part.clefs).toEqual([{ at: 3, clef: 'treble' }, { at: 4, clef: 'bass' }]);
    expect(parsePart('C3:1 |', 'L', 'G3', 4).clefs).toBeUndefined();
    expect(() => parsePart('\\clef alto C3:1 |', 'L', 'G3', 4)).toThrow('"alto" is not a clef the staff draws');
    expect(() => parsePart('C3:1 | \\clef', 'L', 'G3', 4)).toThrow('"\\clef" with no clef after it');
    const tune: Piece = {
      id: 'test-clef', title: 'Clef', composer: 'Test', stage: 5, key: 'C', mode: 'major', time: '4/4', bpm: 60,
      parts: { R: { thumb: 'C5', notes: 'C5:4 D5 E5 F5 | G5:1 |' }, L: { thumb: 'G3', notes: 'C3:2 r:4 \\clef treble E4-1 | \\clef bass r:2 G2:2-5 |' } },
      together: true, uses: [], source: { from: 'test', licence: 'Public domain' },
    };
    // Hands together a step each quarter then the bar's whole: the treble clef at E4 (step 3), the bass at G2,
    // which comes after the rest (step 4 is G5's alone, so step 5).
    expect(pieceMusic(tune, 'B').clefChanges).toEqual([{ hand: 'L', step: 3, clef: 'treble' }, { hand: 'L', step: 5, clef: 'bass' }]);
    expect(pieceMusic(tune, 'L').clefChanges).toEqual([{ hand: 'L', step: 1, clef: 'treble' }, { hand: 'L', step: 2, clef: 'bass' }]);
    expect(pieceMusic(tune, 'R').clefChanges).toBeUndefined();
    expect(expand(drillById('piece.fur-elise-opening')!, 'A', 'L').clefChanges?.map((c) => c.clef)).toEqual(['treble', 'bass']);
  });
});

describe('a piece wider than 49 keys', () => {
  it('puts bars in by number, the upbeat bar 0, not inside two voices across a bar line', () => {
    expect(withBars('C4:4 | D4:2 E4 | F4:1 |', { 2: 'G4:1' })).toBe('C4:4 | G4:1 | F4:1 |');
    expect(withBars('G4:4 | C5:2. | B4:2 |', { 0: 'G3:4', 2: 'B3:2' }, 1)).toBe('G3:4 | C5:2. | B3:2 |');
    expect(withBars('<< C5:2. | D5 // E4:2. | F4 >> | G4:2. |', { 3: 'G3:2.' })).toBe('<< C5:2. | D5 // E4:2. | F4 >> | G3:2. |');
    expect(() => withBars('<< C5:2. | D5 // E4:2. | F4 >> |', { 1: 'G3:2.' })).toThrow('Bar 1 is inside two voices that cross a bar line');
    expect(() => withBars('C4:1 |', { 5: 'G4:1' })).toThrow('No bar 5 to put in');
  });

  it('is played as written on a keyboard wide enough, and with its bars for a smaller one on a smaller one, said in words', () => {
    // B1 to D5: 52 keys apart, but a keyboard that runs from C to C needs 61 for both (C1 to C6).
    const wide: Piece = {
      id: 'test-wide', title: 'Wide', composer: 'Test', stage: 4, key: 'C', mode: 'major', time: '4/4', bpm: 90,
      parts: { R: { thumb: 'C5', notes: 'C5:1 | D5:1 |' }, L: { thumb: 'C2', notes: 'C2:1-1 | B1:1-2 |' } },
      together: true, uses: [], source: { from: 'test', licence: 'Public domain' },
      smaller: { L: { 1: 'C3:1-1' } },
    };
    expect([pieceKeys(wide), pieceProblems(wide)]).toEqual([61, ['for 49 keys: it needs 61 keys, more than 49']]);
    const fits = { ...wide, smaller: { L: { 1: 'C3:1-1', 2: 'B2:1-2' } } };
    expect(pieceProblems(fits)).toEqual([]);
    expect(smallerText(fits)).toBe('On a keyboard of fewer than 61 keys, the left hand plays bars 1 and 2 an octave higher.');
    const low = (keys: number) => Math.min(...pieceMusic(fits, 'L', keys).steps.flatMap((s) => s.expect.map((n) => n.midi)));
    expect([low(49), low(52), low(61), low(88)]).toEqual([47, 47, 35, 35]);
    // A1 to A5 is 49 keys apart, and still needs 61: no 49-key keyboard has both.
    expect(pieceKeys({ ...wide, parts: { R: { thumb: 'A5', notes: 'A5:1 |' }, L: { thumb: 'A1', notes: 'A1:1-1 |' } }, smaller: undefined })).toBe(61);
    expect(pieceKeys({ ...wide, parts: { R: { thumb: 'C6', notes: 'C6:1 |' }, L: { thumb: 'C2', notes: 'C2:1-1 |' } }, smaller: undefined })).toBe(49);
    expect(expand(drillById('piece.clementi-36-1')!, 'C', 'L', { keys: 61 }).steps.some((s) => s.expect.some((n) => n.midi === 36))).toBe(true);
    expect(expand(drillById('piece.clementi-36-1')!, 'C', 'L').steps.some((s) => s.expect.some((n) => n.midi === 36))).toBe(false);
    expect(smallerText({ ...fits, smaller: { L: { 2: 'B1:2-2 r:2' } } })).toBe('On a keyboard of fewer than 61 keys, the left hand plays bar 2 differently.');
    // Only a bar's low notes moved, as a bass under a chord.
    const bass: Piece = { ...wide, parts: { ...wide.parts, L: { thumb: 'C3', notes: '<C2-5 E3-1>:1 | <B1-5 D3-1>:1 | <B1-5 D3-1>:1 |' } } };
    expect(smallerText({ ...bass, smaller: { L: { 2: '<B2-2 D3-1>:1' } } })).toBe('On a keyboard of fewer than 61 keys, the left hand plays bar 2 with its lowest notes an octave higher.');
    expect(smallerText({ ...bass, smaller: { L: { 2: '<B2-2 D3-1>:1', 3: '<B2-2 D3-1>:1' } } }))
      .toBe('On a keyboard of fewer than 61 keys, the left hand plays bars 2 and 3 with their lowest notes an octave higher.');
    expect(smallerText({ ...bass, smaller: { L: { 2: '<B2-2 E3-1>:1' } } })).toBe('On a keyboard of fewer than 61 keys, the left hand plays bar 2 differently.');
    // Only a bar's lowest notes left out, the rest as written; three bars in a row or more as a range.
    const octaves: Piece = { ...wide, parts: { ...wide.parts, L: { thumb: 'C3', notes: '<C2-5 C3-1>:1 | <B1-5 B2-1>:1 | <B1-5 B2-1>:1 | <A1-5 A2-1>:2 C3-1 |' } } };
    expect(smallerText({ ...octaves, smaller: { L: { 2: 'B2:1-1', 3: 'B2:1-1', 4: 'A2:2-1 C3-1' } } }))
      .toBe('On a keyboard of fewer than 61 keys, the left hand plays bars 2–4 without their lowest notes.');
    expect(smallerText({ ...octaves, smaller: { L: { 2: 'B2:1-1' } } })).toBe('On a keyboard of fewer than 61 keys, the left hand plays bar 2 without its lowest notes.');
    // A bar whose only change is the note tied on into it goes as the bar the note starts in.
    const held: Piece = { ...wide, parts: { ...wide.parts, L: { thumb: 'C3', notes: '<C2-5 C3-1>:1 | <B1-5 B2-1>:1~ | <B1-5 B2-1>:2 C3:2-1 |' } } };
    expect(smallerText({ ...held, smaller: { L: { 2: 'B2:1-1~', 3: 'B2:2-1 C3:2-1' } } })).toBe('On a keyboard of fewer than 61 keys, the left hand plays bars 2 and 3 without their lowest notes.');
    // Leaving out a note above one kept is not "the lowest".
    expect(smallerText({ ...octaves, smaller: { L: { 4: 'A1:2-1 C3-1' } } })).toBe('On a keyboard of fewer than 61 keys, the left hand plays bar 4 differently.');
    expect(pieceProblems({ ...wide, smaller: undefined })).toEqual(['it needs 61 keys, more than 49']);
  });
});

describe('the pieces', () => {
  it('all read cleanly: whole bars, hands of one length, never on one key together, within four octaves', () => {
    for (const p of PIECES) expect([p.id, pieceProblems(p)]).toEqual([p.id, []]);
  });

  it('are each titled apart from the drills and each other, after a stage with a test, using drills learned by then', () => {
    const titles = [...DRILLS.map((d) => d.title), ...PIECES.map((p) => p.title)];
    expect(new Set(titles).size).toBe(titles.length);
    for (const p of PIECES) {
      expect(STAGES.some((s) => s.n === p.stage)).toBe(true);
      for (const use of p.uses) expect([p.id, use, (drillById(use)?.stage ?? 99) <= p.stage]).toEqual([p.id, use, true]);
    }
  });

  it('set a composer\'s music before stage 4 only arranged, and say how; the tune stays as the edition has it', () => {
    for (const p of PIECES.filter((x) => x.stage < 4 && !x.composer.startsWith('Traditional'))) expect([p.id, !!p.arranged]).toEqual([p.id, true]);
    const tune = (id: string, n: number): string =>
      writtenParts(pieceById(id)!).R!.notes.slice(0, n).map((w) => w.notes.map((x) => pitchName(x.pitch)).join('+')).join(' ');
    expect(tune('fur-elise', 12)).toBe('E5 D♯5 E5 D♯5 E5 B4 D5 C5 A4 C4 E4 A4');
    expect(tune('mountain-king', 13)).toBe('A4 B4 C5 D5 E5 C5 E5 D♯5 B4 D♯5 D5 B♭4 D5');      // Grieg's B minor, a step lower
    expect(tune('gymnopedie', 9)).toBe('F♯5 A5 G5 F♯5 C♯5 B4 C♯5 D5 A4');
    expect(tune('prelude-c', 6)).toBe('G4 C5 E5 G4 C5 E5');
    // The prelude's left hand: two notes, the second an eighth later, both held to the bar's end.
    const left = writtenParts(pieceById('prelude-c')!).L!.notes.slice(0, 2);
    expect(left.map((w) => `${pitchName(w.notes[0].pitch)}@${w.at}+${w.beats}`)).toEqual(['C4@0+4', 'E4@0.5+3.5']);
  });

  it('are drills of their own, found by id, in their key alone, each hand and then together', () => {
    const ode = drillById('piece.ode-to-joy')!;
    expect(isPiece(ode)).toBe(true);
    expect(DRILLS.some(isPiece)).toBe(false);
    expect(ode.hands).toEqual(['R', 'L', 'B']);
    expect(drillById('piece.mary-lamb')!.hands).toEqual(['R', 'L']);         // a tune for each hand alone
    expect(parseSkill('piece.jingle-bells.G.B')).toEqual({ drill: 'piece.jingle-bells', key: 'G', hand: 'B' });
    expect(parseSkill('piece.jingle-bells.C.B')).toBeNull();
    expect(skillTitle('piece.ode-to-joy.C.R')).toBe('Ode to Joy, right hand');
    expect(PIECE_DRILLS).toHaveLength(PIECES.length);
  });

  it('play as an exercise: one hand alone, or both merged into steps, with the time signature and the key', () => {
    const ode = drillById('piece.ode-to-joy')!;
    const right = expand(ode, 'C', 'R');
    expect(right.title).toBe('Ode to Joy');
    expect(right.subtitle).toBe('Right hand · Ludwig van Beethoven, theme, with a left hand added · 100 bpm');
    expect(right.time).toEqual({ top: 4, bottom: 4 });
    expect(right.target).toBe(100);                                               // learned at its marked tempo
    expect(right.clefs).toBeUndefined();                                          // each hand on its usual staff
    expect(expand(drillById('piece.wooden-soldiers')!, 'D', 'B').clefs).toEqual({ L: 'treble' });   // the left hand written high
    expect(right.steps.slice(0, 4).map((s) => [s.label, s.expect[0].finger, s.detail])).toEqual([['E', 3, 'Bar 1'], ['E', 3, 'Bar 1'], ['F', 4, 'Bar 1'], ['G', 5, 'Bar 1']]);
    expect(right.expression?.dynamics).toEqual([{ step: 0, mark: 'mf' }]);
    const both = expand(ode, 'C', 'B');
    expect(both.steps[0].expect.map((n) => [n.hand, n.midi])).toEqual([['R', 64], ['L', 48]]);
    expect(both.steps[0].expect[1].beats).toBe(4);                             // the left hand's C held under the bar
    // Bar 12: the right hand rests while the left plays the tune's low G.
    const bar12 = both.steps.filter((s) => s.detail === 'Bar 12');
    expect(bar12.map((s) => s.expect.map((n) => `${n.hand}${n.midi}`).join(' '))).toEqual(['R60 L48', 'R62', 'L55']);
    const left = expand(ode, 'C', 'L');
    expect(left.steps).toHaveLength(22);
    expect(left.expression?.dynamics).toEqual([{ step: 0, mark: 'mf' }]);     // the piece's dynamics, in either hand
    expect(expand(drillById('piece.twinkle')!, 'D', 'R').signature).toEqual({ accidental: 1, count: 2 });
  });

  it('show their ornaments, said in words with the piece, and spare the keys they add', () => {
    expect(ornamentText(pieceById('minuet-g')!)).toBe('Its ornaments (a short trill, 4 mordents and a grace note) are shown on the staff but not checked: play them, or only the notes they decorate.');
    expect(ornamentText(pieceById('minuet-c-minor')!)).toBe('Its ornament (a trill) is shown on the staff but not checked: play it, or only the notes it decorates.');
    expect(ornamentText(pieceById('polonaise-g-minor')!)).toBeNull();
    const minuet = pieceMusic(pieceById('minuet-g')!, 'B');
    expect(minuet.expression!.ornaments!.map((o) => o.kind)).toEqual(['mordent', 'mordent', 'mordent', 'mordent', 'prall']);
    const grace = minuet.expression!.graces![0];
    expect([minuet.steps[grace.step].detail, pitchName(grace.notes[0])]).toEqual(['Bar 8', 'B4']);
    expect(minuet.steps[grace.step].spare).toEqual([71]);
  });

  it('mark hairpins in the hand they are written in, to the dynamic that ends them', () => {
    const joy = expand(drillById('piece.joy-to-the-world')!, 'C', 'B');
    const [pin] = joy.expression!.hairpins;
    expect(pin).toMatchObject({ hand: 'R', kind: 'cresc' });
    expect(joy.steps[pin.from].detail).toBe('Bar 14');
    expect(joy.steps[pin.to].detail).toBe('Bar 16');
    expect(joy.expression!.dynamics.map((d) => d.mark)).toEqual(['f', 'mp', 'f']);
    expect(pieceById('joy-to-the-world')!.source.licence).toBe('Public domain');
  });

  it('are public domain or CC BY, but for the Moonlight Sonata, CC BY-SA, credited with a link to its terms', () => {
    const shared = PIECES.filter((p) => p.source.licence !== 'Public domain' && !p.source.licence.startsWith('CC BY '));
    expect(shared.map((p) => [p.id, p.source.licence, p.source.credit])).toEqual([['moonlight-1', 'CC BY-SA 2.5', 'Stewart Holmes']]);
    expect(LICENCE_URLS['CC BY-SA 2.5']).toBe('https://creativecommons.org/licenses/by-sa/2.5/');
    expect(LICENCE_URLS['Public domain']).toBeUndefined();
  });

  it('play the Moonlight Sonata\'s first movement as written on 61 keys, and without its bass\'s lowest notes on 49', () => {
    const moon = pieceById('moonlight-1')!;
    const right = writtenParts(moon).R!, left = writtenParts(moon).L!;
    expect([Math.round(right.beats / 4), Math.round(left.beats / 4)]).toEqual([69, 69]);
    expect(pieceKeys(moon)).toBe(61);
    // Bar 35's top note, D sharp, an octave lower.
    expect(right.notes.filter((n) => n.bar === 35).map((n) => pitchName(n.notes[0].pitch)).slice(-3)).toEqual(['B♯5', 'A5', 'D♯5']);
    // The tune goes into the bass clef and back: in bars 37 to 41, then 63 and 65.
    expect(right.clefs!.map((c) => `${c.clef}@${Math.floor(c.at / 4 + 1e-6) + 1}`)).toEqual(['bass@37', 'treble@42', 'bass@63', 'treble@64', 'bass@65']);
    // Bar 29 starts its triplets with a rest; bar 63 ties one over the beat.
    expect(right.notes.find((n) => n.bar === 29 && n.voice === 2)!.at % 4).toBeCloseTo(1 / 3);
    expect(right.notes.find((n) => n.bar === 63 && n.tied)!.tied!.map((b) => Math.round(b * 3))).toEqual([1, 1]);
    const low = (keys: number) => Math.min(...pieceMusic(moon, 'L', keys).steps.flatMap((s) => s.expect.map((n) => n.midi)));
    expect([low(49), low(61)]).toEqual([36, 29]);                                  // C2 (B sharp 1), and F1
    expect(smallerText(moon)).toBe('On a keyboard of fewer than 61 keys, the left hand plays bars 2–4, 7, 8, 12–21, 23, 27–41, 44, 45, 50, 55, 58, 59, 63 and 65 without their lowest notes.');
  });
});
