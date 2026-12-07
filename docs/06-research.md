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
| Shells over ii–V–I | root with the seventh, then root with the third, alternating, inside one octave | Confirmed [Jonny, two lessons][Siskind][Richards][MacDonald]. Siskind and MacDonald also use the third an octave higher (a tenth): a stretch, so it has its own later drill (`lh.shell10.251`) |
| Shell fingers | root and seventh 5 1; root and third 3 1 | **Unconfirmed**: no source gives finger numbers. Sources put the thumb on the top note, which both shapes do; nothing names the finger on the root of the narrow shape |
| Minor ii–V–i | ends on i7 (iiø7 – V7 – i7) | **Variant**: an accepted ending [Open Music Theory][Jonny], but many jazz sources prefer a minor sixth (im6, im6/9) or im(maj7) [Keller][Jazz Piano Site][Jazzadvice]. They also often write the V as V7♭9 |

**Added** from this: the minor ii–V–i ending on im6 (`mprog6.251`, after the i7 ending) and shells with tenths (`lh.shell10.251`, after the plain shells). The V7♭9 is not used: the drills keep to chords the theory package can already name.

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

## 3. Theory facts and teaching choices

### Theory facts: all confirmed

| Item | App | Verdict |
|---|---|---|
| Octave numbers | Middle C is C4; B♯3 is the same key as C4 (the number follows the letter) | Confirmed [Wikipedia: scientific pitch][intmus] |
| Chords in minor | i, ii°, III, iv, V (major, from the raised 7th), VI, VII; iiø7 and V7 for sevenths | Confirmed [Wikipedia: Roman numerals][Puget Sound]. The app takes III, VI and VII from natural minor and V from the raised 7th, as sources do; existing tests check this |
| Minor key signatures | the relative major's signature; the raised 7th written as an accidental | Confirmed [Puget Sound][Wikipedia: C minor, C♯ minor][Berklee PULSE][Musicca] |

### Teaching choices

