import { describe, expect, it } from 'vitest';
import { type LyLanguage, lyLanguage, lyVariable, readLy, writePart } from './index';

const notes = (ly: string | string[], language?: LyLanguage): string => writePart(readLy(ly, language)).notes;
const changes = (ly: string | string[]): string[] => writePart(readLy(ly)).changes;

describe('reading LilyPond', () => {
  it('places each note of \\relative in the octave nearest the one before, moved by \' and ,', () => {
    expect(notes("\\relative c'' { c4 e g c, | b' a, g' f, }")).toBe('C5:4 E5 G5 C5 | B5 A4 G5 F4 |');
    expect(notes("\\relative { c'4 d e f }")).toBe('C4:4 D4 E4 F4 |');               // no start note: the first is absolute
    expect(notes("{ c'4 d'' e, f }")).toBe('C4:4 D5 E2 F3 |');                      // absolute pitches
  });

  it('reads Dutch note names, and English ones when the file says so', () => {
    expect(notes("\\relative c' { fis4 bes es cisis }")).toBe('F#4:4 Bb4 Eb5 C##5 |');
    expect(notes("\\relative c' { fs4 bf ef cf }", 'english')).toBe('F#4:4 Bb4 Eb5 Cb5 |');
    expect(lyLanguage('\\include "english.ly"\nupper = {}')).toBe('english');
    expect(lyLanguage('\\language "english"')).toBe('english');
    expect(lyLanguage('upper = { fis }')).toBe('nederlands');
  });

  it('reads German note names: h is B, b is B flat, and \\relative and \\key take them too', () => {
    // As Czerny's op. 840 is typeset: \relative from h, then b, his, as.
    const m = readLy("\\relative h { \\key b \\major h4 b c his as es }", 'deutsch');
    expect(writePart(m).notes).toBe('B3:4 Bb3 C4 B#3 | Ab3 Eb3 |');
    expect(m.key).toBe('B♭ major');
    expect(lyLanguage('\\language "deutsch"\nRH = {}')).toBe('deutsch');
  });

  it('reads fingers above or below chord notes, a fermata inside a chord, and a tie only when every note has one', () => {
    expect(notes("\\relative c' { \\time 2/4 <c^1 e_3 g-5\\fermata>4 <c~ e~>4 | <c e>2 }")).toBe('<C4-1 E4-3 G4-5>:4 <C4 E4>~ | <C4 E4>:2 |');
    expect(notes("\\relative c' { \\time 2/4 <c~ e>2 | <c e>2 }")).toBe('<C4 E4>:2 | <C4 E4> |');
  });

  it('writes triplets as they are, from \\times 2/3 or \\tuplet 3/2', () => {
    const ly = "\\relative c'' { \\time 2/4 \\times 2/3 { a8( b c) } d4 | \\tuplet 3/2 { e8 d c } \\times 2/3 { b16 c d } c8 }";
    expect(notes(ly)).toBe('A4:8t( B4 C5) D5:4 | E5:8t D5 C5 B4:16t C5 D5 C5:8 |');
    expect(changes(ly)).toEqual([]);
  });

  it('reads chords low to high; the next note is placed from the chord\'s first note', () => {
    expect(notes("\\relative c' { \\time 2/4 <c e g>4 <b d g> | q2 }")).toBe('<C4 E4 G4>:4 <B3 D4 G4> | <B3 D4 G4>:2 |');
    expect(notes("\\relative c' { \\time 2/4 <g' b d>4 c }")).toBe('<G4 B4 D5>:4 C5 |');
  });

  it('plays voices of one rhythm as chords, and keeps two of different rhythms as two, the higher one the upper', () => {
    expect(notes("\\relative c' { \\time 3/4 << { <b d>2 } \\\\ { g2 } >> a4 }")).toBe('<G3 B3 D4>:2 A3:4 |');
    // Minuet in G, bar 25: the lower voice written first, as the edition has it; each voice starts with its length.
    const two = "\\relative c' { \\time 3/4 g2. | << { b2 b4 } { r4 d2 } >> | c,2. | << { r4 e2 ~ | e8 d c2 } \\\\ { c2. ~ | c2. } >> }";
    expect(notes(two)).toBe('G3:2. | << r:4 D4:2 // B3:2 B3:4 >> | C3:2. | << r:4 E3:2~ | E3:8 D3 C3:2 // C3:2.~ | C3 >> |');
    expect(changes(two)).toEqual([]);
    // Three voices are played as one line.
    const three = "\\relative c' { \\time 3/4 << { g'2. } \\\\ { r4 e2 } \\\\ { c2 c4 } >> }";
    expect([notes(three), changes(three)]).toEqual(['<C4 G4>:4 E4 C4 |', ['more than two voices played as one line: bar 1']]);
  });

  it('writes two voices a stretch at a time, between bar lines nothing goes on over, and a voice with nothing to play left out', () => {
    // The left hand of a waltz: the bass held under each bar's chord; a tie keeps two bars together.
    const waltz = ["\\relative c { \\time 3/4 g2. | d'2. ~ | d2. | g,2. }", "\\relative c' { \\time 3/4 r4 <b d>2 | r4 <a c>2 | r4 <a c>2 | s2. }"];
    expect(notes(waltz)).toBe('<< r:4 <B3 D4>:2 // G2:2. >> | << r:4 <A3 C4>:2 | r:4 <A3 C4>:2 // D3:2.~ | D3 >> | G2:2. |');
  });

  it('plays a third voice as one line only where it comes', () => {
    const ly = ["\\relative c { \\time 3/4 g2. | << { r4 d' g } \\\\ { g,2. } >> }", "\\relative c' { \\time 3/4 r4 <b d>2 | r4 <b d>2 }"];
    expect(notes(ly)).toBe('<< r:4 <B3 D4>:2 // G2:2. >> | << r:4 <B3 D4>:2 // G2:4 D3 G3 >> |');
    expect(changes(ly)).toEqual(['more than two voices played as one line: bar 2']);
  });

  it('reads an upbeat, and a repeat\'s second half starting with one, played through once', () => {
    const ly = "\\relative c'' { \\time 3/4 \\repeat volta 2 { \\partial 4 e,4 | a2. | gis2 s4 } \\repeat volta 2 { \\partial 4 g4 | c2. | a2 } }";
    const m = readLy(ly);
    expect(m.pickup).toBe(1);
    expect(writePart(m).notes).toBe('E4:4 | A4:2. | G#4:2 G4:4 | C5:2. | A4:2 |');
    expect(writePart(m).changes).toEqual(['repeats played once: bar 2, bar 4']);
  });

  it('takes the last ending of a repeat, and unfolds what is written out to be', () => {
    expect(notes("\\relative c' { \\time 2/4 \\repeat volta 2 { c4 d } \\alternative { { e2 } { f2 } } }")).toBe('C4:4 D4 | F4:2 |');
    expect(notes("\\relative c' { \\time 2/4 \\repeat unfold 2 { c4 g' } }")).toBe('C4:4 G4 | C5 G5 |');
  });

  it('ties a note across the bar line it crosses, and writes lengths that need two notes as tied ones', () => {
    expect(notes("{ \\time 3/4 c'2 d'2 e'2 }")).toBe('C4:2 D4:4~ | D4 E4:2 |');
    expect(notes("{ \\time 4/4 c'2 ~ c'8 d'4. }")).toBe('C4:2~ C4:8 D4:4. |');
  });

  it('keeps slurs, staccato, accents, fingers, dynamics and hairpins, a dynamic on a rest going to the next note', () => {
    expect(notes("\\relative c' { c4-1\\p( d-. e-> f)\\< | g1\\! }")).toBe('C4:4-1(\\p D4-. E4-> F4)\\< | G4:1\\! |');
    expect(notes("\\relative c' { r4\\mf c-3 r2 }")).toBe('r:4 C4-3\\mf r:2 |');
    expect(notes("\\relative c' { c4\\ff d\\sfz e\\pp f }")).toBe('C4:4\\f D4-> E4\\p F4 |');
    expect(changes("\\relative c' { c4\\ff d\\sfz e\\pp f }")).toEqual(['dynamics brought to p, mp, mf or f: bar 1', 'sforzandos played as accents: bar 1']);
  });

  it('keeps trills, mordents, turns and grace notes, and leaves out the rest, saying where; a written-out trill ending is played in sixteenths', () => {
    const ly = "\\relative c'' { \\time 3/4 c4\\trill \\grace d8 c2 | b8.\\prall a32 b \\acciaccatura d8 c4 r | d2.\\mordent | \\grace <c e>8 c2.\\upprall | c4\\turn r \\grace d8 r4 }";
    expect(notes(ly)).toBe('C5:4\\trill {D5}C5:2 | B4:8\\prall A4:16 B4 {/D5}C5:4 r | D5:2.\\mordent | C5 | C5:4\\turn r r |');
    expect(changes(ly)).toEqual([
      'ornaments other than trills, mordents and turns left out: bar 4',
      'grace notes with no note after them, or in chords, left out: bar 4, bar 5',
      'notes shorter than a sixteenth played as sixteenths: bar 2',
    ]);
    // Grace notes after a trill, before the next bar, go before the note after them; a trill with a wavy line is a trill.
    expect(notes("\\relative c'' { \\time 2/4 g4\\startTrillSpan \\grace { f16[ g]\\stopTrillSpan } a4 | g2 }")).toBe('G4:4\\trill {F4 G4}A4 | G4:2 |');
  });

  it('keeps the sustain pedal: down, up, and a change where both are on one note; on a rest it waits for the next note', () => {
    expect(notes("\\relative c { c2\\sustainOn g' | c,\\sustainOff\\sustainOn g' | c,1\\sustainOff }"))
      .toBe('C3:2\\sustainOn G3 | C3\\sustainOff\\sustainOn G3 | C3:1\\sustainOff |');
    expect(notes("\\relative c { c2\\sustainOn r\\sustainOff | g'1\\sustainOn }")).toBe('C3:2\\sustainOn r | G3:1\\sustainOff\\sustainOn |');
  });

  it('reads a line of marks only, as \\new Dynamics writes the pedal, onto the notes they come at or before', () => {
    // Für Elise's pedal: down with the bar, up a thirty-second before the next, so a change at its first note.
    const file = `\\score { << \\new Staff = "up" \\relative c'' { \\time 3/8 a8 c16 e a8 | b8 e,16 gis b8 | c4. }
      \\new Dynamics = "pedal" { s4\\sustainOn s16. s32\\sustainOff | s4\\sustainOn s16. s32\\sustainOff | s4. } >> }`;
    expect(notes([lyVariable(file, 'up'), lyVariable(file, 'pedal')]))
      .toBe('A4:8\\sustainOn C5:16 E5 A5:8 | B5\\sustainOff\\sustainOn E5:16 G#5 B5:8 | C6:4.\\sustainOff |');
  });

  it('keeps a clef change on the note after it; the clef a staff starts in is its own', () => {
    const ly = "{ \\clef bass \\time 3/8 a,16 e a r r \\clef treble e'16 | e''8 r \\clef \"bass\" r | a,4. }";
    expect(notes(ly)).toBe('A2:16 E3 A3 r r \\clef treble E4 | E5:8 r r | \\clef bass A2:4. |');
    expect(notes("{ \\clef treble c''4 \\clef treble d'' }")).toBe('C5:4 D5 |');           // no change, nothing written
    expect(readLy("{ c'4 \\clef alto d' }").notices).toEqual([{ kind: 'unknown command', at: 1, what: '\\clef alto' }]);
    // The staff's clef, whichever voice writes it: Moonlight's tune has the changes, its triplets the notes.
    expect(notes(["{ \\clef bass s2 \\clef treble s2 }", "{ c4 d e f }"])).toBe('C3:4 D3 \\clef treble E3 F3 |');
  });

  it('moves music by \\transpose\'s interval, spelled by letters, after \\relative has placed it', () => {
    expect(notes("\\transpose c d \\relative c' { c4 e g fis }")).toBe('D4:4 F#4 A4 G#4 |');
    expect(notes("\\transpose c es { c'4 e' g' b' }")).toBe('Eb4:4 G4 Bb4 D5 |');        // E up a minor third is G, not F##
    expect(notes("{ \\transpose a c' { a4 } \\transpose c c' { c'4 } }")).toBe('C4:4 C5 |');
    // Inside \relative, the next note is placed from the written one.
    expect(notes("\\relative c' { c4 \\transpose c d { e } f }")).toBe('C4:4 F#4 F4 |');
  });

  it('takes the key, time and upbeat from settings read before the music, as a file\'s global is', () => {
    const m = readLy("{ c'4 d' e' }", 'nederlands', ['{ \\key g \\major \\time 3/4 \\partial 4 }']);
    expect([writePart(m).notes, m.key, m.time, m.pickup]).toEqual(['C4:4 | D4 E4 |', 'G major', { top: 3, bottom: 4 }, 1]);
  });

  it('reads \\finger: a number is a finger, a change of finger written out only changes the page', () => {
    expect(notes("\\relative c' { c4\\finger 3 d\\finger \\markup \"1~5\" e-\\finger #\"2-1\" f }")).toBe('C4:4-3 D4 E4 F4 |');
    expect(notes("\\relative c' { <c\\finger \"1~5\" e-3 g^\\finger \\markup { \\finger \"5\" }>2 }")).toBe('<C4 E4-3 G4>:2 |');
  });

  it('reads past \\tweak and \\shape, keeping the mark or slur they change', () => {
    expect(notes("\\relative c' { c4-\\tweak X-offset #-1 \\p d \\tweak #'stencil ##f \\mf e f }")).toBe('C4:4\\p D4\\mf E4 F4 |');
    expect(notes("\\relative c' { \\shape #'((0 . 0) (0 . 1) (0 . 1) (0 . 0)) Slur c4( d e) f }")).toBe('C4:4( D4 E4) F4 |');
  });

  it('reads past what only changes the page', () => {
    const ly = `\\relative c'' { \\clef "treble" \\key g \\major \\time 3/4 \\override Score.RehearsalMark #'extra-offset = #'( -0.6 . 0.0 )
      d4^\\markup { \\italic dolce } g,8[ a] \\stemUp b4 | % a comment
      \\mark \\markup { \\musicglyph #"scripts.ufermata" } \\new Voice = "ii" \\with { \\remove "X" } { c2. } \\bar "|." \\change Staff=bass d4 \\change Staff = "up" e }`;
    const m = readLy(ly);
    expect([m.key, writePart(m).notes, m.notices]).toEqual(['G major', 'D5:4 G4:8 A4 B4:4 | C5:2. | D5:4 E5 |', []]);
  });

  it('says where it cannot read', () => {
    expect(() => readLy("\\relative c' { c4 d $ e }")).toThrow(/line 1/);
    expect(() => readLy("\\relative c' { c4 <d f }")).toThrow();
  });

  it('finds a staff\'s music by its name in a file', () => {
    const file = 'upper = \\relative c\'\' { c4 }\n  lower = \\relative c { c4 }\n';
    expect(notes(lyVariable(file, 'lower'))).toBe('C3:4 |');
    expect(() => lyVariable(file, 'middle')).toThrow('No music named middle');
    // A staff written in place, with or without settings of its own.
    const inPlace = '\\score { << \\new Staff = "up" \\with { instrumentName = "R" } \\relative c\'\' { c4 } \\new Staff = "down" { c4 } >> }';
    expect(notes(lyVariable(inPlace, 'up'))).toBe('C5:4 |');
    expect(notes(lyVariable(inPlace, 'down'))).toBe('C3:4 |');
  });

  it('reads music written apart as one staff\'s voices: chords where they move together, two voices where not', () => {
    expect(notes(["\\relative c'' { \\time 2/4 c4 d }", "\\relative c' { \\time 2/4 e4 f }"])).toBe('<E4 C5>:4 <F4 D5> |');
    expect(notes(["\\relative c'' { \\time 2/4 c2 }", "\\relative c' { \\time 2/4 e4 f }"])).toBe('<< C5:2 // E4:4 F4 >> |');
  });

  it('reads a chord note\'s written-out finger change and the look of its marks as the page only', () => {
    expect(notes("\\relative c' { <c-\\tweak #'extra-offset #'(0 . 2)-1 e-\\tweak X-offset #1 -3 g-\"5-4\">2 }")).toBe('<C4-1 E4-3 G4>:2 |');
  });
});
