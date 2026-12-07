import { describe, expect, it } from 'vitest';
import { pitchName } from '@ppt/theory';
import { DRILLS, PIECES, PIECE_DRILLS, type Piece, STAGES, drillById, expand, isPiece, lengthOf, parsePart, parseSkill, partVoice, pieceById, pieceMusic, pieceProblems, skillTitle } from './index';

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

  it('mark hairpins in the hand they are written in, to the dynamic that ends them', () => {
    const joy = expand(drillById('piece.joy-to-the-world')!, 'C', 'B');
    const [pin] = joy.expression!.hairpins;
    expect(pin).toMatchObject({ hand: 'R', kind: 'cresc' });
    expect(joy.steps[pin.from].detail).toBe('Bar 14');
    expect(joy.steps[pin.to].detail).toBe('Bar 16');
    expect(joy.expression!.dynamics.map((d) => d.mark)).toEqual(['f', 'mp', 'f']);
    expect(pieceById('joy-to-the-world')!.source.licence).toBe('Public domain');
  });
});