| Choice | Verdict | Notes |
|---|---|---|
| Naming intervals (listening drills, stages 1 to 6 and 8) | Confirmed, RCM Levels 1 to 8 | RCM Piano Syllabus, 2015 edition, Ear Tests: Level 1 minor and major 3rd; Level 2 adds the perfect 5th; Level 3 the perfect 4th; Level 4 the perfect octave; all "in melodic form (ascending and descending) once". Level 5 adds minor and major 6ths, "in melodic form (ascending or descending) followed by harmonic form"; Level 6 adds minor and major 2nds; Level 7 minor and major 7ths; Level 8 the "augmented 4th/diminished 5th". The app has no stage 7 drills, so Levels 7 and 8 are both in stage 8, one drill each. RCM's 2024 musicianship addendum gives the same lists for other instruments (it does not apply to piano, which follows the 2022 syllabus, not read here). The app takes the name, or the interval played back from any key (marked by size and direction): the keyboard's version of RCM's option to sing it |
| Sight-reading from stage 3 (drills `sight.divided` to `sight.mtogether`) | Forms, lengths and keys confirmed, RCM Levels 1 to 5; rhythms are our inference | RCM Piano Syllabus, 2015 edition, Sight Reading, Playing: Level 1 "a four-measure melody, written on the grand staff and divided between the hands" (C, G, F major; A minor); Level 2 the same, "Melodies may move beyond the five-finger position" (A and D minor too); Levels 3 and 4 "a four-measure passage, hands together" (C, G, D, F major; A, D, then E minor); Level 5 "a single musical excerpt comparable to Level 2 repertoire", eight measures, hands together, "major and minor keys, up to two sharps or flats"; Level 6 up to three. The time signatures and note values are printed as pictures that the text extraction did not read, so the rhythms the app adds by level are its own order: the dotted quarter and eighth and 2/4 time at level 3 (stage 3), quarter rests inside the tune from level 4 (stage 4), ties over a bar line from level 6 (stage 6), 6/8 at level 7 (stage 8). The app holds the key note or the fifth in the left hand under a right-hand tune at Levels 3 and 4 (stage 5), a simple form of "hands together"; from stage 6 the left hand moves in figures of the bar's chord, more when the tune moves less (our own rule), and carries the tune itself one time in three, under two chord notes held in the right hand (our own rule, after early pieces that give the left hand the tune) |
| Naming a chord's kind (listening drills, stages 5 and 8) | Stage 5 confirmed, RCM Level 5; stage 8's five kinds confirmed, RCM Levels 7 and 8; its seventh chords are our inference | RCM Piano Syllabus, 2015 edition, Ear Tests, Chords: "identify the quality of the following chords after the examiner has played the chord in solid/blocked form, close position once". Level 5: major and minor triads and the dominant 7th (major–minor 7th), root position. Level 6 adds the diminished 7th; Levels 7 and 8 add the augmented triad. The app plays them in root position with the root from E3 to D♯4. RCM never asks major 7th, minor 7th or half-diminished 7th chords by ear; the app's stage 8 practice drill names them because stage 8 plays them. Stage 8 also asks Levels 7 and 8's five kinds (major, minor, augmented, dominant 7th, diminished 7th) in its test, after drills that play each kind on one root. Level 6 alone (adding the diminished 7th without the augmented triad) has no stage of its own |
| Saying how a tune was played (listening drills `hear.touch1`, `hear.touch2` and `hear.touch3`, stages 2, 4 and 6) | Confirmed, ABRSM Initial, Grade 1 and Grade 2 | ABRSM Piano Practical Grades qualification specification, aural test D: Initial "a question about one feature of a piece played by the examiner ... dynamics (loud/quiet) or articulation (smooth/detached)"; Grade 1 "questions about two features ... dynamics (loud/quiet, or sudden/gradual changes); the second will be articulation (smooth/detached)". Grade 2 "The first will be one of the following: dynamics (loud/quiet, or sudden/gradual changes), articulation (smooth/detached); the second will be tempo (becoming slower/faster, or staying the same)". The tune, the multiple-choice answers, the key speeds and how much the tempo changes (steady for three notes, then evenly to 0.6 or 1/0.6 of the starting speed) are ours; ABRSM plays a piece and asks out loud |
| Hearing I, IV and V (listening drills, stages 5 and 6) | Stage 5 confirmed; stage 6 is our inference | An RCM examiner's answer for the Level 5 practical exam: "The candidate will identify the chord progression as I-IV-I ("one-four-one") or I-V-I ("one-five-one")", played twice in keyboard style with the bass rising from the tonic [RCM Ask an Examiner, 2020]. RCM's 2024 musicianship addendum (for instruments other than piano; its text was read in a later round) has I–IV–I or I–V–I at Level 5, adds minor i–iv–i and i–V–i at Level 6 and I–IV–V (i–iv–V) at Level 7, and names each chord of a four-chord progression only at Level 8 (I–IV–V–I, I–IV–V–vi, I–vi–IV–V, I–vi–IV–I, and minor versions). So the app's stage 6 version (four chords from I, IV and V, ending on I or V) comes earlier than RCM's, and its minor versions later (stage 8, against Level 6). The stage 8 minor versions (i, iv and V, V from harmonic minor) are our inference too: a practice resource suggests RCM Level 6 adds minor keys, not confirmed |
| Stage order: orientation, five-finger, scales, triads, chords in a key, progressions, left hand, sevenths and minor | Common | Matches *Alfred's Group Piano for Adults* closely; RCM and Faber also put five-finger patterns before scales. Methods bring in V7 earlier than stage 8, and mix in pieces and reading, which this app does not try to do. **Changed**: I – IV – V7 – I now comes in stage 5, after I – IV – V – I |
| Dynamics and touch in sight-reading from stage 2 (`sightMarks`, `judgeTouch`) | Confirmed that exam boards mark them from their first level; the details are ours | ABRSM Piano Practical Grades qualification specification, sight-reading parameters (cumulative by grade): Initial "legato phrases, staccato" and "f and p"; Grade 1 "slurs, accents", "mf and mp", "cresc. and dim. hairpins"; Grade 2 "pp". The app marks f and p, slurs and staccato from stage 2 (the owner's choice; stage 1 stays plain note reading), an echo of forte and piano and one half each legato and staccato; from stage 4 (the owner's choice) it adds Grade 1's mf and mp, hairpins and accents, the two dynamics at least two steps apart so the change can be heard; pp is left for later; the judging thresholds are our own |
| Touch drills (`touchMarks`: legato up and staccato down, forte up and piano down, accents in threes and fours, crescendo and diminuendo, on the five-finger pattern, the scale, broken chords and two octaves) | Our own design, not from a syllabus | The marks are the ones the reading tests bring in (the row above), placed at the same stages (2, then 4 for hairpins and the Grade 1 set), on shapes from earlier stages (broken chords from stage 6, two octaves from stage 8). A broken-chord bass is slurred chord by chord, since the hand moves between chords. Accenting the first of each group of notes in a scale is a common teaching exercise for evenness; the grouping, keys and placement are our choice |
| Key order C G D A F E B B♭ E♭ A♭ D♭ F♯ | Reasonable | Close to the circle of fifths and to fingering groups (C G D A E share one fingering). ABRSM and RCM bring in F, B♭ and E♭ a little earlier. No order is wrong |
| Minor key order A D E G B C F♯ F C♯ B♭ G♯ E♭ (owner's choice) | Follows the boards | The boards' first minor keys are A and D minor, then E minor; after those, by the number of sharps or flats. Minor drills started in C minor before |
| Right hand, then left, then both | Common | Exam boards set a key hands separately one grade and hands together the next. Both hands is offered from stage 1 here; the unlock rules ask for one hand first |
| Minor from the parallel major (lower the third) | Common | Standard for five-finger patterns. Exam boards pair relative keys for signatures; the app teaches signatures through the staff |
| Harmonic minor first | Common for harmony work | Exam boards start with natural minor for scales; Alfred uses harmonic for chords of the key |
| Stage 0 drills | Common | Finger numbers, finding notes and octaves are all first-lesson topics. The jumbled note order (C G E A D F B) is not from any source, but stops counting up from C. **Changed**: each step now says where the note is among the black keys ("just left of the two black keys"), the way sources teach it |
| Minor progressions and scales | Common | i–VI–III–VII and i–VII–VI–VII are named pop progressions; i–iv–V–i is the classical cadence. **Changed**: pentatonic and blues have the minor seventh, which clashes with the major V. Over a chord from outside the key, the Jam lights now swap the altered note in (B for B♭ over G in C minor), as teachers advise |
| Call and response | Consistent with teaching | Echo first, then answer; few notes; chord tones on the beat. Sources stress rhythm over exact pitches when answering. **Changed**: Answer now also compares the answer's rhythm with the call's and counts both out when they differ |
| Mastery: 90% accuracy, three runs in a row | 90% is typical of mastery learning | Research suggests that success on separate days predicts retention better than three runs in one sitting. **Changed**: solid now needs the last three good runs to fall on at least two days |
| Reviews after 1, 3, 7, 16 days | Spacing is well supported | No study supports these exact numbers, and growing gaps are not clearly better than equal ones. They are a reasonable default. **Changed**: a solid skill used to go stale after 14 days even while waiting for its 16-day review; it now goes stale only when its review is a week overdue (and never before 14 days) |

### Open questions (decisions, not facts)

Both were decided by the owner:

- Should "solid" need a good run on a second day, as the spacing research suggests? **Yes.** It slows the first unlocks by a day.
- Should seventh chords (V7 at least) come in earlier, as methods do? **Yes, V7 in stage 5**, in I – IV – V7 – I. The four-note seventh chords of the key stay in stage 8.

### Sources

- Wikipedia: Scientific pitch notation; C (musical note); Roman numeral analysis; Harmonic minor scale; ii–V–I progression; C minor; C-sharp minor; Mastery learning.
- intmus: *Introduction to Music Theory* (intmus.github.io), "Labeling pitches".
- Puget Sound: University of Puget Sound, *Music Theory for the 21st-Century Classroom*: diatonic chords in minor; minor key signatures; i–VII–VI–VII.
- Berklee PULSE: C♯ harmonic minor. Musicca: C harmonic minor. Hoffman Academy: C minor scale.
- ABRSM Piano Syllabus 2025–2026 (PDF); RCM Piano Syllabus 2022 (PDF), read with the Color In My Piano technical chart.
- *Alfred's Group Piano for Adults, Book 1*, table of contents (PDF); Alfred scales sample pages (PDF); Faber Piano Adventures; Color In My Piano (circle-of-fifths order); Commonwealth University class-piano handout.
- Dummies: left-hand patterns, inversions, finding C. MusicRadar: white keys. flowkey and *Fundamentals of Piano Practice*: hands separately. ArtistWorks and a teacher's blog: parallel minor five-finger patterns. Telesco, "Rethinking the Teaching of Minor Scales and Keys", *Journal of Music Theory Pedagogy* 15 (2001).
- Open Music Theory 2e: four-chord schemas. Hooktheory: minor chord progressions. Pianote and PianoGroove: pentatonic and blues over minor. Dummies: the raised 7th over V7.
- Alfred blog (Matt Turner), MakeMusic (Sara Marino), *Berklee Today* (chord-tone soloing), Piano With Jonny: teaching improvisation.
- RCM teacher portal, Ask an Examiner: "Naming chord progressions" (2020). RCM Musicianship Addendum, effective September 2024 (PDF, text extracted with pdftotext; applies to instruments other than piano). RCM Piano Syllabus, 2015 edition (PDF), Ear Tests, Levels 1 to 8.
- Learning research: Wiseheart et al. 2017 (PMC5553926); Soderstrom and Bjork 2015; Dunlosky et al. on successive relearning (University of New Hampshire PDF); Karpicke and Roediger 2007; UT Austin Center for Music Learning, practice tips; the Learning Scientists blog.

Could not open: Baylor *Piano Basics*, Robert Estrin's pages, the Kang et al. 2014 abstract, Rawson 2018.

## 4. Arpeggio fingerings

Code: `packages/fingering/src/arpeggios.ts` (`arpeggioFingering`). Tests: `packages/fingering/src/fingering.test.ts`
("arpeggios"), which checks every row below, one and two octaves, both hands. Drills: `arp.major`, `arp.minor` (stage
4) and `arp2.major`, `arp2.minor` (stage 8), recipe kind `arpeggio`.

Root position, ascending, given root, third, fifth, root. Coming down, the same fingers in reverse (confirmed: LCME
prints it at Grade 1; Kelley says every octave is fingered alike). Seven readable sources give finger numbers; every
row has at least three. One octave is printed directly only for C major, A minor and B♭ major; the other one-octave
rows are the first octave of the two-octave fingering, ending on the finger the sources use on the top note.

### Major, one octave

| Key | Right hand | Left hand | Verdict |
|---|---|---|---|
| C G F | 1 2 3 5 | 5 4 2 1 | **Variant** (left hand): 5 4 2 1 in [1][3][4][6][7][8] and LCME [2] at some grades; 5 3 2 1 in [5] and LCME at most grades. The app uses 5 4 2 1, which most sources print, including the ABRSM-aligned [8] |
| D A E B | 1 2 3 5 | 5 3 2 1 | Confirmed [1]–[6] |
| F♯ / G♭ | 1 2 3 5 | 5 3 2 1 | Confirmed [1][2][3][4][6]. All black keys, so the thumbs play black keys |
| D♭, A♭, E♭ | 2 1 2 4 | 2 1 4 2 | Confirmed [1][2][4]. [5][6] start the right hand on 4; [3] starts both hands on 3 for hands together |
| B♭ | 2 1 2 4 | 3 2 1 3 | **Variant**: the right hand starts on 2 in [1][2][4][8], on 4 in [5][6][7], on 3 in [3]; the left hand 3 2 1 3 in [1][3][5][6][7][8], 2 1 4 2 in LCME Grade 4 and [4] |

### Minor, one octave

| Key | Right hand | Left hand | Verdict |
|---|---|---|---|
| A E D B G C F | 1 2 3 5 | 5 4 2 1 | Confirmed [1]–[5]. [5] notes that some books use 3; LCME uses 5 3 2 1 at a few grades |
| E♭ / D♯ | 1 2 3 5 | 5 4 2 1 | Confirmed [1]–[4]. All black keys, so the thumbs play black keys |
| C♯, F♯, G♯ | 2 1 2 4 | 2 1 4 2 | Confirmed [1][2][4]. [3] starts both hands on 3 for hands together |
| B♭ | 2 3 1 2 | 3 2 1 3 | Confirmed [1]–[4]. Both thumbs on F |

### Two octaves: confirmed

The pattern repeats every three notes, and 5 is used only at the start, the top or a turning point [1], so two octaves
are not two one-octave fingerings joined. The middle root takes the thumb where the top note takes 5 (C major: right
hand 1 2 3 1 2 3 5), else the top note's finger (D♭ major: 2 1 2 4 1 2 4; B♭ minor: 2 3 1 2 3 1 2). The left hand
carries on from its top finger (5 4 2 1 4 2 1; 2 1 4 2 1 4 2; 3 2 1 3 2 1 3). Every source prints or implies these
[1]–[7]. The only differences are on B♭'s top note (LCME and [4]: left hand 3 2 1 3 2 1 2; [3]: B♭ minor right hand
… 3 1 3); the app keeps the repeating pattern.

