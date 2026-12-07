import type { DrillTemplate } from './recipes';
import { type Piece, pieceHands } from './pieces';

/**
 * The pieces, as data: each opens when the test of its stage is passed. Notation: see `parsePart`. Stages 0 to 3
 * have folk tunes and famous themes set for the stage (each hand in the positions and shapes it has learned);
 * real pieces as their composers wrote them come later. Every source is public domain, or CC BY with its credit.
 */

const TRADITIONAL = (tune: string): Piece['source'] => ({ from: `${tune}; set for this app`, licence: 'Public domain' });

export const PIECES: Piece[] = [
  // Stage 0: the C position, each hand alone, the same tune an octave apart.
  {
    id: 'hot-cross-buns', title: 'Hot Cross Buns', composer: 'Traditional (English)', stage: 0, key: 'C', mode: 'major', time: '4/4', bpm: 90,
    parts: {
      R: { thumb: 'C4', notes: 'E4:4 D4 C4:2 | E4:4 D4 C4:2 | C4:8 C4 C4 C4 D4 D4 D4 D4 | E4:4 D4 C4:2 |' },
      L: { thumb: 'G3', notes: 'E3:4 D3 C3:2 | E3:4 D3 C3:2 | C3:8 C3 C3 C3 D3 D3 D3 D3 | E3:4 D3 C3:2 |' },
    },
    together: false, uses: ['orient.fingers', 'orient.find'], source: TRADITIONAL('A street cry from London'),
    about: 'Three notes, E, D and C: fingers 3, 2 and 1 in the right hand, 3, 4 and 5 in the left.',
  },
  {
    id: 'mary-lamb', title: 'Mary Had a Little Lamb', composer: 'Traditional (American)', stage: 0, key: 'C', mode: 'major', time: '4/4', bpm: 100,
    parts: {
      R: { thumb: 'C4', notes: 'E4:4 D4 C4 D4 | E4 E4 E4:2 | D4:4 D4 D4:2 | E4:4 G4 G4:2 | E4:4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:1 |' },
      L: { thumb: 'G3', notes: 'E3:4 D3 C3 D3 | E3 E3 E3:2 | D3:4 D3 D3:2 | E3:4 G3 G3:2 | E3:4 D3 C3 D3 | E3 E3 E3 E3 | D3 D3 E3 D3 | C3:1 |' },
    },
    together: false, uses: ['orient.fingers', 'orient.find'], source: TRADITIONAL('The American nursery tune (1830s)'),
    about: 'Four notes of the C position. The G is a reach of the fifth finger in the right hand, the thumb in the left.',
  },

  // Stage 1: five-finger positions, hands together, the left hand holding the key note or the fifth.
  {
    id: 'ode-to-joy', title: 'Ode to Joy', composer: 'Ludwig van Beethoven', arranged: 'theme, with a left hand added', stage: 1, key: 'C', mode: 'major', time: '4/4', bpm: 100,
    parts: {
      R: {
        thumb: 'C4',
        notes: 'E4:4\\mf E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:4. D4:8 D4:2 | E4:4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:4. C4:8 C4:2 |'
          + ' D4:4 D4 E4 C4 | D4 E4:8 F4 E4:4 C4 | D4 E4:8 F4 E4:4 D4 | C4 D4 r:2 |'
          + ' E4:4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:4. C4:8 C4:2 |',
      },
      L: { thumb: 'G3', notes: 'C3:1 | G3 | C3 | C3:2 G3 | C3:1 | G3 | C3 | G3:2 C3 | G3:2 C3 | G3:2 C3 | G3:1 | C3:2 G3 | C3:1 | G3 | C3 | G3:2 C3 |' },
    },
    together: true, uses: ['five.major'], source: { from: 'Beethoven, Symphony No. 9 (1824), the theme of the last movement; set for this app', licence: 'Public domain' },
    about: 'All in the C position. In bar 12 the tune dips to a low G: the left hand plays it.',
  },
  {
    id: 'lightly-row', title: 'Lightly Row', composer: 'Traditional (German)', stage: 1, key: 'C', mode: 'major', time: '4/4', bpm: 100,
    parts: {
      R: {
        thumb: 'C4',
        notes: 'G4:4\\mf E4 E4:2 | F4:4 D4 D4:2 | C4:4 D4 E4 F4 | G4 G4 G4:2 | G4:4 E4 E4:2 | F4:4 D4 D4:2 | C4:4 E4 G4 G4 | C4:1 |'
          + ' D4:4\\p D4 D4 D4 | D4 E4 F4:2 | E4:4 E4 E4 E4 | E4 F4 G4:2 | G4:4\\mf E4 E4:2 | F4:4 D4 D4:2 | C4:4 E4 G4 G4 | C4:1 |',
      },
      L: { thumb: 'G3', notes: 'C3:1 | G3 | C3 | G3 | C3 | G3 | C3 | C3 | G3 | G3 | C3 | C3 | C3 | G3 | C3 | C3 |' },
    },
    together: true, uses: ['five.major'], source: TRADITIONAL('The German children\'s song "Hänschen klein"'),
    about: 'The middle part is marked piano: play it softly, then forte again for the last line.',
  },
  {
    id: 'jingle-bells', title: 'Jingle Bells', composer: 'James Lord Pierpont', arranged: 'chorus, with a left hand added', stage: 1, key: 'G', mode: 'major', time: '4/4', bpm: 110,
    parts: {
      R: {
        thumb: 'G4',
        notes: 'B4:4\\f B4 B4:2 | B4:4 B4 B4:2 | B4:4 D5 G4:4. A4:8 | B4:1 | C5:4 C5 C5:4. C5:8 | C5:4 B4 B4 B4:8 B4 | B4:4 A4 A4 B4 | A4:2 D5 |'
          + ' B4:4 B4 B4:2 | B4:4 B4 B4:2 | B4:4 D5 G4:4. A4:8 | B4:1 | C5:4 C5 C5:4. C5:8 | C5:4 B4 B4 B4:8 B4 | D5:4 D5 C5 A4 | G4:1 |',
      },
      L: { thumb: 'D3', notes: 'G2:1 | G2 | G2 | G2 | C3 | G2 | A2 | D3 | G2 | G2 | G2 | G2 | C3 | G2 | D3 | G2 |' },
    },
    together: true, uses: ['five.major'], source: { from: 'James Lord Pierpont, "One Horse Open Sleigh" (1857), the chorus as it is sung today; set for this app', licence: 'Public domain' },
    about: 'In the G position: the right thumb on G, the left little finger on the G below.',
  },

  // Stage 2: past five notes, with the key signature: a stretch, and the thumb passing under.
  {
    id: 'twinkle', title: 'Twinkle, Twinkle, Little Star', composer: 'Traditional (French)', stage: 2, key: 'D', mode: 'major', time: '4/4', bpm: 100,
    parts: {
      R: {
        thumb: 'D4',
        notes: 'D4:4\\mf D4 A4-4 A4 | B4 B4 A4:2 | G4:4-4 G4 F#4 F#4 | E4 E4 D4:2 | A4:4\\p A4 G4 G4 | F#4 F#4 E4:2 | A4:4 A4 G4 G4 | F#4 F#4 E4:2 |'
          + ' D4:4\\mf D4 A4-4 A4 | B4 B4 A4:2 | G4:4-4 G4 F#4 F#4 | E4 E4 D4:2 |',
      },
      L: { thumb: 'A3', notes: 'D3:1 | G3:2 D3 | G3:2 D3 | A3:2 D3 | D3:2 A3 | D3:2 A3 | D3:2 A3 | D3:2 A3 | D3:1 | G3:2 D3 | G3:2 D3 | A3:2 D3 |' },
    },
    together: true, uses: ['five.major', 'scale.up'], source: TRADITIONAL('The French tune "Ah! vous dirai-je, maman" (1761)'),
    about: 'In D major: every F is F sharp. The tune climbs a sixth, so the hand stretches: 4 on A, 5 on B, then 4 on G to come back.',
  },
  {
    id: 'joy-to-the-world', title: 'Joy to the World', composer: 'Lowell Mason, after Handel', arranged: 'in C, note values doubled, with a left hand added', stage: 2, key: 'C', mode: 'major', time: '4/4', bpm: 132,
    parts: {
      R: {
        thumb: 'F4',
        notes: 'C5:2\\f B4:4. A4:8 | G4:2. F4:4 | E4:2-3 D4:2 | C4:2. G4:4-2 | A4:2. A4:4 | B4:2. B4:4 | C5:2. C5:4 | C5:4 B4 A4 G4 |'
          + ' G4:4. F4:8 G4:4 C5 | C5:4 B4 A4 G4 | G4:4.-5\\mp F4:8 E4:4 E4 | E4:4 E4 E4 E4:8 F4 | G4:2. F4:8 E4 | D4:4\\< D4 D4 D4:8 E4 | F4:2. E4:8 D4 |'
          + ' C4:4\\f C5:2-5 A4:4 | G4:4. F4:8 E4:4-3 F4 | E4:2 D4 | C4:1 |',
      },
      L: { thumb: 'G3', notes: 'C3:1 | C3:2. F3:4 | G3:1 | C3:2. E3:4 | F3:1 | G3 | C3 | C3 | C3 | C3 | C3 | C3 | C3 | G3 | G3 | C3:2. F3:4 | G3:1 | G3 | C3 |' },
    },
    together: true, uses: ['scale.updown'],
    source: { from: 'The hymn tune "Antioch" (1839), from the Mutopia Project edition, placed in the public domain by its typesetter', url: 'https://www.mutopiaproject.org/ftp/HandelGF/antioch/antioch.ly', licence: 'Public domain' },
    about: 'It opens with the C major scale coming down, fingered as the scale is: 5 4 3 2 1, then 3 crosses over the thumb.',
  },

  // Stage 3: the left hand plays triads, in root position and inverted so it hardly moves.
  {
    id: 'au-clair', title: 'Au clair de la lune', composer: 'Traditional (French)', stage: 3, key: 'C', mode: 'major', time: '4/4', bpm: 96,
    parts: {
      R: {
        thumb: 'C4',
        notes: 'C4:4\\mp C4 C4 D4 | E4:2 D4 | C4:4 E4 D4 D4 | C4:1 | C4:4 C4 C4 D4 | E4:2 D4 | C4:4 E4 D4 D4 | C4:1 |'
          + ' D4:4-5\\mf D4 D4 D4 | A3:2 A3 | D4:4 C4 B3 A3 | G3:1 |'
          + ' C4:4-1\\mp C4 C4 D4 | E4:2 D4 | C4:4 E4 D4 D4 | C4:1 |',
      },
      L: {
        thumb: 'G3',
        notes: '<C3 E3 G3>:1 | <C3 E3 G3>:2 <B2-5 D3-3 G3-1> | <C3 E3 G3>:2 <B2-5 D3-3 G3-1> | <C3 E3 G3>:1 |'
          + ' <C3 E3 G3>:1 | <C3 E3 G3>:2 <B2-5 D3-3 G3-1> | <C3 E3 G3>:2 <B2-5 D3-3 G3-1> | <C3 E3 G3>:1 |'
          + ' <B2-5 D3-3 G3-1>:1 | <A2-5 D3-2 F3-1> | <B2-5 D3-3 G3-1> | <G2-5 B2-3 D3-1> |'
          + ' <C3-5 E3-3 G3-1>:1 | <C3 E3 G3>:2 <B2-5 D3-3 G3-1> | <C3 E3 G3>:2 <B2-5 D3-3 G3-1> | <C3 E3 G3>:1 |',
      },
    },
    together: true, uses: ['triad.I', 'five.major'], source: TRADITIONAL('The French song "Au clair de la lune"'),
    about: 'The left hand plays C major (C E G) and G major with B at the bottom, its first inversion, so the hand barely moves. The middle line moves the right hand down to G.',
  },
];

/** The drill a piece is practised as: its own key, each hand alone and then together. */
export const pieceDrillId = (id: string): string => `piece.${id}`;
export const PIECE_DRILLS: DrillTemplate[] = PIECES.map((p) => ({
  id: pieceDrillId(p.id), stage: p.stage, title: p.title, recipe: { kind: 'piece', piece: p.id, mode: p.mode }, hands: pieceHands(p), keys: [p.key],
}));
export const pieceById = (id: string): Piece | undefined => PIECES.find((p) => p.id === id);
