import { MOONLIGHT } from './moonlight';
import type { DrillTemplate } from './recipes';
import { type Piece, pieceHands } from './pieces';

/**
 * The pieces, as data: each opens when the test of its stage is passed. Notation: see `parsePart`. Stages 0 to 3
 * have folk tunes and famous themes set for the stage (each hand in the positions and shapes it has learned);
 * real pieces as their composers wrote them come later. Every source is public domain, or CC BY with its credit;
 * the one CC BY-SA piece, the Moonlight Sonata's first movement, is in a file of its own under that licence.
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

  // Stage 2: a famous theme, arranged: a minor tune, played detached, growing louder.
  {
    id: 'mountain-king', title: 'In the Hall of the Mountain King', composer: 'Edvard Grieg', arranged: 'the theme, in A minor, with a left hand and a last bar added', stage: 2, key: 'A', mode: 'minor', time: '4/4', bpm: 100,
    parts: {
      R: {
        thumb: 'A4',
        notes: 'A4:8-.\\p B4-. C5-. D5-. E5-.-> C5-. E5:4-. | D#5:8-.-> B4-. D#5:4-. D5:8-.-> Bb4-. D5:4-. | A4:8-. B4-. C5-1-. D5-. E5-.-> C5-. E5-2-. A5-. | G5-. E5-. C5-1-. E5-. G5:2-> |'
          + ' E4:8-1-.\\mp F#4-. G#4-. A4-. B4-.-> G#4-. B4:4-. | C5:8-5-.-> G#4-. C5:4-. B4:8-.-> G#4-. B4:4-. | E4:8-1-. F#4-. G#4-. A4-. B4-.-> G#4-. B4:4-. | C5:8-5-.-> G#4-. C5:4-. B4:2-> |'
          + ' A4:8-1-.\\mf B4-. C5-. D5-. E5-.-> C5-. E5:4-. | D#5:8-.-> B4-. D#5:4-. D5:8-.-> Bb4-. D5:4-. | A4:8-. B4-. C5-1-. D5-. E5-.-> C5-. E5-2-. A5-. | G5-. E5-. C5-1-. E5-. G5:2-> |'
          + ' A4:2-1->\\f r:2 |',
      },
      L: {
        thumb: 'E3',
        notes: 'A2:4-. E3-. A2-. E3-. | A2-. E3-. A2-. E3-. | A2-. E3-. A2-. E3-. | C3-5-. G3-. C3-. G3-. |'
          + ' E2-5-. B2-. E2-. B2-. | C2-5-. G#2-. E2-5-. B2-. | E2-. B2-. E2-. B2-. | C2-5-. G#2-. E2-5-. B2-. |'
          + ' A2-5-. E3-. A2-. E3-. | A2-. E3-. A2-. E3-. | A2-. E3-. A2-. E3-. | C3-5-. G3-. C3-. G3-. |'
          + ' <A2-5 E3-1>:2 r:2 |',
      },
    },
    together: true, uses: ['five.minor', 'scale.up', 'touch.five.legato'],
    source: {
      from: "Grieg's own piano version of the music for Peer Gynt, Op. 46 No. 4 (1888), from the University Society edition of 1918, as typeset for the Mutopia Project by Coyau and placed in the public domain; set for this app",
      url: 'https://www.mutopiaproject.org/ftp/GriegE/O46/Dans_l_antre_du_roi_de_la_montagne/Dans_l_antre_du_roi_de_la_montagne.ly', licence: 'Public domain',
    },
    about: 'Every note short and detached (staccato), the first of each group leaned on. The tune creeps up the A minor five-finger pattern, then the same tune climbs from E with G sharp. It starts soft and grows louder each time, as the whole piece does.',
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

  // Stage 3: a famous opening, arranged: the right hand's tune and the left hand's broken chords take turns.
  {
    id: 'fur-elise', title: 'Für Elise', composer: 'Ludwig van Beethoven', arranged: 'the opening, in notes twice as long', stage: 3, key: 'A', mode: 'minor', time: '3/4', pickup: '4', bpm: 72,
    parts: {
      R: {
        thumb: 'A4',
        notes: 'E5:8\\p D#5 | E5 D#5 E5 B4 D5 C5 | A4:4 r:8 C4-1 E4-2 A4-4 | B4:4 r:8 E4 G#4-2 B4 | C5:4 r:8 E4-1 E5-5 D#5 |'
          + ' E5:8 D#5 E5 B4 D5 C5 | A4:4-1 r:8 C4-1 E4-2 A4-4 | B4:4 r:8 E4 C5-5 B4 | A4:2 |',
      },
      L: {
        thumb: 'A3',
        notes: 'r:4 | r:2. | A2:8-5 E3-2 A3-1 r:4. | E2:8-5 E3-2 G#3-1 r:4. | A2:8-5 E3-2 A3-1 r:4. |'
          + ' r:2. | A2:8-5 E3-2 A3-1 r:4. | E2:8-5 E3-2 G#3-1 r:4. | A2:8-5 E3-2 A3-1 r:8 |',
      },
    },
    together: true, uses: ['five.minor', 'triad.mm', 'triad.broken'],
    source: {
      from: "Beethoven, Bagatelle in A minor, WoO 59 (1810), from the Breitkopf & Härtel edition of 1888, as typeset for the Mutopia Project by Stelios Samelis and placed in the public domain; set for this app",
      url: 'https://www.mutopiaproject.org/ftp/BeethovenLv/WoO59/fur_Elise_WoO59/fur_Elise_WoO59.ly', licence: 'Public domain',
    },
    about: 'The tune rocks between E and D sharp, fingers 5 and 4, then falls to A. Between its phrases the left hand plays a broken chord, A minor or E major, and the right hand answers it from below. Let each hand finish before the other starts.',
  },

  // From stage 4: real pieces, as their editions print them, with fingering added. What is played differently is said.
  // A famous opening may come early, arranged and said so (`arranged`); the piece as written comes later.

  // Stage 4: a minuet whose harmony is the key's own chords; the right hand moves as in a scale.
  {
    id: 'minuet-g', title: 'Minuet in G major', composer: 'Christian Petzold', stage: 4, key: 'G', mode: 'major', time: '3/4', bpm: 104,
    parts: {
      R: {
        thumb: 'G4',
        notes: 'D5:4 G4:8 A4 B4 C5 | D5:4 G4 G4 | E5-5 C5:8-1\\mordent D5 E5 F#5 | G5:4 G4-1 G4 | C5\\mordent D5:8 C5 B4 A4 | B4:4 C5:8 B4 A4 G4 | F#4:4-2 G4:8-1 A4 B4 G4 | {B4}A4:2. |'
          + ' D5:4 G4:8 A4 B4 C5 | D5:4 G4 G4 | E5-5 C5:8-1\\mordent D5 E5 F#5 | G5:4 G4-1 G4 | C5\\mordent D5:8 C5 B4 A4 | B4:4 C5:8 B4 A4 G4 | A4:4-3 B4:8 A4 G4 F#4 | G4:2. |'
          + ' B5:4-5 G5:8 A5 B5 G5 | A5:4 D5:8-1 E5 F#5 D5 | G5:4 E5:8 F#5 G5 D5 | C#5:4-3 B4:8 C#5 A4:4 | A4:8 B4 C#5 D5-1 E5 F#5 | G5:4 F#5 E5 | F#5 A4-1 C#5 | D5:2. |'
          + ' D5:4-5 G4:8-2 F#4 G4:4 | E5-5 G4:8-2 F#4 G4:4 | D5-5 C5 B4 | A4:8-3 G4 F#4 G4 A4:4 | D4:8-1 E4 F#4 G4-1 A4 B4 | C5:4 B4\\prall A4 | B4:8 D5 G4:4-2 F#4 | <B3-1 D4-2 G4-5>:2. |',
      },
      L: {
        thumb: 'D4',
        notes: '<G3 B3 D4>:2 A3:4 | B3:2. | C4 | B3 | A3 | G3 | D4:4 B3 G3 | D4 D3:8-5 C4-1 B3 A3 |'
          + ' B3:2-3 A3:4 | G3 B3 G3 | C4:2. | B3:4 C4:8 B3 A3 G3 | A3:2 F#3:4-5 | G3:2 B3:4 | C4 D4-1 D3-5 | G3:2-1 G2:4-5 |'
          + ' G3:2.-1 | F#3 | E3:4 G3 E3 | A3:2-1 A2:4-5 | A3:2.-4 | B3:4 D4 C#4 | D4 F#3-5 A3 | D4-1 D3-5 C4-1 |'
          + ' << r:4 D4:2-1 | r:4 E4:2-1 // B3:2-3 B3:4 | C4:2 C4:4 >> | B3:4-2 A3 G3 | D4:2-1 r:4 | << r:4 r F#3-3 // D3:2.-5 >> | E3:4 G3 F#3 | G3-1 B2-5 D3 | G3-1 D3 G2-5 |',
      },
    },
    together: true, uses: ['scale.updown', 'diatonic'],
    source: {
      from: 'Notebook for Anna Magdalena Bach (1725), BWV Anh. 114, from the Bach-Gesellschaft edition as typeset for the Mutopia Project by Allen Garvin and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/BachJS/BWVAnh114/anna-magdalena-04/anna-magdalena-04.ly', licence: 'Public domain',
    },
    about: 'Long thought to be by Bach, it was written by the Dresden organist Christian Petzold and copied into the notebook Bach gave his wife. Its chords are the key\'s own: G, C and D. The right hand moves like a scale, the thumb passing under and the fingers crossing over: play the fingers marked.',
    changes: ['Each half is played once, not repeated.'],
  },

  // Stage 4: a famous opening, arranged: one chord a bar, broken the same way each time.
  {
    id: 'prelude-c', title: 'Prelude in C major', composer: 'Johann Sebastian Bach', arranged: 'bars 1 to 19, each figure once, in notes twice as long', stage: 4, key: 'C', mode: 'major', time: '4/4', bpm: 80,
    parts: {
      R: {
        thumb: 'G4',
        notes: 'r:4 G4:8-1 C5-3 E5-5 G4-1 C5-3 E5-5 | r:4 A4:8-1 D5-3 F5-5 A4-1 D5-3 F5-5 | r:4 G4:8-1 D5-3 F5-5 G4-1 D5-3 F5-5 | r:4 G4:8-1 C5-3 E5-5 G4-1 C5-3 E5-5 |'
          + ' r:4 A4:8-1 E5-3 A5-5 A4-1 E5-3 A5-5 | r:4 F#4:8-1 A4-2 D5-5 F#4-1 A4-2 D5-5 | r:4 G4:8-1 D5-3 G5-5 G4-1 D5-3 G5-5 | r:4 E4:8-1 G4-2 C5-5 E4-1 G4-2 C5-5 |'
          + ' r:4 E4:8-1 G4-2 C5-5 E4-1 G4-2 C5-5 | r:4 D4:8-1 F#4-2 C5-5 D4-1 F#4-2 C5-5 | r:4 D4:8-1 G4-3 B4-5 D4-1 G4-3 B4-5 | r:4 E4:8-1 G4-2 C#5-5 E4-1 G4-2 C#5-5 |'
          + ' r:4 D4:8-1 A4-3 D5-5 D4-1 A4-3 D5-5 | r:4 D4:8-1 F4-2 B4-5 D4-1 F4-2 B4-5 | r:4 C4:8-1 G4-3 C5-5 C4-1 G4-3 C5-5 | r:4 A3:8-1 C4-2 F4-5 A3-1 C4-2 F4-5 |'
          + ' r:4 A3:8-1 C4-2 F4-5 A3-1 C4-2 F4-5 | r:4 G3:8-1 B3-2 F4-5 G3-1 B3-2 F4-5 | r:4 G3:8-1 C4-3 E4-5 G3-1 C4-3 E4-5 |',
      },
      L: {
        thumb: 'G4',
        notes: '<< r:8 E4:4.-3~ E4:2 // C4:1-5 >> | << r:8 D4:4.-4~ D4:2 // C4:1-5 >> | << r:8 D4:4.-3~ D4:2 // B3:1-5 >> | << r:8 E4:4.-3~ E4:2 // C4:1-5 >> |'
          + ' << r:8 E4:4.-3~ E4:2 // C4:1-5 >> | << r:8 D4:4.-4~ D4:2 // C4:1-5 >> | << r:8 D4:4.-3~ D4:2 // B3:1-5 >> | << r:8 C4:4.-4~ C4:2 // B3:1-5 >> |'
          + ' << r:8 C4:4.-3~ C4:2 // A3:1-5 >> | << r:8 A3:4.-1~ A3:2 // D3:1-5 >> | << r:8 B3:4.-3~ B3:2 // G3:1-5 >> | << r:8 Bb3:4.-3~ Bb3:2 // G3:1-5 >> |'
          + ' << r:8 A3:4.-3~ A3:2 // F3:1-5 >> | << r:8 Ab3:4.-3~ Ab3:2 // F3:1-5 >> | << r:8 G3:4.-3~ G3:2 // E3:1-5 >> | << r:8 F3:4.-4~ F3:2 // E3:1-5 >> |'
          + ' << r:8 F3:4.-3~ F3:2 // D3:1-5 >> | << r:8 D3:4.-1~ D3:2 // G2:1-5 >> | << r:8 E3:4.-3~ E3:2 // C3:1-5 >> |',
      },
    },
    together: true, uses: ['triad.broken', 'diatonic', 'diatonic.inv1'],
    source: {
      from: "Bach, The Well-Tempered Clavier, Book 1 (1722), Prelude 1, BWV 846, as typeset for the Mutopia Project by Tobias Erbsland and placed in the public domain; set for this app",
      url: 'https://www.mutopiaproject.org/ftp/BachJS/BWV846/wtk1-prelude1/wtk1-prelude1.ly', licence: 'Public domain',
    },
    about: 'Each bar is one chord, spread out: the left hand plays two notes and holds them, the right hand plays the top three twice. Find each chord with both hands before you play it. Bach plays each bar\'s figure twice; here it is played once.',
  },

  // Stage 4: F major, a turn written out in triplets; the second half visits D minor.
  {
    id: 'minuet-f', title: 'Minuet in F major', composer: 'Anonymous', stage: 4, key: 'F', mode: 'major', time: '3/4', bpm: 96,
    parts: {
      R: {
        thumb: 'C5',
        notes: 'C5:4 D5:16 E5 F5:8 E5:4 | F5:8t( E5 D5) C5:2 | D5:8t-3 Eb5 D5 C5 D5 C5 Bb4 C5 Bb4 | {Bb4}A4:2-3 G4:4 |'
          + ' A4:8 C5 F4 C5 G4 C5 | A4 C5 Bb4 C5 G4 C5 | A4 C5 F4 C5 G4 C5 | A4 C5 Bb4 C5 G4 C5 |'
          + ' A4-1 C5-2 D5 E5 F5 D5 | C5 B4 A4-3 G4 C5:16-4( D5 C5 B4) | C5:8-1 F5 E5:4 D5:16\\trill C5 D5:8 | C5:2. |'
          + ' G5:4 F5:8 E5 F5 D5 | E5-1 G5 Bb5:4 r | A5 G5:8 F5 E5 D5-2 | {D5}C#5:2. |'
          + ' C#5:8 D5 E5 C#5 D5 E5 | A4:4-1 A4 A4 | C#5:8 D5 E5 C#5 D5 E5 | G4:4-1 G4 G4 |'
          + ' C#5:8-3 D5 E5 C#5 D5 E5 | A4-2 D5 C5 Bb4 A4 G4 | F4:4-3 G4 E4 | D4:8 r r:2 |'
          + ' C5:8-1 F5 E5 F5 Eb5 F5 | A5-5 F5-4 D5 F5 C5 F5 | D5 G5 F#5 G5 F5 G5 | Bb5-5 G5-3 E5 G5 C5-3 Bb4 |'
          + ' A4 F5-3 G5 A5 G5 F5 | Bb4-1 G5-3 A5 Bb5 A5 G5 | C5-1 C6-5 Bb5 A5 G5 A5 | {G5}F5:2. |',
      },
      L: {
        thumb: 'C4',
        notes: 'F3:4 A3 G3 | A3 F3:8 G3 A3 F3 | Bb3:4 C4 C3-5 | F3 C3:8 D3 E3 C3 |'
          + ' F3:4 A2-1 G2 | F2 G2 E2 | F2 A2 G2 | F2 G2 E2 |'
          + ' F2 F3-3 D3 | G3 E3 A3 | F3 G3 G2-5 | C3:2.-5 |'
          + ' C3:4 G3 G2-5 | C3-3 E3:8 D3 E3 C3 | F3:4-5 Bb3 G3 | A3-1 E3 C#3-5 |'
          + ' A2-5 A3-1 E3 | C#3:8-3 D3 E3 C#3 D3 E3 | A2:4 A2 A2 | C#3:8 D3 E3 C#3 D3 E3 |'
          + ' G2:4-4 G2 G2 | F2 F3-3 G3 | A3:2 A2:4-5 | D3:8-5 D4-1 C4 Bb3 A3 G3 |'
          + ' A3:2 G3:4 | F3-5 Bb3 A3 | Bb3:2 A3:4 | G3 C4 E3-5 |'
          + ' F3 r r | G3 r r | A3-3 Bb3 C4 | F3:2. |',
      },
    },
    together: true, uses: ['scale.updown', 'diatonic'],
    source: {
      from: 'Notebook for Anna Magdalena Bach (1725), BWV Anh. 113, from the Bach-Gesellschaft edition as typeset for the Mutopia Project by Allen Garvin and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/BachJS/BWVAnh113/anna-magdalena-03/anna-magdalena-03.ly', licence: 'Public domain',
    },
    about: 'In bars 2 and 3 the right hand plays triplets: three notes in the time of two, even across the beat, with a small 3 over them. In bars 5 to 8 it keeps coming back to C between the notes of each chord. The second half goes to D minor (the C sharps) before coming home to F.',
    changes: [
      'In bar 24 the right hand lets go of its D after an eighth, for the left hand to play the same key; the edition holds it for the bar.',
      'Each half is played once, not repeated.',
    ],
  },

  // Stage 5: its partner in G minor, travelling to B flat major and back: chords that lead from key to key.
  {
    id: 'minuet-g-minor', title: 'Minuet in G minor', composer: 'Christian Petzold', stage: 5, key: 'G', mode: 'minor', time: '3/4', bpm: 100,
    parts: {
      R: {
        thumb: 'Eb5',
        notes: 'Bb5:4 A5 G5 | A5 D5-1 D5 | G5 G4:8-1 A4 Bb4 C5 | D5:2. | Eb5:4-4 F5:8 Eb5 D5 C5 | D5:4 Eb5:8 D5 C5 Bb4 | C5:4 D5:8 C5 Bb4 C5 | A4:2.-1\\prall |'
          + ' Bb5:4-5 A5\\prall G5 | A5 D5-1 D5 | G5 G4:8-1 A4 Bb4 C5 | D5:2. | F5:4-4\\mordent G5:8 F5 Eb5 D5 | Eb5:4 F5:8 Eb5 D5 C5 | D5:4 G5 C5\\prall | <D4-1 F4-2 Bb4-5>:2. |'
          + ' D5:4-3 Bb4:8 C5 D5 E5 | F5:4-1 G5 A5 | Bb5 G5:8 A5 Bb5 G5 | A5:4 G5:8 A5 F5:4 | F4:8-1 G4 A4 Bb4-1 C5 D5 | Eb5:4 D5\\mordent C5 | F5 Bb4-2 A4 | Bb4:2. |'
          + ' G4:4-1 D5:8 C5 D5:4 | G4 Eb5:8-5 D5 Eb5:4 | G4:8-1 D5 F#4-1 C5 G4 Bb4 | A4:2 r:4 | D4:8-1 E4 F#4 G4-1 A4 Bb4 | C5:4 Bb4 A4 | Bb4:8\\prall C5:16 D5 G4:4-2 F#4 | <Bb3-1 D4-2 G4-5>:2. |',
      },
      L: {
        thumb: 'G3',
        notes: 'G3:2. | F3 | Eb3 | D3:4 D4:8-1 C4 Bb3 A3 | <G3 Bb3>:2 A3:4 | Bb3:2 G3:4 | A3 F#3-5 G3 | D3-5 D4:8-1 C4 Bb3 A3 |'
          + ' G3:2.-1 | F3 | Eb3 | D3:4 D4:8-1 C4 B3 A3 | <B3 D4>:2 G3:4 | C4-1 A3 F3 | Bb3-1 Eb3 <F3 A3> | Bb3 Bb2:2-5 |'
          + ' Bb3:2.-1 | A3:4 G3 F3 | G3-1 E3 C3 | F3:2 r:4 | A3-1 G3 F3 | G3 F3 Eb3 | D3 Eb3 F3 | Bb2-5 D4-1 C4 |'
          + ' <B3 D4>:2. | C4 | Bb3:4 A3 G3 | D4 A3:8-1 G3 F#3 E3 | D3:2 r:4 | Eb3-2 D3 C3 | Bb2 C3 D3 | G3-1 G2:2-5 |',
      },
    },
    together: true, uses: ['five.minor', 'scale.updown', 'prog.1451'],
    source: {
      from: 'Notebook for Anna Magdalena Bach (1725), BWV Anh. 115, from the Bach-Gesellschaft edition as typeset for the Mutopia Project by Allen Garvin and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/BachJS/BWVAnh115/anna-magdalena-05/anna-magdalena-05.ly', licence: 'Public domain',
    },
    about: 'The partner of the Minuet in G, in G minor. The first half ends in B flat major, the key that shares its notes; the second comes home through C minor. Listen for the F sharp and E natural near the end: the minor scale rising.',
    changes: ['Each half is played once, not repeated.'],
  },

  // Stage 5: a second minuet in G, both hands leaping through the chord; the second half visits E minor.
  {
    id: 'minuet-g-116', title: 'Minuet in G major, BWV Anh. 116', composer: 'Anonymous', stage: 5, key: 'G', mode: 'major', time: '3/4', bpm: 104,
    parts: {
      R: {
        thumb: 'G4',
        notes: 'G4:8 B4-2 D5-3 G5-5 A4-1 F#5-4 | G5:4 G4-1 G4 | G4:8 B4-2 D5-3 G5-5 A4-1 F#5-4 | G5:4 G4-1 G4 |'
          + ' E5-3 E5 E5:8 G5 | D5:4 D5 D5:8 G5 | C5:4-3 D5:8 C5 B4 C5 | A4:2. |'
          + ' G4:8-1 B4-2 D5-3 G5-5 A4-1 F#5-4 | G5:4 G4-1 G4 | G4:8 B4-2 D5-3 G5-5 A4-1 F#5-4 | G5:4 G4-1 G4 |'
          + ' E5-5 D5:8 C5 B4 A4 | D5:4-5 C5:8 B4 A4 G4 | A4:8t( B4 C5) D4:4-1 F#4 | G4:2. |'
          + ' G4:8-3 A4 B4 A4 G4 F#4 | G4:4 E4 E4 | G5:8-5 F#5 E5 G5 F#5 E5 | F#5:4 B4-1 B4 |'
          + ' G5:8-5 F#5 E5 G5 F#5 E5 | F#5:4 B4-1 E5 | F#5:8t-3( G5 A5) B4:4-1 D#5 | E5 D#5:8 E5 F#5:4 |'
          + ' G5-5 G5:8 F#5 E5 D5 | E5:4-5 E5:8 D5 C5 B4 | C5:4-4 C5:8 B4 A4 G4 | F#4:4-3 E4:8 F#4 D4:4 |'
          + ' A4 D4 D4 | B4-5 D4-1 D4 | C5-4 D5:8 C5 B4 C5 | A4:2. |'
          + ' G4:8-1 B4-2 D5-3 G5-5 A4-1 F#5-4 | G5:4 G4-1 G4 | G4:8 B4-2 D5-3 G5-5 A4-1 F#5-4 | G5:4 G4-1 G4 |'
          + ' E5-5 D5:8 C5 B4 A4 | D5:4-5 C5:8 B4 A4 G4 | A4 B4 D4:4-1 F#4 | G4:2. |',
      },
      L: {
        thumb: 'G3',
        notes: 'G3:2 D3:4 | G2:8-5 B2 D3-2 G3-1 D3-2 B2-3 | G2:2 D3:4 | G2:8 B2 D3-2 G3-1 D3-2 B2-3 |'
          + ' C3:4-5 G3 C3 | B2-5 G3-1 B2-5 | A2-5 F#3-2 G3 | D3:8 E3 F#3 D3 E3 F#3 |'
          + ' G3:2 D3:4 | G2:8-5 B2 D3-2 G3-1 D3-2 B2-3 | G2:2 D3:4 | G2:8 B2 D3-2 G3-1 D3-2 B2-3 |'
          + ' C3:4-5 E3 G3 | B2-5 D3 G3-1 | C3 C3 D3 | G3 D3 G2-5 |'
          + ' E3-1 D#3 B2 | E3 B2 E2-5 | E3-5 G3 B3 | B2:8-5 D#3 F#3-2 B3-1 F#3-2 D#3-3 |'
          + ' E3:4-5 G3 B3 | B2-5 A3-1 G3 | A3-2 B3 B2-5 | E3:2. |'
          + ' B2:4 D3 G3-1 | C3 D3 E3 | A2-5 B2 C3 | D3-1 A2-2 D2-5 |'
          + ' F#3:8-2 D3 F#3 D3 F#3 D3 | G3 D3 G3 D3 G3 D3 | F#3:4 D3 G3 | D3:8 E3 F#3 D3 E3 F#3 |'
          + ' G3:2 D3:4 | G2:8-5 B2 D3-2 G3-1 D3-2 B2-3 | G2:2 D3:4 | G2:8 B2 D3-2 G3-1 D3-2 B2-3 |'
          + ' C3:4-5 E3 G3 | B2-5 D3 G3-1 | C3:2 D3:4 | G3 D3 G2-5 |',
      },
    },
    together: true, uses: ['triad.I', 'prog.1451'],
    source: {
      from: 'Notebook for Anna Magdalena Bach (1725), BWV Anh. 116, from the Bach-Gesellschaft edition as typeset for the Mutopia Project by Allen Garvin and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/BachJS/BWVAnh116/anna-magdalena-07/anna-magdalena-07.ly', licence: 'Public domain',
    },
    about: 'A second minuet in G from the same notebook. The right hand leaps up the G major chord and comes back down; the left hand answers with the same chord broken in eighths. Bars 15 and 23 close their phrases with a triplet. The second half goes to E minor (the D sharps), then comes home.',
    changes: ['Each half is played once, not repeated.'],
  },

  // Stage 5: a famous opening, arranged: a slow tune over two chords that rock back and forth.
  {
    id: 'gymnopedie', title: 'Gymnopédie No. 1', composer: 'Erik Satie', arranged: 'the opening, the chords an octave lower, with pedal marks added to hold the bass', stage: 5, key: 'D', mode: 'major', time: '3/4', bpm: 66,
    parts: {
      R: {
        thumb: 'D5',
        notes: 'r:2. | r:2. | r:2. | r:2. | r:4 F#5(\\p A5 | G5 F#5 C#5-2 | B4 C#5 D5 | A4:2.-1 | F#4-1)~ | F#4~ | F#4~ | F#4 |',
      },
      L: {
        thumb: 'D3',
        // The pedal is changed on each low note, so the bass rings on under the chord.
        notes: 'G2:4-5\\sustainOn <B2-3 D3-2 F#3-1>:2 | D2:4-5\\sustainOff\\sustainOn <A2-5 C#3-3 F#3-1>:2 |'
          + ' G2:4-5\\sustainOff\\sustainOn <B2-3 D3-2 F#3-1>:2 | D2:4-5\\sustainOff\\sustainOn <A2-5 C#3-3 F#3-1>:2 |'.repeat(5),
      },
    },
    together: true, uses: ['diatonic', 'prog.1564', 'touch.pedal'],
    source: {
      from: "Satie, Gymnopédie No. 1 (1888), from the Dover edition, as typeset for the Mutopia Project by Evin Robertson and placed in the public domain; set for this app",
      url: 'https://www.mutopiaproject.org/ftp/SatieE/gymnopedie_1/gymnopedie_1.ly', licence: 'Public domain',
    },
    about: 'Slow and sad ("lent et douloureux"). For four bars the left hand rocks alone: a low note, then a chord. Then the tune comes in, high and soft, and falls to a long F sharp. Count the long notes right through. Change the pedal on each low note: up as the note sounds, and straight down again.',
  },

  // Stage 6: two hands, two jobs: the left hand's octaves are a drone under the tune.
  {
    id: 'musette-d', title: 'Musette in D major', composer: 'Anonymous', stage: 6, key: 'D', mode: 'major', time: '2/4', bpm: 100,
    parts: {
      R: {
        thumb: 'D5',
        notes: 'A5:4 G5:16 F#5 E5 D5 | A5:4 G5:16 F#5 E5 D5 | F#4-1 G4 A4:8 G4 F#4 | E4-2 A4 F#4 D4 | A5:4-5 G5:16 F#5 E5 D5 | A5:4 G5:16 F#5 E5 D5 | F#4-1 G4 A4:8 G4 F#4 | E4-2 A4 D4:4 |'
          + ' C#5:16-1 D5 E5:8 C#5:16 D5 E5:8 | A5-5 E5-1 E5:4 | A5:8 E5 A5 E5 | D5:16-5 C#5 B4 A4 B4:8 E4-1 |'
          + ' E5-2 D#5 E4-1 D5-2~ | D5 C#5 A5-5 G#5 | E5-2 D#5 E4-1 D5-2~ | D5 C#5 A5-5 G#5 |'
          + ' E5:16-3 D#5 C#5 D#5 E5 D#5 C#5 D#5 | E5:8 G#4-1 A4 D5 | C#5:16-2 D5 E5:8 A4-1 D4-1 | C#4:16-2 D4 E4:8 A3:4-1 |'
          + ' A5:4-5 G5:16 F#5 E5 D5 | A5:4 G5:16 F#5 E5 D5 | F#4-1 G4 A4:8 G4 F#4 | E4-2 A4 F#4 D4 | A5:4-5 G5:16 F#5 E5 D5 | A5:4 G5:16 F#5 E5 D5 | F#4-1 G4 A4:8 G4 F#4 | E4-2 A4 D4:4 |',
      },
      L: {
        thumb: 'D3',
        notes: 'D2:8-5 D3-1 D2-5 D3-1 | D2-5 D3-1 D2-5 D3-1 | F#3:16-3 G3 A3:8 G3 F#3 | E3 A3 F#3 D3 | D2-5 D3-1 D2-5 D3-1 | D2-5 D3-1 D2-5 D3-1 | F#3:16-3 G3 A3:8 G3 F#3 | E3 A3 D3:4 |'
          + ' A2:8-5 A3-1 A2-5 A3-1 | A2-5 A3-1 A2-5 A3-1 | A2-5 A3-1 A2-5 A3-1 | A2-5 A3-1 E2-5 E3-1 |'
          + ' E2-5 E3-1 E2-5 E3-1 | E2-5 E3-1 E2-5 E3-1 | E2-5 E3-1 E2-5 E3-1 | E2-5 E3-1 E2-5 E3-1 |'
          + ' E2-5 E3-1 E2-5 E3-1 | E2-5 D3-1 C#3 D3 | E3:4-1 A2:8 D3 | C#3:16 D3 E3:8 A2:4 |'
          + ' D2:8-5 D3-1 D2-5 D3-1 | D2-5 D3-1 D2-5 D3-1 | F#3:16-3 G3 A3:8 G3 F#3 | E3 A3 F#3 D3 | D2-5 D3-1 D2-5 D3-1 | D2-5 D3-1 D2-5 D3-1 | F#3:16-3 G3 A3:8 G3 F#3 | E3 A3 D3:4 |',
      },
    },
    together: true, uses: ['lh.octave.6415', 'scale.updown'],
    source: {
      from: 'Notebook for Anna Magdalena Bach (1725), BWV Anh. 126, from the Bach-Gesellschaft edition as typeset for the Mutopia Project by Allen Garvin and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/BachJS/BWVAnh126/anna-magdalena-22/anna-magdalena-22.ly', licence: 'Public domain',
    },
    about: 'A musette copies a bagpipe: the left hand\'s octaves are its drone. Keep them light and even, and let the right hand sing over them. The middle part moves to A major; the opening comes back to end at home in D.',
    changes: ['The return to the start is written out: bars 21 to 28 are the first eight bars again, ending at the pause.', 'Each part is played once, not repeated.'],
  },

  // Stage 6: a bass line under a tune, travelling from G minor to its relative major, B flat, and home through D major.
  {
    id: 'polonaise-g-minor', title: 'Polonaise in G minor', composer: 'Anonymous', stage: 6, key: 'G', mode: 'minor', time: '3/4', bpm: 84,
    parts: {
      R: {
        thumb: 'G4',
        notes: 'G4:8. A4:16 Bb4:4 C5 | A4:8 A4:16 Bb4 C5:2 | Bb4:8-1 Bb4:16 C5 D5:8 G5-5 C5 G5 | Bb4-3 A4:16 Bb4 G4:2 |'
          + ' Bb4:8.-1 C5:16 D5:4 F5 | D5:8-4 C5:16 Bb4 A4 Bb4 C5 A4-2 F4:4-1 | F5:8-4 D5 Bb4-1 F5-4 G5:16 F5 Eb5 D5 | Eb5:8-4 C5 A4-1 Eb5-4 F5:16 Eb5 D5 C5 |'
          + ' D5:8 C5:16 D5 Eb5:8 D5 C5 Bb4 | A4:16-1 Bb4 C5 A4 Bb4:4 Bb3-1 | D5-4-. Eb5-. G4-4-. | F#4:8 F#4:16 G4 A4:8 D4 F#4 A4 |'
          + ' D5:4-4-. Eb5-. G4-4-. | F#4:8 F#4:16 G4 A4:8 D4 F#4 A4 | D5-2 D5:16 Eb5 D5:8 D5:16 Eb5 D5:8 G5 | Bb4-3 A4:16 Bb4 G4:4 G3-1 |',
      },
      L: {
        thumb: 'G3',
        notes: 'G3:4 G3 G3 | G3 F#3:8 E3 F#3 D3 | G3:4 G2-5 C3 | D3 G3:8-1 G2-5 Bb2 D3 |'
          + ' G3:8.-3 A3:16 Bb3:4 A3 | Bb3 F3 F3:8 Eb3 | D3:4-5 F3 Eb3 | C3-5 F3 D3 |'
          + ' Bb2-5 G3-1 Eb3 | F3:8 Eb3 D3 Eb3 D3 C3 | Bb2:4-5 C3 Eb3 | D3 D3 C3 |'
          + ' Bb2 C3 Eb3 | D3:2 C3:4 | Bb2-3 G2 Bb2 | D3 G2:2 |',
      },
    },
    together: true, uses: ['five.minor', 'lh.root.1451'],
    source: {
      from: 'Notebook for Anna Magdalena Bach (1725), BWV Anh. 119, from the Bach-Gesellschaft edition (vol. 43, 1894) as typeset for the Mutopia Project by Steven McDougall and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/BachJS/BWVAnh119/BWV-119/BWV-119.ly', licence: 'Public domain',
    },
    about: 'A polonaise is a stately Polish dance in three, its dotted rhythms on the first beat. The left hand walks a bass line under the tune. The second half moves to B flat major, the key that shares G minor\'s notes, then the F sharps lead home through D major.',
    changes: ['Each half is played once, not repeated.', 'The wedges in bars 11 and 13 (a sharper staccato) are played as staccato.'],
  },

  // Stage 8: minor keys. The left hand answers the right, then walks down by half steps.
  {
    id: 'minuet-a-minor', title: 'Minuet in A minor', composer: 'Anonymous', stage: 8, key: 'A', mode: 'minor', time: '3/4', pickup: '4', bpm: 100,
    parts: {
      R: {
        thumb: 'E4',
        notes: 'E4:4 | A4:8.-2 B4:16 C5:4 B4 | C5 A4 E5-5~ | E5 E5:8-4 D5 C5 B4 | C5:4 A4-1 F5-5~ | F5 E5 D#5 | E5 B4 E5~ | E5 D5 C#5 |'
          + ' D5 A4-1 D5~ | D5 C5 B4 | C5 G4-1 C5 | B4:8-2 C5 D5 B4 F5-5 A4-3 | G#4:2 G4:4-1 |'
          + ' C5:8.-2 D5:16 E5:4 D5 | E5 C5 G5-5~ | G5 G5:8-4 F5 E5 D5 | E5:4 C5-1 A5-5~ | A5 G5 F#5 | G5 D5 E5 | F5 D5:2 | C5-1 E5:4-1 |'
          + ' F5 F#5:4.-3\\trill E5:16 F#5 | G5:4 D5 F#5-2 | G5 G#5:4.-4\\trill F#5:16 G#5 | A5:4 E5 A5 | F5 E5 D5 | E5 E4-1 A4-2 | D5 B4:2\\trill | A4 |',
      },
      L: {
        thumb: 'B3',
        notes: 'r:4 | r r E3-5 | A3:8.-4 B3:16 C4:4 B3 | C4 A3 E4-1~ | E4 E4:8 D4 C4 B3 | A3:4 A3 A3 | G#3-3 G#3 G#3 | G3 G3 G3 |'
          + ' F#3 F#3 F#3 | F3 F3 F3 | E3 E3 E3 | D3-5 D3 D3 | E3-1 E2-5 r |'
          + ' r r G3-5 | C4:8.-4 D4:16 E4:4 D4 | E4 C4 G4-1~ | G4 G4:8 F4 E4 D4 | C4:4 C4 C4 | B3-2 G3 C4 | A3 F3 G3 | C3-1 C2-5 r |'
          + ' r r A2-4 | Bb2 B2:8-2\\trill A2:16 B2 C3:4 | B2 E2-5 B2 | C3-3 C#3:8-2\\trill B2:16 C#3 A2:4 | D3-3 E3 F3 | C3:2 F3:4 | D3-2 E3-1 E2-5 | A2:2 |',
      },
    },
    together: true, uses: ['minor.updown', 'mprog.1451'],
    source: {
      from: 'Notebook for Anna Magdalena Bach (1725), BWV Anh. 120, from the Bach-Gesellschaft edition (vol. 43, 1894) as typeset for the Mutopia Project by Steven McDougall and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/BachJS/BWVAnh120/BWV-120/BWV-120.ly', licence: 'Public domain',
    },
    about: 'The left hand answers the right a bar later with the same tune, then walks down by half steps from A to D while the right hand climbs over it. The G sharp is the harmonic minor\'s raised seventh: it pulls up to A.',
    changes: ['The left hand\'s trill endings in bars 22 and 24, written in 32nd notes, are played as sixteenths.', 'Each half is played once, not repeated.'],
  },

  // Stage 8: B flat major, a key from the widened set; the left hand walks in eighths under the tune.
  {
    id: 'minuet-b-flat', title: 'Minuet in B flat major', composer: 'Anonymous', stage: 8, key: 'Bb', mode: 'major', time: '3/4', bpm: 100,
    parts: {
      R: {
        thumb: 'F4',
        notes: 'Bb4:4-4 Bb4 F4:8. G4:16 | {F4}Eb4:2-3 D4:4 | C4 C5:4.-1( D5:16 Eb5) | {Bb4}A4:2-1 Bb4:4 |'
          + ' C5 F4-1 Eb5-5 | D5:8 C5 Bb4 A4 Bb4:4 | Eb5:16-3( F5 G5:8) F5 Eb5 D5 Eb5 | C5:2. |'
          + ' A4:4-3 A4:8. Bb4:16 Bb4:8\\trill( A4:16 Bb4) | C5:4 Bb4:8 A4 G4 F4 | Bb4:4 A4:8 G4 A4 F4 | G4 F4 E4-3 D4 E4 C4 |'
          + ' C4 D4 E4 F4-1 G4 A4 | Bb4:4-1 E5-3 E5:16( F5 G5:8) | C5:4 Bb4:8-3 A4 G4 A4 | F4:2.-1 |'
          + ' F4:4-1 Bb4-3 Bb4:16( C5 D5:8) | F4:4-1 C5-3 C5:16( D5 Eb5:8) | D5-3 F5 Eb5 D5 C5 Bb4 | A4:4-3 G4:8 A4 F4:4 |'
          + ' Bb4 Bb4 A4 | G4 F4:8 Eb4-3 D4:4 | Eb5-4 D5 C5 | Bb4:2. |',
      },
      L: {
        thumb: 'D3',
        notes: 'Bb2:8 C3 D3 C3 D3 Bb2 | C3 Bb2 C3 F2-5 Bb2:4 | Eb2:8-5 G3-1 F3 Eb3 D3 C3 | F3-1 C3 Eb3 D3 C3 Bb2 |'
          + ' A2-3 C3 Bb2 A2 G2 F2 | Bb2:4-3 C3 D3 | G2 A2 Bb2 | F2-5 A2 C3 |'
          + ' F3:8-1 Eb3 D3 C3 D3 Bb2 | F3 F2-5 G2 A2 Bb2 C3 | D3:4-3 E3 F3 | C3-5 C4-1 Bb3 |'
          + ' A3 G3 F3 | E3:8-1 D3 C3 Bb2-1 A2 G2 | A2:4 Bb2 C3-3 | F2:8-5 C3-2 F3-1 D3 Eb3 C3 |'
          + ' D3 F3 Eb3 D3 C3 Bb2 | A2-3 C3 Bb2 A2 G2 F2 | Bb2:4-1 G2 Eb2 | F2:8-5 F3-1 Eb3 D3 Eb3 C3 |'
          + ' D3 C3 D3 Bb2 C3 D3 | Eb3 F3 G3-3 A3 Bb3 A3 | G3:4 Eb3 F3 | Bb2:2.-5 |',
      },
    },
    together: true, uses: ['scale2.updown', 'prog.1451'],
    source: {
      from: 'Notebook for Anna Magdalena Bach (1725), BWV Anh. 118, from the Bach-Gesellschaft edition (vol. 43, 1894) as typeset for the Mutopia Project by Steven McDougall and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/BachJS/BWVAnh118/BWV-118/BWV-118.ly', licence: 'Public domain',
    },
    about: 'Two flats: B flat and E flat. The left hand keeps moving in eighths, often walking the scale, while the right hand sings over it. The first half ends in F major, the key a fifth up; the second climbs a C major scale (the E natural leading to F) and comes home.',
    changes: [
      'The two 32nd notes after the trill at the start of the second half are played as sixteenths.',
      'Each half is played once, not repeated; of the two endings of the first half, the second is played.',
    ],
  },

  // Stage 8: C minor, three flats; the second half climbs by half steps over a bass walking down.
  {
    id: 'minuet-c-minor', title: 'Minuet in C minor', composer: 'Anonymous', stage: 8, key: 'C', mode: 'minor', time: '3/4', bpm: 100,
    parts: {
      R: {
        thumb: 'C5',
        notes: 'C5:4 C5 D5 | Eb5-1 Eb5 F5 | G5 G5 Ab5 | F#5:2\\trill G5:4~ |'
          + ' G5:8 Ab5 F5 E5 F5:4~ | F5:8 G5 Eb5-2 D5 Eb5:4 | C5:8-2 B4 C5:4 D5 | G4:2.-1 |'
          + ' G4:4 G4 Ab4 | Bb4:8 Ab4 G4 Ab4 Bb4:4 | C4-1 E4-2 G4:8t-3 Ab4 Bb4 | Ab4:8 G4 F4:2 |'
          + ' F4:4 F4 G4 | Ab4:8 G4 F4 G4 Ab4:4 | Bb3-1 D4-2 F4:8t-3 G4 Ab4 | G4:8 F4 Eb4:2 |'
          + ' G4:4-1 Ab4 A4-3 | Bb4 B4-1 C5 | B4 C5 D5-1 | Eb5 E5-3 F5 |'
          + ' D5-1 Eb5 E5-3 | F5-1 F#5-2 G5 | G4-1 F5:8-5 Eb5 D5 Eb5 | C5:2. |',
      },
      L: {
        thumb: 'Eb3',
        notes: 'C3:2 r:4 | C3 C3 D3 | Eb3 Eb3 C3 | D3-1 C3 B2 |'
          + ' Bb2:2-1 A2:4 | Ab2:2-3 G2:4 | Ab2:2 F2:4 | G2-5 G3:8-1 F3 Eb3 D3 |'
          + ' << r:4 E3 F3 // C3:2. >> | G3:4 E3 C3 | E3 C3 E3 | F3:4. G3:8 F3 Eb3 |'
          + ' << D3:2 Eb3:4 // r:4 Bb2:2-5 >> | F3:4 D3 C3 | D3-3 Bb2 D3 | Eb3:4. F3:8 Eb3 D3 |'
          + ' C3:4 F3 Eb3 | D3 G3-1 Eb3-2 | D3-1 C3 B2 | C3-1 Bb2 A2 |'
          + ' B2 C3 Bb2 | A2 Ab2-4 G2 | Eb3-3 F3 G3 | C3:2. |',
      },
    },
    together: true, uses: ['minor.updown', 'mlh.root.1451'],
    source: {
      from: 'Notebook for Anna Magdalena Bach (1725), BWV Anh. 121, from the Bach-Gesellschaft edition (vol. 43, 1894) as typeset for the Mutopia Project by Steven McDougall and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/BachJS/BWVAnh121/BWV-121/BWV-121.ly', licence: 'Public domain',
    },
    about: 'Three flats: B flat, E flat and A flat, with B natural, the raised seventh, leading home to C. Under the opening the left hand walks down by half steps, from D to G. In the second half the right hand climbs by half steps from G to the G above, while the left hand walks down beneath it.',
    changes: ['Each half is played once, not repeated.'],
  },

  // Stage 8: E flat major, a march in cut time: triplets, thirds played as chords, and a marching bass.
  {
    id: 'march-e-flat', title: 'March in E flat major', composer: 'Anonymous', stage: 8, key: 'Eb', mode: 'major', time: '2/2', pickup: '4', bpm: 96,
    parts: {
      R: {
        thumb: 'Eb4',
        notes: 'Eb4:8 G4 | Bb4:4-1 C5:8 D5 Eb5 Bb4 G5:4-5 | G5:8 F5 Eb5 D5 Eb5:4 <Ab4-3 C5> | <Ab4 C5> <G4 Bb4>:2 <F4 Ab4>:4 |'
          + ' G4:8t-3 F4 Eb4 Eb4:2 G5:4-5 | F5:8t Eb5 D5 D5:8 D5 D5 F5 Eb5 D5 | Eb5:8t D5 C5 C5:8 C5 C5 Eb5 D5 C5 |'
          + ' D5:8t-1 Eb5 F5 <D5 F5>:8 <D5 F5> <D5 F5> <D5 F5> Bb5-5 D5-2 | C5:8t D5 Eb5 <C5 Eb5>:8 <C5 Eb5> <C5 Eb5> <C5 Eb5> C6-5 Eb5-2 |'
          + ' D5:8t Bb5-5 A5 G5 F5 Eb5 D5-3 C5 Bb4 C5:4\\trill | Bb4:2. Bb4:8 D5 | F5:4 Eb5:8 D5 C5 Bb4 Ab5:4-5 |'
          + ' Ab5\\trill G5:2 G4:4-1 | Eb5:8t-3 D5 C5 F5-3 Eb5 D5 G5-3 F5 Eb5 Ab5:8 C5-1 | C5:4-3\\trill B4:2 G4:8-1 G4 | B4 G4 D5 G4 G4-2 F4 F4 F4 |'
          + ' B4-3 G4 D5 F4-2 F4 Eb4 C5-1 Eb5 | G5 C5 F5:8t Eb5 D5 D5:2\\trill | C5:2. Eb5:8 D5 | Eb5 Bb4-1 G5:2-5 Db5:4 |'
          + ' Db5\\trill C5:2 D5:4 | Eb5:8t-1 F5 G5 Ab5 G5 F5 G5 F5 Eb5 Bb5:8 Eb5 | D5:8t-3 C5 Bb4 Bb4:2 Ab4:4-2 |'
          + ' G4:8t Ab4 Bb4 <G4 Bb4>:8 <G4 Bb4> <G4 Bb4> <G4 Bb4> Eb5-5 G4-2 | F4:8t G4 Ab4 <F4 Ab4>:8 <F4 Ab4> <F4 Ab4> <F4 Ab4> F5-5 Ab4-2 |'
          + ' G4:8t Ab4 Bb4 <G4 Bb4>:8 <G4 Bb4> G5-5 Bb4-4 Ab4 G4 | F4:8t G4 Ab4 <F4 Ab4>:8 <F4 Ab4> F5-5 Ab4-3 G4 F4 |'
          + ' G4:8t-2 Eb5-5 D5 C5 Bb4 Ab4 G4-3 F4 Eb4 F4:4\\trill | Eb4:2. |',
      },
      L: {
        thumb: 'Ab3',
        notes: 'Eb3:4 | G3 Ab3:8 F3 G3:4 Eb3 | Bb2-5 Bb3-1 Eb3 Ab3 | Bb3:2 Bb2-5 |'
          + ' Eb3:4-4 G3:8 F3 G3:4 Eb3 | D3 Bb3-1 Bb2-5 Bb3-1 | F2-5 <F3-5 A3> <F3 A3> <F3 A3> | <F3 Bb3> <F3 Bb3> <F3 Bb3> <F3 Bb3> |'
          + ' <F3 A3> <F3 A3> <F3 A3> <F3 A3> | Bb3-1 Eb3 F3 F2-5 | Bb2-1 F2-3 Bb1-5 Bb2-1 | Bb2-3 C3 D3 Bb2 |'
          + ' Eb2-5 Eb3:8-2 D3 Eb3 F3 Eb3 D3 | C3:4 D3 Eb3 F3 | G2-5 G3:8-1 F#3 G3:4 G2-5 | G2 G2 G2 G2 |'
          + ' G2 G2 C3 C3 | Eb3-4 Ab3 G3 G2-5 | C3-5 C4-1 Bb3:8 Ab3 G3 F3 | G3:4-2 Eb3:8 F3 G3:4 Eb3 |'
          + ' Ab2-5 Ab3:8-1 G3 Ab3:4 F3 | G3 D3 Eb3 G3 | Bb3-1 Bb2:8-5 C3 D3:4 Bb2 | Eb3-1 Eb3 Eb3 Eb2-5 |'
          + ' Bb2-5 <Bb2 D3> <Bb2 D3> <Bb2 D3> | <Bb2 Eb3> <Bb2 Eb3> <Bb2 Eb3> <Bb2 Eb3> | <Bb2 D3> <Bb2 D3> <Bb2 D3> <Bb2 D3> | Eb3-5 Ab3 Bb3 Bb2-5 |'
          + ' Eb3-1 Bb2-2 Eb2-5 |',
      },
    },
    // The low B flat of bar 10 is below a 49-key keyboard's lowest key once the right hand's high C fits: an octave up.
    smaller: { L: { 10: 'Bb3-1 F3-3 Bb2-5 Bb3-1' } },
    together: true, uses: ['scale2.updown', 'lh.root.1451'],
    source: {
      from: 'Notebook for Anna Magdalena Bach (1725), BWV Anh. 127, from the Bach-Gesellschaft edition (vol. 43, 1894) as typeset for the Mutopia Project by Steven McDougall and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/BachJS/BWVAnh127/BWV-127/BWV-127.ly', licence: 'Public domain',
    },
    about: 'A march in cut time: count two half-note beats a bar. Many bars start with a triplet, three eighths in the time of two. The right hand plays thirds as chords and repeats them over a marching bass. The second half goes to C minor, then comes home to E flat.',
    changes: ['Each half is played once, not repeated.'],
  },

  // Stage 8: a sonatina: scales and broken chords in both hands, the theme coming back an octave lower.
  {
    id: 'clementi-36-1', title: 'Sonatina in C major, first movement', composer: 'Muzio Clementi', stage: 8, key: 'C', mode: 'major', time: '2/2', bpm: 120,
    parts: {
      R: {
        thumb: 'A4',
        notes: 'C5:4 E5:8 C5 G4:4-1 G4 | C5-3 E5:8 C5 G4:4-1 G5-5 | F5:8-5 E5 D5 C5 B4 C5 B4 C5 | D5 C5 B4 A4-3 G4:4 r | C5-3 E5:8 C5 G4:4-1 G4 | E5-3 G5:8 E5 C5:4 E5:8 C5 | D5-5 B4 C5 A4 B4 G4 A4 F#4-1 | G4 A4 B4 C5-1 D5 E5 F#5 G5 |'
          + ' A4:4-1 A5-5 A5 A5 | B4:8-1 C5 D5 E5-1 F#5 G5 A5 B5 | C5:4-1 C6-5 C6 C6 | D5:8-1 G5-2 B5-4 D6-5 C6 B5 A5 G5 | F#5-2 E5 G5 F#5 A5 G5 F#5 E5 | E5-4 D5 C5 B4 D5 C5 B4 A4-3 | G4:2 r | B4:4-2 D5:8 B4 G4:4-1 G4 |'
          + ' C5-3 Eb5:8 C5 G4:4-1 G5-5 | F5 D5 Eb5 C5 | B4:8-2 C5 D5 B4 G4:4-1 G4 | G5:8-5 G4-1 G5-5 G4-1 G5-5 G4-1 G5-5 G4-1 | G5-5 G4-1 G5-5 G4-1 G5-5 G4-1 G5-5 G4-1 | D5-2 Eb5 F5 D5 F5 Eb5 D5 C5 | <B4-1 G5-5>:4 r r:2 | C4:4-3 E4:8 C4 G3:4-1 G3 |'
          + ' C4-3 E4:8 C4 G3:4-1 G4-5 | F4:8-5 E4 D4 C4 B3 C4 B3 C4 | D4 C4 B3 A3-3 G3:4 r | C4-3 G3:8-1 C4-3 E4:4-5 E4 | E4-3 C4:8-1 E4-2 G4:4-3 C5-5 | <E4-3 G4-5> <D4-2 F4-4> <C4-1 E4-3> <B3-1 D4-3> | C4:8-1 D4 E4 F4-1 G4 A4 B4 C5 | D4:4-1 D5-5 D5 D5 |'
          + ' E4:8-1 F4 G4 A4-1 B4 C5 D5 E5 | F4:4-1 F5-5 F5 F5 | G4:8-1 C5-2 E5-3 G5 F5 E5 D5 C5 | A5-5 G5 F5 E5 D5 C5-3 B4 A4 | G4-4 A4 F4 G4 E4 F4 D4 E4 | C4:4-1 r r:2 |',
      },
      L: {
        thumb: 'G3',
        notes: 'C3:4 r r:2 | C3:4 r r:2 | C3:4 r C3 r | G2-5 r G3:8-1 F3 E3 D3 | C3:4 r r:2 | C4:4-1 r r F#3 | G3-1 C3 D3 D2-5 | G2 r r:2 |'
          + ' F#3:8-5 D4-1 A3-3 D4-1 F#3-5 D4-1 A3-3 D4-1 | G3:4 r r:2 | A3:8 D4 C4 D4 A3 D4 C4 D4 | B3:4 r r:2 | C4:4-1 r C3-5 r | D3-1 r D2-5 r | G2:8-5 B2-3 D3-2 G3-1 G2:4-5 r | F4:1-1 |'
          + ' Eb4 | B3:2-3 C4 | G3 r | F4:4-1 G3-5 D4-2 G3-5 | Eb4-1 G3-5 C4-2 G3-5 | B3 r C4 r | G3-1 G2-5 G3:8-1 F3 E3 D3 | C3:4 r r:2 |'
          + ' C3:4 r r:2 | C3:4 r C3 r | G2-1 r G2:8 F2 E2 D2 | C2:4-5 r r:2 | C3:4-5 r r:2 | G3:4 r G2-5 r | C3 r r:2 | B2:8-5 G3-1 D3-3 G3-1 B2-5 G3-1 D3-3 G3-1 |'
          + ' C3:4 r r:2 | D3:8-5 G3-1 F3 G3 D3-5 G3-1 F3 G3 | E3:4 r r:2 | F3:4 r F3 r | G3 r G2-5 r | C2:8-5 E2-3 G2-2 C3-1 C2:4-5 r |',
      },
    },
    // The low C of bars 28 and 38 is a key below a 49-key keyboard's, with the right hand's high D: an octave up there.
    smaller: { R: { 12: 'D4:8-1 G4-2 B4-4 D5-5 C5 B4 A4 G4' }, L: { 28: 'C3:4-1 r r:2', 38: 'C3:8-5 E3-3 G3-2 C4-1 C3:4-5 r' } },
    together: true, uses: ['scale.updown', 'lh.broken.1451', 'diatonic'],
    source: {
      from: 'Sonatinas op. 36 (1797), no. 1, first movement (Spiritoso), from the Sonatina Album (G. Schirmer, 1893) as typeset for the Mutopia Project by Brian D. Rude and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/ClementiM/O36/sonatina-1/sonatina-1.ly', licence: 'Public domain',
    },
    about: 'Marked Spiritoso: with spirit. It is in cut time, two half-note beats a bar, so count in two. The first idea is a C major chord broken up; the second runs up the G major scale. In the middle the music turns to C minor, then the opening comes back an octave lower.',
    changes: ['Each half is played once, not repeated.'],
  },
  // Stage 8: the whole Prelude as Bach wrote it: each bar's figure twice, in sixteenths, with the coda.
  {
    id: 'prelude-c-bwv846', title: 'Prelude in C major, BWV 846', composer: 'Johann Sebastian Bach', stage: 8, key: 'C', mode: 'major', time: '4/4', bpm: 60,
    parts: {
      R: {
        thumb: 'G4',
        notes: 'r:8 G4:16-1 C5-3 E5-5 G4-1 C5-3 E5-5 r:8 G4:16-1 C5-3 E5-5 G4-1 C5-3 E5-5 | r:8 A4:16-1 D5-3 F5-5 A4-1 D5-3 F5-5 r:8 A4:16-1 D5-3 F5-5 A4-1 D5-3 F5-5 |'
          + ' r:8 G4:16-1 D5-3 F5-5 G4-1 D5-3 F5-5 r:8 G4:16-1 D5-3 F5-5 G4-1 D5-3 F5-5 | r:8 G4:16-1 C5-3 E5-5 G4-1 C5-3 E5-5 r:8 G4:16-1 C5-3 E5-5 G4-1 C5-3 E5-5 |'
          + ' r:8 A4:16-1 E5-3 A5-5 A4-1 E5-3 A5-5 r:8 A4:16-1 E5-3 A5-5 A4-1 E5-3 A5-5 | r:8 F#4:16-1 A4-2 D5-5 F#4-1 A4-2 D5-5 r:8 F#4:16-1 A4-2 D5-5 F#4-1 A4-2 D5-5 |'
          + ' r:8 G4:16-1 D5-3 G5-5 G4-1 D5-3 G5-5 r:8 G4:16-1 D5-3 G5-5 G4-1 D5-3 G5-5 | r:8 E4:16-1 G4-2 C5-5 E4-1 G4-2 C5-5 r:8 E4:16-1 G4-2 C5-5 E4-1 G4-2 C5-5 |'
          + ' r:8 E4:16-1 G4-2 C5-5 E4-1 G4-2 C5-5 r:8 E4:16-1 G4-2 C5-5 E4-1 G4-2 C5-5 | r:8 D4:16-1 F#4-2 C5-5 D4-1 F#4-2 C5-5 r:8 D4:16-1 F#4-2 C5-5 D4-1 F#4-2 C5-5 |'
          + ' r:8 D4:16-1 G4-3 B4-5 D4-1 G4-3 B4-5 r:8 D4:16-1 G4-3 B4-5 D4-1 G4-3 B4-5 | r:8 E4:16-1 G4-2 C#5-5 E4-1 G4-2 C#5-5 r:8 E4:16-1 G4-2 C#5-5 E4-1 G4-2 C#5-5 |'
          + ' r:8 D4:16-1 A4-3 D5-5 D4-1 A4-3 D5-5 r:8 D4:16-1 A4-3 D5-5 D4-1 A4-3 D5-5 | r:8 D4:16-1 F4-2 B4-5 D4-1 F4-2 B4-5 r:8 D4:16-1 F4-2 B4-5 D4-1 F4-2 B4-5 |'
          + ' r:8 C4:16-1 G4-3 C5-5 C4-1 G4-3 C5-5 r:8 C4:16-1 G4-3 C5-5 C4-1 G4-3 C5-5 | r:8 A3:16-1 C4-2 F4-5 A3-1 C4-2 F4-5 r:8 A3:16-1 C4-2 F4-5 A3-1 C4-2 F4-5 |'
          + ' r:8 A3:16-1 C4-2 F4-5 A3-1 C4-2 F4-5 r:8 A3:16-1 C4-2 F4-5 A3-1 C4-2 F4-5 | r:8 G3:16-1 B3-2 F4-5 G3-1 B3-2 F4-5 r:8 G3:16-1 B3-2 F4-5 G3-1 B3-2 F4-5 |'
          + ' r:8 G3:16-1 C4-3 E4-5 G3-1 C4-3 E4-5 r:8 G3:16-1 C4-3 E4-5 G3-1 C4-3 E4-5 | r:8 Bb3:16-1 C4-2 E4-4 Bb3-1 C4-2 E4-4 r:8 Bb3:16-1 C4-2 E4-4 Bb3-1 C4-2 E4-4 |'
          + ' r:8 A3:16-1 C4-2 E4-4 A3-1 C4-2 E4-4 r:8 A3:16-1 C4-2 E4-4 A3-1 C4-2 E4-4 | r:8 A3:16-1 C4-2 Eb4-4 A3-1 C4-2 Eb4-4 r:8 A3:16-1 C4-2 Eb4-4 A3-1 C4-2 Eb4-4 |'
          + ' r:8 B3:16-1 C4-2 D4-3 B3-1 C4-2 D4-3 r:8 B3:16-1 C4-2 D4-3 B3-1 C4-2 D4-3 | r:8 G3:16-1 B3-3 D4-5 G3-1 B3-3 D4-5 r:8 G3:16-1 B3-3 D4-5 G3-1 B3-3 D4-5 |'
          + ' r:8 G3:16-1 C4-3 E4-5 G3-1 C4-3 E4-5 r:8 G3:16-1 C4-3 E4-5 G3-1 C4-3 E4-5 | r:8 G3:16-1 C4-2 F4-5 G3-1 C4-2 F4-5 r:8 G3:16-1 C4-2 F4-5 G3-1 C4-2 F4-5 |'
          + ' r:8 G3:16-1 B3-2 F4-5 G3-1 B3-2 F4-5 r:8 G3:16-1 B3-2 F4-5 G3-1 B3-2 F4-5 | r:8 A3:16-1 C4-2 F#4-5 A3-1 C4-2 F#4-5 r:8 A3:16-1 C4-2 F#4-5 A3-1 C4-2 F#4-5 |'
          + ' r:8 G3:16-1 C4-2 G4-5 G3-1 C4-2 G4-5 r:8 G3:16-1 C4-2 G4-5 G3-1 C4-2 G4-5 | r:8 G3:16-1 C4-2 F4-5 G3-1 C4-2 F4-5 r:8 G3:16-1 C4-2 F4-5 G3-1 C4-2 F4-5 |'
          + ' r:8 G3:16-1 B3-2 F4-5 G3-1 B3-2 F4-5 r:8 G3:16-1 B3-2 F4-5 G3-1 B3-2 F4-5 | r:8 G3:16-1 Bb3-2 E4-5 G3-1 Bb3-2 E4-5 r:8 G3:16-1 Bb3-2 E4-5 G3-1 Bb3-2 E4-5 |'
          + ' r:8 F3:16-1 A3-2 C4-3 F4-5 C4-3 A3-2 C4-5 A3-4 F3-2 A3-4 F3-2 D3-1 F3-2 D3-1 | r:8 G4:16-1 B4-2 D5-3 F5-5 D5-3 B4-2 D5-4 B4-2 G4-1 B4-2 D4-1 F4-3 E4-2 D4-1 |'
          + ' <E4-1 G4-2 C5-5>:1 |',
      },
      L: {
        thumb: 'G4',
        notes: '<< r:16 E4:8.-3~ E4:4 r:16 E4:8.~ E4:4 // C4:2-5 C4:2 >> | << r:16 D4:8.-4~ D4:4 r:16 D4:8.~ D4:4 // C4:2-5 C4:2 >> | << r:16 D4:8.-3~ D4:4 r:16 D4:8.~ D4:4 // B3:2-5 B3:2 >> | << r:16 E4:8.-3~ E4:4 r:16 E4:8.~ E4:4 // C4:2-5 C4:2 >> |'
          + ' << r:16 E4:8.-3~ E4:4 r:16 E4:8.~ E4:4 // C4:2-5 C4:2 >> | << r:16 D4:8.-4~ D4:4 r:16 D4:8.~ D4:4 // C4:2-5 C4:2 >> | << r:16 D4:8.-3~ D4:4 r:16 D4:8.~ D4:4 // B3:2-5 B3:2 >> | << r:16 C4:8.-4~ C4:4 r:16 C4:8.~ C4:4 // B3:2-5 B3:2 >> |'
          + ' << r:16 C4:8.-3~ C4:4 r:16 C4:8.~ C4:4 // A3:2-5 A3:2 >> | << r:16 A3:8.-1~ A3:4 r:16 A3:8.~ A3:4 // D3:2-5 D3:2 >> | << r:16 B3:8.-3~ B3:4 r:16 B3:8.~ B3:4 // G3:2-5 G3:2 >> | << r:16 Bb3:8.-3~ Bb3:4 r:16 Bb3:8.~ Bb3:4 // G3:2-5 G3:2 >> |'
          + ' << r:16 A3:8.-3~ A3:4 r:16 A3:8.~ A3:4 // F3:2-5 F3:2 >> | << r:16 Ab3:8.-3~ Ab3:4 r:16 Ab3:8.~ Ab3:4 // F3:2-5 F3:2 >> | << r:16 G3:8.-3~ G3:4 r:16 G3:8.~ G3:4 // E3:2-5 E3:2 >> | << r:16 F3:8.-4~ F3:4 r:16 F3:8.~ F3:4 // E3:2-5 E3:2 >> |'
          + ' << r:16 F3:8.-3~ F3:4 r:16 F3:8.~ F3:4 // D3:2-5 D3:2 >> | << r:16 D3:8.-1~ D3:4 r:16 D3:8.~ D3:4 // G2:2-5 G2:2 >> | << r:16 E3:8.-3~ E3:4 r:16 E3:8.~ E3:4 // C3:2-5 C3:2 >> | << r:16 G3:8.-1~ G3:4 r:16 G3:8.~ G3:4 // C3:2-5 C3:2 >> |'
          + ' << r:16 F3:8.-1~ F3:4 r:16 F3:8.~ F3:4 // F2:2-5 F2:2 >> | << r:16 C3:8.-2~ C3:4 r:16 C3:8.~ C3:4 // F#2:2-5 F#2:2 >> | << r:16 F3:8.-1~ F3:4 r:16 F3:8.~ F3:4 // Ab2:2-5 Ab2:2 >> | << r:16 F3:8.-1~ F3:4 r:16 F3:8.~ F3:4 // G2:2-5 G2:2 >> |'
          + ' << r:16 E3:8.-1~ E3:4 r:16 E3:8.~ E3:4 // G2:2-5 G2:2 >> | << r:16 D3:8.-1~ D3:4 r:16 D3:8.~ D3:4 // G2:2-5 G2:2 >> | << r:16 D3:8.-1~ D3:4 r:16 D3:8.~ D3:4 // G2:2-5 G2:2 >> | << r:16 Eb3:8.-1~ Eb3:4 r:16 Eb3:8.~ Eb3:4 // G2:2-5 G2:2 >> |'
          + ' << r:16 E3:8.-1~ E3:4 r:16 E3:8.~ E3:4 // G2:2-5 G2:2 >> | << r:16 D3:8.-1~ D3:4 r:16 D3:8.~ D3:4 // G2:2-5 G2:2 >> | << r:16 D3:8.-1~ D3:4 r:16 D3:8.~ D3:4 // G2:2-5 G2:2 >> | << r:16 C3:8.-1~ C3:4 r:16 C3:8.~ C3:4 // C2:2-5 C2:2 >> |'
          + ' << r:16 C3:8.-1~ C3:4~ C3:2 // C2:1-5 >> | << r:16 B2:8.-1~ B2:4~ B2:2 // C2:1-5 >> | <C2-5 C3-1>:1 |',
      },
    },
    together: true, uses: ['triad.broken', 'seventh.diatonic', 'kinds.sevenths'],
    source: {
      from: "Bach, The Well-Tempered Clavier, Book 1 (1722), Prelude 1, BWV 846, as typeset for the Mutopia Project by Tobias Erbsland and placed in the public domain",
      url: 'https://www.mutopiaproject.org/ftp/BachJS/BWV846/wtk1-prelude1/wtk1-prelude1.ly', licence: 'Public domain',
    },
    about: 'The Prelude you met at stage 4, now as written: each bar\'s figure twice, in sixteenths, all 35 bars. The left hand\'s second note comes a sixteenth after the bass and is held to the half bar. From bar 24 the bass stays on G for eight bars under tense chords, sevenths and diminished sevenths; then a low C is held while the right hand winds down. Keep it even and quiet, and let the harmony do the work.',
    changes: ['The last chord is played together, not spread from the bottom up.', 'The pause on the last chord is not shown.'],
  },
  // Stage 8: a chorale in four voices, two in each hand, with a low G held under the last bars.
  {
    id: 'morning-prayer', title: 'Morning Prayer', composer: 'Pyotr Ilyich Tchaikovsky', stage: 8, key: 'G', mode: 'major', time: '3/4', bpm: 62,
    parts: {
      R: {
        thumb: 'G4',
        notes: '<G4 B4-3>:4\\p <G4 B4>:4. <F#4-1 A4-2>:8 | <G4-1 C5-4>:4 <G4 B4-3>:2 | <F#4-2 A4-4>:4(\\< <E4 G4>) <E4 A4> | <D#4-2 B4-5>:2.\\! |'
          + ' << B4:4-5\\> E4:4.-2( A4:8)\\! | A4:4\\< D4:4.-2( F#4:8-4 | G4:4) G4 E5:8.-5->( A4:16)\\! | A4:2.-4\\mf // D4:4-1 C#4:2-1 | C4:4-1 B3-1( C4-1) | D4 E4 G4-1 | G4-3( F#4:8\\> E4 F#4:4)\\! >> |'
          + ' <G4-1 B4-3>:4\\p <G4 B4>:4. <F#4-1 A4-2>:8 | <G4-1 C5-4>:4\\< <G4 B4>:4. <G4-1 B4-2>:8 | <G4-1 C5-3>:4 <G4-1 B4-2 D5-4> <G4-1 C5-3 E5-5>\\! |'
          + ' << F#5:2-5->(\\f F#5:4-4 | D#5-3 E5:4.-5\\> C#5:8 | D5:4) B4-4 C5 | B4:8.-4->( A4:16-3) A4:4-5 F#4-4( | G4-5)\\! r G5-5( | F#5:8.-4-> C5:16-2 C5:4-1 B4:8-4 A4-3 | B4:4-4) r G4-5( | F#4:8.-4-> C4:16-2 C4:4-1 B3:8-4 A3-3) // <F#4-1 C#5-2>:2. | B4:4-2 B4-2( A4-1) | A4 G4-2 G4 | E4:2-1 D4:8-2( C4-1 | B3:4-2) r B4-1\\f | C5:8.-2 C5:16-2 C5:4-1 F#4-2 | G4-1 r B3-1\\mf | C4:8.-2 C4:16-2 C4:4-1 F#3-2 >> |'
          + ' <G3-1 B3-3>:4 <G3-1 E4-5> <G3-1 D4-4>\\> | <C#4-2 E4-3>:2 <C4-1 F#4-4>:4 | << G4:2-5 r:4 | r G4-5 <G4-2 B4-4> // B3:2-1 B3:4-1( | <B3-1 D4-2>:2) r:4 >> | <G4-1 B4-3 D5-5>:2.\\p |',
      },
      L: {
        thumb: 'D4',
        notes: '<G3-3 D4-1>:4 <G3 D4>:4. <D3-5 D4-1>:8 | <E3-5 C4-2>:4 <G3-4 D4-1>:2 | <D3-5 D4-1>:4( <E3-3 B3-1>) <C3-4 E3-2> | <B2-5 F#3-1>:2. |'
          + ' << E3:4-1 E3:2-1 | D3:4-1 D3:2-2 // G#2:4-4 A2-3( G2-4) | F#2-5 G2-5( A2-4) >> | <B2-3 G3-1>:4 <C3-5 G3-2> <C#3-4 A3-1> | << A3:2-2( D4:4-1) // D3:2.-5 >> |'
          + ' <G3-3 D4-1>:4 <G3 D4>:4. <D3-5 D4-1>:8 | <E3-5 C4-2>:4 <G3-4 D4-1> F4-2( | E4-1 D4-2 C4:8-1 B3-2 | A#3:2.-3) |'
          + ' << F#4:4-1 E4:2-1 // A3:4-4( G#3-3 G3-4) >> | <F#3-3 D4-1>:4 <G3-2 D4-1> <E3-4 C4-1> |'
          + ' << G3:2-2 D3:4-1~ | D3 r D3-1( | Eb3:2.-2\\> | D3:4-1)\\! r D3-1( | Eb3:2.-2 | D3:4-1) C3-2( B2-3 | Bb2:2-2 A2:4-3) | r D3:2-1~ | D3:2.~ | D3'
          + ' // C3:2-5 D3:4-1( | G2:8-5) G2 G2 G2 G2 G2 | G2 G2 G2 G2 G2 G2 | G2 G2 G2 G2 G2 G2 | G2 G2 G2 G2 G2 G2 | G2 G2 G2 G2 G2 G2 | G2-4 G2 G2 G2 G2 G2 | G2:2.-5\\sustainOn~ | G2~ | G2 >> |',
      },
    },
    together: true, uses: ['diatonic', 'touch.legato', 'touch.swell'],
    source: {
      from: "Children's Album, op. 39 (1878), no. 1, from the Schirmer edition (1904) as typeset for the Mutopia Project by Rem Zolotykh and placed in the public domain",
      url: 'https://www.mutopiaproject.org/ftp/TchaikovskyPI/O39/01MorningPrayer/01MorningPrayer.ly', licence: 'Public domain',
    },
    about: 'Marked Lento: slow. It is written like a hymn for four voices, two in each hand, so many notes are held while another voice moves. Hold each one its full length, and let the top voice sing over the others. Where both voices of a hand meet on one note, it is one key, played once. In the last bars the left hand repeats a low G in eighths, then holds it with the pedal under the closing chords.',
    changes: [
      'The dim. in bar 20 is shown as a closing wedge, and the last chord\'s pp as p, the softest mark here.',
      'The low G and the D above it are held through the last three bars (tied), not played again.',
    ],
  },
  {
    id: 'wooden-soldiers', title: 'March of the Wooden Soldiers', composer: 'Pyotr Ilyich Tchaikovsky', stage: 8, key: 'D', mode: 'major', time: '2/4', bpm: 140,
    parts: {
      R: {
        thumb: 'A4',
        notes: '<A4-1 D5-4>:8 r D5 r | B4:8.-2( A#4:16-1 B4:8-2) r:16 C#5-3( | <A4 D5>:8) r D5 r | B4:8.( A#4:16 B4:8) r:16 C#5 |'
          + ' <A4 D5>:8 r <C#5 E5> r | F#5-5 r <D5-3 F#5-5> r | <E5-3 G5-5> r:16 <D5-2 F#5-4>( <C#5-1 E5-3>:8) r:16 <B4-1 D5-3>( | <C#5-2 E5-4>:8) r:4. |'
          + ' <A4-1 D5-4>:8 r D5 r | B4:8.-2( A#4:16-1 B4:8-2) r:16 C#5-3( | <A4 D5>:8) r D5 r | B4:8.( A#4:16 B4:8) r:16 C#5 |'
          + ' <A4 D5>:8 r <C#5 E5> r | F#5-5 r <D5-3 F#5-5> r | <C#5-3 E5-5> r:16 <B4-2 D5-4>( <A4-1 C#5-3>:8) r:16 <G#4-1 B4-3>( | A4:8-2) r:4. |'
          + ' <E4-1 A4-3>:8 r A4-3 r | Bb4:8.-4( A4:16-3 Bb4:8-4) r:16 G#4-2( | A4:8-3) r A4 r | Bb4:8.( A4:16 Bb4:8) r:16 G#4( |'
          + ' A4:8) r B4-4 r | <G#4-2 C#5-5> r <A4-3 C#5-5> r | <B4-4 D5-5> r:16 C#5-4( B4:8-3) r:16 A4-2( | G#4:8-1) r:4. |'
          + ' <E4-1 A4-3>:8 r A4-3 r | Bb4:8.-4( A4:16-3 Bb4:8-4) r:16 G#4-2( | A4:8-3) r A4 r | Bb4:8.( A4:16 Bb4:8) r:16 G#4( |'
          + ' A4:8) r B4-4 r | <G#4-2 C#5-5> r <A4-3 C#5-5> r | <B4-4 D5-5> r:16 C#5-4( B4:8-3) r:16 C#5-4( | A4:8-2) r:4. |'
          + ' <A4-1 D5-4>:8 r D5 r | B4:8.-2( A#4:16-1 B4:8-2) r:16 C#5-3( | <A4 D5>:8) r D5 r | B4:8.( A#4:16 B4:8) r:16 C#5 |'
          + ' <A4 D5>:8 r <C#5 E5> r | F#5-5 r <D5-3 F#5-5> r | <E5-3 G5-5> r:16 <D5-2 F#5-4>( <C#5-1 E5-3>:8) r:16 <B4-1 D5-3>( | <C#5-2 E5-4>:8) r:4. |'
          + ' <A4-1 D5-4>:8 r D5 r | B4:8.( A#4:16 B4:8) r:16 C#5( | D5:8) r D5 r | B4:8.( A#4:16 B4:8) r:16 C#5 |'
          + ' <A4 D5>:8 r <C#5 E5> r | F#5-5 r <D5-3 F#5-5> r | E5 r:16 D#5( E5:8) r:16 F#5( | D5:8) r:4. |',
      },
      L: {
        thumb: 'A4',
        notes: '<D4-5 F#4-3>:8 r:4. | <D4 G4>:8.( F#4:16 G4:8) r:16 E4( | <D4 F#4>:8) r:4. | <D4 G4>:8.( F#4:16 G4:8) r:16 E4( |'
          + ' <D4 F#4>:8) r A4 r | D5-1 r:4. | <D4-5 A4-1>:8 r:4. | A4:8-. A4:16-. A4-. A4:8-. A4-. |'
          + ' <D4-5 F#4-3>:8 r:4. | <D4 G4>:8.( F#4:16 G4:8) r:16 E4( | <D4 F#4>:8) r:4. | <D4 G4>:8.( F#4:16 G4:8) r:16 E4( |'
          + ' <D4 F#4>:8) r A4 r | D5-1 r D4-5 r | E4:2-1( | A3:8-5-.) A3:16-. A3-. A3:8-. A3-. |'
          + ' <A3 C#4> r:4. | <A3-5 D4-2 F4-1>:2( | <A3-5 C#4-3 E4-1>:8) r:4. | <A3-5 D4-2 F4-1>:2( |'
          + ' <A3-5 C#4-3 E4-1>:8) r <E4-3 G#4-1> r | <C#4 E#4> r F#4 r | <B3-5 F#4-1> r:4. | E4:8 r:16 D4( C#4:8) r:16 B3 |'
          + ' <A3-5 C#4-3>:8 r:4. | <A3-5 D4-2 F4-1>:2( | <A3-5 C#4-3 E4-1>:8) r:4. | <A3-5 D4-2 F4-1>:2( |'
          + ' <A3-5 C#4-3 E4-1>:8) r <E4-3 G#4-1> r | <C#4 E#4> r F#4 r | <B3-5 F#4-1> r <E4-3 G#4-1> r | A3:8-5 r:16 A3-5( B3:8-4) r:16 C#4-4( |'
          + ' <D4-3 F#4-1>:8) r:4. | <D4-5 G4-2>:8.( F#4:16-3 G4:8-2) r:16 E4-4( | <D4 F#4>:8) r:4. | <D4 G4>:8.( F#4:16 G4:8) r:16 E4( |'
          + ' <D4 F#4>:8) r A4 r | D5-1 r:4. | <D4-5 A4-1>:8 r:4. | A4:8-. A4:16-. A4-. A4:8-. A4-. |'
          + ' <D4-5 F#4-3>:8 r:4. | <D4 G4>:8.( F#4:16 G4:8) r:16 E4( | <D4 F#4>:8) r:4. | <D4 G4>:8.( F#4:16 G4:8) r:16 E4( |'
          + ' <D4 F#4>:8) r A4 r | D5-1 r B4-3 r | <G4 B4> r <A4 C#5> r | D4-5 r:4. |',
      },
    },
    clefs: { L: 'treble' }, together: true, uses: ['diatonic', 'touch.legato'],
    source: {
      from: "Children's Album, op. 39 (1878), no. 5, from the Schirmer edition (1904) as typeset for the Mutopia Project and placed in the public domain",
      url: 'https://www.mutopiaproject.org/ftp/TchaikovskyPI/O39/05MarchOfTheWoodenSoldiers/05MarchOfTheWoodenSoldiers.ly', licence: 'Public domain',
    },
    about: 'Marked Tempo di marcia: a march for toy soldiers, crisp and light. Nearly every note is an eighth with a rest after it, so lift each one and let the rests be heard. The little figures of three (B, A sharp, B) are joined, and the sixteenth after a rest is often slurred into the next note. The left hand stays high, in the treble clef, just under the right. This typesetting gives no dynamics: keep it light all through.',
  },
  {
    id: 'gymnopedie-1', title: 'Gymnopédie No. 1, as written', composer: 'Erik Satie', stage: 8, key: 'D', mode: 'major', time: '3/4', bpm: 66,
    parts: {
      R: {
        thumb: 'D5',
        notes: 'r:2. | r | r | r |'
          + ' r:4 F#5-3(\\p\\< A5-5 | G5-4 F#5-3 C#5-1 | B4-3 C#5-4\\! D5-5\\> | A4:2.-2 |'
          + ' F#4-1)\\!~ | F#4~ | F#4~ | F#4 |'
          + ' r:4 F#5-3(\\< A5-5 | G5-4 F#5-3 C#5-1 | B4-3 C#5-4 D5-5\\! | A4:2.-2\\> |'
          + ' C#5-4 | F#5-5 | E4-1)\\!~ | E4~ |'
          + ' E4 | A4:4-1(\\< B4 C5 | E5 D5 B4 | D5 C5 B4\\! |'
          + ' D5:2.\\>~ | D5:2)\\! D5:4-1(\\< | E5 F5 G5 | A5 C5-1 D5\\! |'
          + ' E5\\> D5 B4-1 | D5:2.\\!~ | D5:2) D5:4-1 | G5:2.(\\< |'
          + ' F5\\! | B4:4-1 C5 F5 | E5 D5 C5 | E5 D5 C5\\> |'
          + ' << F4:2.-3 // r:4 <A3-1 D4-2> <B3-1 D4-2 G4-4> >> | <C4-1 E4-2 A4-4 C5-5>:2. | <D4-1 F4-2 A4-3 D5-5>)\\! |',
      },
      L: {
        thumb: 'D4',
        notes: '<< r:4 <B3-5 D4-3 F#4-1>:2 // G2:2.-5 >> | << r:4 <A3-5 C#4-3 F#4-1>:2 // D2:2.-5 >> | << r:4 <B3-5 D4-3 F#4-1>:2 // G2:2.-5 >> | << r:4 <A3-5 C#4-3 F#4-1>:2 // D2:2.-5 >> |'
          + ' << r:4 <B3-5 D4-3 F#4-1>:2 // G2:2.-5 >> | << r:4 <A3-5 C#4-3 F#4-1>:2 // D2:2.-5 >> | << r:4 <B3-5 D4-3 F#4-1>:2 // G2:2.-5 >> | << r:4 <A3-5 C#4-3 F#4-1>:2 // D2:2.-5 >> |'
          + ' << r:4 <B3-5 D4-3>:2\\f // G2:2.-5 >> | << r:4 <A3-5 C#4-3>:2 // D2:2.-5 >> | << r:4 <B3-5 D4-3>:2 // G2:2.-5 >> | << r:4 <A3-5 C#4-3>:2 // D2:2.-5 >> |'
          + ' << r:4 <B3-5 D4-3 F#4-1>:2\\p // G2:2.-5 >> | << r:4 <A3-5 C#4-3 F#4-1>:2 // D2:2.-5 >> | << r:4 <B3-5 D4-3 F#4-1>:2 // G2:2.-5 >> | << r:4 <A3-5 C#4-3 F#4-1>:2 // D2:2.-5 >> |'
          + ' << r:4 <A3-5 C#4-3 F#4-1>:2 // F#2:2.-5 >> | << r:4 <B3-5 D4-3 F#4-1>:2 // B1:2.-5 >> | << r:4 <G3-3 B3-1>:2 // E2:2.-5 >> | << r:4 <B3-5 D4-3 G4-1>:2 // E2:2.-5 >> |'
          + ' << r:4 <F3-5 A3-3 D4-1>:2 // D2:2.-5 >> | << r:4 <A3-5 C4-3 E4-1>:2\\p // A1:2.-5 >> | << r:4 <G3-5 B3-3 E4-1>:2 // D2:2.-5 >> | << r:4 <D3-5 G3-3 B3-2 E4-1>:2 // D2:2.-5 >> |'
          + ' << r:4 <C3-5 E3-4 A3-2 D4-1>:2 // D2:2.-5 >> | << r:4 <C3-5 F#3-3 A3-2 D4-1>:2 // D2:2.-5 >> | << r:4 <A3-5 C4-3 F4-1>:2 // D2:2.-5 >> | << r:4 <A3-5 C4-3 E4-1>:2 // D2:2.-5 >> |'
          + ' << r:4 <D3-5 G3-3 B3-2 E4-1>:2 // D2:2.-5 >> | << r:4 <C3-5 E3-4 A3-2 D4-1>:2 // D2:2.-5 >> | << r:4 <C3-5 F#3-3 A3-2 D4-1>:2 // D2:2.-5 >> | << r:4 <B3-5 E4-2 G4-1>:2 // E2:2.-5 >> |'
          + ' << r:4 <A3-5 D4-3 F4-2 A4-1>:2 // E2:2.-5 >> | << r:4 <A3-5 C4-3 F4-1>:2 // E2:2.-5 >> | << r:4 <C4-5 E4-3 A4-1>:2 // E2:2.-5 >> | << r:4 <A3-5 C4-4 F4-2 A4-1>:2 // E2:2.-5 >> |'
          + ' E2:4-5 B2-2 E3-1 | <A2-5 G3-1>:2. | <D2-5 A2-2 D3-1> |',
      },
    },
    smaller: {
      L: { 18: '<< r:4 <B3-5 D4-3 F#4-1>:2 // B2:2.-5 >>', 22: '<< r:4 <A3-5 C4-3 E4-1>:2\\p // A2:2.-5 >>' },
    },
    together: true, uses: ['diatonic', 'seventh.diatonic', 'touch.pedal'],
    source: {
      from: 'Gymnopédie No. 1 (1888), from the Dover edition, as typeset for the Mutopia Project by Evin Robertson and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/SatieE/gymnopedie_1/gymnopedie_1.ly', licence: 'Public domain',
    },
    about: 'Marked "Lent et douloureux": slow and sorrowful. The left hand rocks all through: a low note on the first beat, then a chord on the second. The low note is written to last the bar, but the hand must leave it for the chord, so hold it with the sustain pedal, changing the pedal as each low note sounds. Above, the tune floats high and soft in long slurred phrases; count its long notes right through.',
    changes: [
      'The piece is played through once, with its second ending; the edition plays it twice, with the first ending the first time.',
      'The pp marks are shown as p, the softest mark here.',
      'In bars 9 to 12 the tune holds F sharp, so the left hand\'s chords leave it out: one key cannot be played by both hands at once.',
      'In bar 37 the right hand takes the chords on the second and third beats (A and D, then B, D and G) under its F, as the left hand plays E, B and E.',
    ],
  },
  {
    id: 'fur-elise-opening', title: 'Für Elise, the opening section, as written', composer: 'Ludwig van Beethoven', stage: 8, key: 'A', mode: 'minor', time: '3/8', pickup: '8', bpm: 72,
    parts: {
      R: {
        thumb: 'A4',
        notes: 'E5:16-5\\p D#5-4 | E5-5 D#5-4 E5-5 B4-2 D5-4 C5-3 | A4:8-1\\sustainOn r:16 C4-1 E4-2 A4-4 | B4:8-5\\sustainOff\\sustainOn r:16 E4-1 G#4-2 B4-4 |'
          + ' C5:8-5\\sustainOff\\sustainOn r:16 E4-1 E5-5 D#5-4 | E5-5\\sustainOff D#5-4 E5-5 B4-2 D5-4 C5-3 | A4:8-1\\sustainOn r:16 C4-1 E4-2 A4-4 | B4:8-5\\sustainOff\\sustainOn r:16 E4-1 C5-5 B4-4 |'
          + ' A4:8-3\\sustainOff r:16 B4-1 C5-2 D5-3 | E5:8.-4\\sustainOn G4:16-1 F5-5 E5-4 | D5:8.-3\\sustainOff\\sustainOn F4:16-1 E5-5 D5-4 | C5:8.-3\\sustainOff\\sustainOn E4:16-1 D5-5 C5-4 |'
          + ' B4:8-3 r:16 E4-1 E5-5 r | r E5-1 E6-5 r r D#5-4 | E5:8-5\\sustainOff r:16 D#5-4 E5-5 D#5-4 | E5-5 D#5-4 E5-5 B4-2 D5-4 C5-3 |'
          + ' A4:8-1\\sustainOn r:16 C4-1 E4-2 A4-4 | B4:8-5\\sustainOff\\sustainOn r:16 E4-1 G#4-2 B4-4 | C5:8-5\\sustainOff\\sustainOn r:16 E4-1 E5-5 D#5-4 | E5-5\\sustainOff D#5-4 E5-5 B4-2 D5-4 C5-3 |'
          + ' A4:8-1\\sustainOn r:16 C4-1 E4-2 A4-4 | B4:8-5\\sustainOff r:16 E4-1 C5-5 B4-4 | A4:4-3 |',
      },
      L: {
        thumb: 'A3',
        notes: 'r:8 | r:4. | A2:16-5\\p E3-2 A3-1 r r:8 | E2:16-5 E3-2 G#3-1 r r:8 |'
          + ' A2:16-5 E3-2 A3-1 r r:8 | r:4. | A2:16-5 E3-2 A3-1 r r:8 | E2:16-5 E3-2 G#3-1 r r:8 |'
          + ' A2:16-5 E3-2 A3-1 r r:8 | C3:16-5 G3-2 C4-1 r r:8 | G2:16-5 G3-2 B3-1 r r:8 | A2:16-5 E3-2 A3-1 r r:8 |'
          + ' E2:16-5 E3-1 E4-5 r r \\clef treble E4-5( | E5-1) r r D#5-2 E5-1 r | r D#5-2 E5-1 r r:8 | r:4. |'
          + ' \\clef bass A2:16-5 E3-2 A3-1 r r:8 | E2:16-5 E3-2 G#3-1 r r:8 | A2:16-5 E3-2 A3-1 r r:8 | r:4. |'
          + ' A2:16-5 E3-2 A3-1 r r:8 | E2:16-5 E3-2 G#3-1 r r:8 | A2:16-5 E3-2 A3-1 r |',
      },
    },
    smaller: { R: { 13: 'r:16 E4-1 E5-5 r r D#5-4' } },
    together: true, uses: ['triad.broken', 'touch.pedal'],
    source: {
      from: 'Beethoven, Bagatelle in A minor, WoO 59 (1810), from the Breitkopf & Härtel edition of 1888, as typeset for the Mutopia Project by Stelios Samelis and placed in the public domain',
      url: 'https://www.mutopiaproject.org/ftp/BeethovenLv/WoO59/fur_Elise_WoO59/fur_Elise_WoO59.ly', licence: 'Public domain',
    },
    about: 'Marked "Poco moto": moving a little, and soft. The tune rocks between E and D sharp, fingers 5 and 4, and falls to A; between its phrases the left hand\'s broken chords climb from the bass and the right hand answers them. In the second half the tune steps down from E, D and C, leaping down and back up each time, then Es pass up the keyboard from hand to hand, an octave at a time, before the tune comes back. The pedal goes down with each broken chord and changes as the next one sounds.',
    changes: [
      'Only the opening section is here. Each of its halves is played once, the first with its second ending; the edition plays each twice.',
      'The second half ends on A, as the first half\'s first ending does, where the edition goes on into the middle section.',
      'The pp marks are shown as p, the softest mark here.',
      'The pedal, on a line of its own in the edition, goes with the right hand: it is asked for with the right hand alone and hands together. Each lift, printed a thirty-second note before the bar line, comes with the next bar\'s first note.',
    ],
  },
  MOONLIGHT,
];

/** The drill a piece is practised as: its own key, each hand alone and then together. */
export const pieceDrillId = (id: string): string => `piece.${id}`;
export const PIECE_DRILLS: DrillTemplate[] = PIECES.map((p) => ({
  id: pieceDrillId(p.id), stage: p.stage, title: p.title, recipe: { kind: 'piece', piece: p.id, mode: p.mode }, hands: pieceHands(p), keys: [p.key],
}));
export const pieceById = (id: string): Piece | undefined => PIECES.find((p) => p.id === id);