The thumb stays on white keys, except in F♯ major and E♭ minor, which have none (tested). In D♭, E♭, A♭ major and C♯,
F♯, G♯ minor the thumb plays the white note and fingers 2 and 4 the black root and fifth.

### Sources

1. Robert T. Kelley, "Arpeggio Fingering Chart", robertkelleyphd.com/home/arpfing.htm. All 24 keys, and the rules above.
2. LCME (London College of Music Examinations), *Piano Technical Work, Grades 1–8* (PDF), lcme.uwl.ac.uk. Every key in notation; its grades differ on the third finger and B♭'s left hand, which suggests either is accepted.
3. Music4VIP (an EU project for visually impaired musicians), piano tutorials 14 to 16, old.music4vip.eu.
4. Joy Morin, Color In My Piano, "Scale & Arpeggio Fingerings for Piano (2 Octaves)" (PDF), colorinmypiano.com.
5. Commonwealth University (Mansfield), class-piano handout for new students (PDF), commonwealthu.edu (source 6 in section 1).
6. Utah Valley University, *Group Piano 1 Proficiency Exam Packet*, Appendix A (majors only, PDF), uvu.edu.
7. Gayle Kowalchyk and E. L. Lancaster, *Daily Warm-Ups* (Alfred), publisher excerpts: Set 3 (B♭ major, one octave) and Set 5 (C major, two octaves, 5 4 2 1 with 3 as the alternative), content.alfred.com.
8. Paul Harris, *Improve your scales!* (Faber, for the ABRSM syllabus), publisher excerpts (fragments), content.alfred.com.
9. Jane Mann, *The Key to Scales and Arpeggios* (Alfred UK), contents pages: the keys grouped by fingering, matching the groups above.

Could not open: Baylor *Piano Basics* and the Kjos chart (403), the MTNA/Rice poster and Evansville's chart (404),
Hoffman Academy (video only), Melanie Spanswick's PDF (429). No ABRSM or Trinity scale book sample was found.

## What is still unconfirmed

- Arpeggios: which of the printed variants to accept as also right (C, G, F major left hand 5 3 2 1; a black-key root
  started on 3 or 4; B♭'s left hand). The app shows one fingering and does not judge fingers, so this matters only for
  what is shown.
- Shell fingering 3 1 for root and third (no source gives finger numbers for shells).
- The left-hand rule for four-note chords with a second at the bottom (two sources disagree).
- Whether the review intervals and the mastery numbers (three runs at 90%, on two days) are the best ones (no study fixes them).
- How close an answer's rhythm has to be to count as the call's (a quarter of a beat is a choice, not from a source).
- The stage 6 listening drill (four chords from I, IV and V): RCM's addendum for other instruments asks for four chords only at Level 8. The 2022 piano syllabus's own ear tests were not read.
- Everything about sound and feel on a real keyboard: these need playing, not reading.
