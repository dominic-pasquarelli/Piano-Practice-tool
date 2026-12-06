# Research: checking the app's fingerings and teaching choices

There was no teacher to review the seed data, so each item on the old "teacher review" list was checked against
published, freely readable sources instead. This page records what was checked, what the sources say, and what changed.

**How to read the verdicts**

- **Confirmed**: at least two independent sources give what the app does.
- **Variant**: sources differ among themselves, and the app follows one of them.
- **Changed**: sources agree on something else, so the app was corrected (each change has a unit test).
- **Unconfirmed**: no source could be opened, so the item is still a judgement call.

No official ABRSM, Trinity or RCM scale book could be opened online. The closest were publisher excerpts from
Alfred (Jane Mann's ABRSM-aligned *The Key to Scales and Arpeggios*; *Minor Scale Pro*), university class-piano
handouts, and long-standing reference sites. Sources are listed at the end of each section.

## 1. Scale fingerings

Code: `packages/fingering/src/scales.ts`. Tests: `packages/fingering/src/fingering.test.ts`
("checked against published fingerings").

### Major scales, one octave: confirmed

| Key | Right hand | Left hand | Verdict |
|---|---|---|---|
| C G D A E | 1 2 3 1 2 3 4 5 | 5 4 3 2 1 3 2 1 | Confirmed [1][4][6][12] |
| B | 1 2 3 1 2 3 4 5 | 4 3 2 1 4 3 2 1 | Confirmed [1][4][6][12] |
| F♯ / G♭ | 2 3 4 1 2 3 1 2 | 4 3 2 1 3 2 1 4 | Confirmed [1][4][5][6]; the left hand's top note varies (2, 3 or 4) |
| D♭ | 2 3 1 2 3 4 1 2 | 3 2 1 4 3 2 1 3 | Confirmed [1][4][5][6]; some end the left hand on 2 |
| A♭ | 3 4 1 2 3 1 2 3 | 3 2 1 4 3 2 1 3 | Confirmed [1][4][5][6] |
| E♭ | 3 1 2 3 4 1 2 3 | 3 2 1 4 3 2 1 3 | Confirmed [1][4][5][6] |
| B♭ | 4 1 2 3 1 2 3 4 | 3 2 1 4 3 2 1 3 | Confirmed [4][5][6][10]; [1] starts the right hand on 2, and [3] says 2, 3 or 4 are all used |
| F | 1 2 3 4 1 2 3 4 | 5 4 3 2 1 3 2 1 | Confirmed [1][4][6] |

### Harmonic minor scales, one octave: one change

| Key | Right hand | Left hand | Verdict |
|---|---|---|---|
| A E C G D | 1 2 3 1 2 3 4 5 | 5 4 3 2 1 3 2 1 | Confirmed [2][6][7][11] |
| B | 1 2 3 1 2 3 4 5 | 4 3 2 1 4 3 2 1 | Confirmed [2][6][9][11] |
| F♯ | 3 4 1 2 3 1 2 3 | 4 3 2 1 3 2 1 4 | Confirmed [2][5][8][11]; [2][11] start the right hand on 2 |
| C♯ | 3 4 1 2 3 1 2 3 | 3 2 1 4 3 2 1 3 | Confirmed [2][5][8][11] |
| G♯ | 3 4 1 2 3 1 2 3 | **3 2 1 4 3 2 1 3** | **Changed** left hand, from 3 2 1 3 2 1 4 3 (the natural-minor fingering). Harmonic: [2][5][8][10] |
| E♭ / D♯ | 3 1 2 3 4 1 2 3 | 2 1 4 3 2 1 3 2 | Confirmed [2][5][8][11] |
| B♭ | **4 1 2 3 1 2 3 4** | 2 1 3 2 1 4 3 2 | **Changed** right hand, from 2 1 2 3 1 2 3 4, to match B♭ major and [5][8][10]; [2][11] start on 2 |
| F | 1 2 3 4 1 2 3 4 | 5 4 3 2 1 3 2 1 | Confirmed [2][6][9][11] |

### Two octaves: rule made safer

The app builds two-octave fingerings from the one-octave tables. The middle tonic takes the finger that carries
the pattern on. Checked against published two-octave fingerings for C, B, F, B♭, E♭, F♯, A♭ and D♭ major and
C♯, F♯ and E♭ minor [1][6][8][9]: **confirmed**.

The rule broke for the old B♭ minor right hand: starting on finger 2 gave the middle B♭ finger 2 straight after
finger 3 on A. [8] gives 4 there. Besides the table change, the rule now checks the joins on both sides of the
middle tonic and uses the top note's finger when the first finger only works as a starting finger. A test plays
every scale in both tables, both hands, two octaves, and fails on any finger change that is neither the next
finger nor a thumb crossing.

Descending uses the same fingers in reverse: **confirmed** [3][10][14].

### Five-finger patterns: confirmed

Right hand 1 2 3 4 5 and left hand 5 4 3 2 1, going up [15][16][17].

### Sources

1. pianoscales.org/major.html: all major scales, one and two octaves.
2. pianoscales.org/minor-harmonic.html: all harmonic minor scales.
3. pianoscales.org/fingerings.html: B♭ starting fingers; descending is the reverse.
4. piano-keyboard-guide.com, one page per major key.
5. Robert T. Kelley, scale fingering chart: robertkelleyphd.com/home/scalfing.htm.
6. Commonwealth University (Mansfield), class-piano handout for new students (PDF): two-octave majors and white-key minors.
7. Ohio State University, MUS 2262.01 keyboard skills (PDF): two-octave A, E, D, G and C minor.
8. Alfred, *Minor Scale Pro, Book 2* (Bober, Kowalchyk, Lancaster, 2020), publisher excerpt: content.alfred.com/catpages/00-48643.pdf.
9. Jane Mann, *The Key to Scales and Arpeggios* (Alfred UK), publisher excerpts: content.alfred.com/catpages/00-20177UK.pdf and 00-20175UK.pdf.
10. Hoffman Academy blog: one page per minor key, and B♭ major.
11. Jade Bultitude, harmonic minor fingering chart (PDF). Used only where it agrees with others: two of its diagrams have copying errors.
12. Wikiversity, "Piano/How to read piano music and play scales using proper technique".
13. University of Miami (Burt), fourth-finger chart: background only.
14. oktav.com, F♯ major scale.
15. Alfred technique book excerpt, "Five Finger Exercise": content.alfred.com/catpages/00-105176.pdf.
16. Routledge, *The Keyboard* student appendix (PDF): finger numbers and five-finger patterns.
17. ledutu.com, "Finger numbers and first five-note shape".

Could not open: Baylor *Piano Basics* (403), an Indiana University fingering page (login), a Wheaton College PDF
(403), Musopen (403), an Evansville faculty page (404).

## 2. Chord and left-hand fingerings

Code: `packages/fingering/src/chords.ts`, and the left-hand patterns in `packages/curriculum/src/recipes.ts`.
Nothing here needed changing.

| Item | App | Verdict |
|---|---|---|
| Triads, right hand | root 1 3 5, first inversion 1 2 5, second inversion 1 3 5 | Confirmed by an exam board's printed fingering [LCME] and a method book [Kjos], with [Pianote][PGL][MasterPiano] |
| Triads, left hand | root 5 3 1, first inversion 5 3 1, second inversion 5 2 1 | Confirmed, same sources |
| Why 2 or 3 | the finger next to the 5 depends on whether that gap is a third or a fourth | Confirmed [Jonny] |
| Four-note chords | right hand 1 2 3 5, left hand 5 3 2 1 | Confirmed [Kjos WP653][Hear and Play][Jonny][pianochord] |
| Four-note, right hand: top two notes a second apart | 1 2 4 5 (e.g. E G B C) | Confirmed [MasterPiano][Piano-Play-It][Skoove] |
| Four-note, left hand: bottom two notes a second apart | 5 4 2 1 (e.g. B C E G) | **Variant**: [MasterPiano] agrees; [Skoove] uses 5 4 2 1 on a different inversion. No method book found |
| Left hand: root alone | finger 5 | Confirmed [Kjos waltz bass][Dummies] |
| Root and fifth | 5 1 | Confirmed [pianochord G5], and fits the left-hand triad 5 3 1 |
| Root and octave | 5 1 | Confirmed [Dummies][Yamaha][PGL]. Some players use 4 on a black lower note |
| Broken root, fifth, octave, fifth | 5 2 1 2 | Confirmed [Dummies] |
| Shells over ii–V–I | root with the seventh, then root with the third, alternating, inside one octave | Confirmed [Jonny, two lessons][Siskind][Richards][MacDonald]. Siskind and MacDonald also use the third an octave higher (a tenth): a stretch, so not used here |
| Shell fingers | root and seventh 5 1; root and third 3 1 | **Unconfirmed**: no source gives finger numbers. Sources put the thumb on the top note, which both shapes do; nothing names the finger on the root of the narrow shape |
| Minor ii–V–i | ends on i7 (iiø7 – V7 – i7) | **Variant**: an accepted ending [Open Music Theory][Jonny], but many jazz sources prefer a minor sixth (im6, im6/9) or im(maj7) [Keller][Jazz Piano Site][Jazzadvice]. They also often write the V as V7♭9 |

Possible later drills from this: the minor ii–V–i ending on im6, and a shells drill with tenths for larger hands.

### Sources

- LCME: London College of Music Examinations, *Piano 2026 Technical Work* (PDF), Grade 1 broken chords.
- Kjos: Kjos Music Press sample pages WP652 and WP653 (PDF).
- Pianote (Lisa Witt), "How to practice chord inversions".
- PGL: Piano Guide Lessons, "Fingering chords on piano".
- MasterPiano chord pages: D minor, C7, D7, Dm7♭5.
- Jonny: Piano With Jonny lessons on chord inversions, seventh chords, shell voicings, chord voicings and the minor 2-5-1.
- Hear and Play, "Ask Jermaine": chord fingering.
- pianochord.org: C7 and G5.
- Piano-Play-It: seventh chords.
- Skoove chord tool: Cmaj7 and D7.
- Dummies: *Piano For Dummies* (3rd ed., Adam Perlmutter), left-hand accompaniment patterns.
- Yamaha: Yamaha Hub (Jerry Kovarsky), "How to play octaves".
- Siskind: Jeremy Siskind, sample chapter "Three positions of the left hand" (PDF).
- MacDonald: Earl MacDonald, "Left hand shells".
- Richards: Tim Richards (MusicGurus), two-feel bass line shells.
- Keller: Bob Keller, Harvey Mudd College jazz slides (PDF).
- Open Music Theory 2e (Gotham et al., LibreTexts), "ii–V–I".
- Jazz Piano Site: minor II–V–I.
- Jazzadvice: the minor tonic.
- musicandhealth.co.uk: 1 2 4 as a faster alternative for a broken second inversion.

Could not open: Baylor *Piano Basics*, MuseScore "All About Piano", Super Simple Piano, a Learn Jazz Standards article, Open Music Theory on Pressbooks.
