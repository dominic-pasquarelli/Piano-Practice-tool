# 04 · Curriculum

Starting point: near beginner. End point: improvising with both hands in several keys.
Every stage follows the same loop: **shape in the hand → name → use it in a progression → use it freely**.

Content is data in `packages/curriculum`; this outline is the first draft of that data.
It should be reviewed by a piano teacher before much of it is built out.

## Stages

| # | Stage | New in the hands | New theory | Exit check |
| --- | --- | --- | --- | --- |
| 0 | Orientation | Finger numbers, curved hand, C position (five fingers on C to G), each hand | Key names, black-key groups, middle C, octaves | Find any named note; play C to G and back, each hand, labels off |
| 1 | Five-finger patterns | Major and minor five-finger patterns in C, G, D, A, F; hands separate, then together | Whole and half steps, major vs minor third | Any of the five keys at 60 bpm, both hands |
| 2 | Scales | One-octave major scales with thumb-under and cross-over | The major scale formula, scale degrees, key signatures | C, G, D, A, F major, hands separate, even tempo |
| 3 | Triads | Major, minor, diminished triads in root position; then inversions | Chord construction from scale degrees, chord quality | Name a triad → play it within two seconds, either hand |
| 4 | Chords in a key | The seven diatonic triads of a key | Roman numerals, tonic / subdominant / dominant function | Play I to vii° in C, G, F on request |
| 5 | Progressions | I–IV–V–I, I–V–vi–IV, vi–IV–I–V, ii–V–I using closest inversions | Voice leading, common tones | Each progression in three keys, tempo mode, no gaps |
| 6 | Two hands, two jobs | LH: root, root + fifth, shell, broken chord. RH: chord tones and five-finger melody on top | Chord tones vs passing tones | Hold a looping progression in LH while RH plays chord tones in time |
| 7 | Freestyle | Major and minor pentatonic over a progression; rhythm variation; call and response | Relative minor, pentatonic and blues scales | Two minutes of Jam mode with scale highlights off |
| 8 | Widening | Remaining keys, natural minor scales, seventh chords, two-octave scales | Circle of fifths, seventh-chord qualities | Skill map mostly "solid" across keys |

Stages overlap in practice: once stage 3 opens, sessions mix review from 1 and 2.

## Pieces

Each stage test, once passed, opens a few pieces that use what the stage taught (the Pieces screen). They are optional:
never in a session, never in a test, never a prerequisite. They stay open if a later refresh sends the stage back.
Each opens in Practice like a drill, with every hand it has: right, left, and hands together where both parts are written.

| After stage | Pieces | What they use |
| --- | --- | --- |
| 0 | Hot Cross Buns, Mary Had a Little Lamb | Finger numbers and the C position, each hand alone |
| 1 | Ode to Joy (theme), Lightly Row, Jingle Bells (chorus) | Five-finger patterns in C and G; a held left hand under the tune |
| 2 | Twinkle, Twinkle, Little Star (in D), Joy to the World | A key signature, a stretch out of position, the C major scale coming down |
| 3 | Au clair de la lune | Left-hand triads and inversions (C, G6, Dm6/4, G) under a tune that shifts position |
| 4 | Minuet in G major (Christian Petzold) | The G major scale, thumb under and fingers over; the key's own chords (G, C, D) |
| 5 | Minuet in G minor (Christian Petzold) | The minor five-finger pattern, the scale, I – IV – V – I (in B flat major, then home) |
| 6 | Musette in D major (anonymous) | Root and octave in the left hand (the drone); the scale |
| 8 | Minuet in A minor (anonymous); Sonatina in C major op. 36 no. 1, first movement (Muzio Clementi) | A minor: the harmonic minor scale, i – iv – V – i. Clementi: scales, left-hand broken chords, the key's chords, cut time (2/2) |

- **Stages 0 to 3: folk tunes and famous themes, set for this app** (labelled "arranged"): a left hand added, a key or
  note values changed so the stage's skills fit. The tune is public domain; the setting is ours.
- **From stage 4: real short pieces as written**, from public-domain or CC BY editions (so far all from the Mutopia
  Project's public-domain editions), fingering added. What is played differently is listed with each piece: ornaments
  and grace notes left out, repeats played once, a few bars of two voices in one hand played as one line, and any note
  moved to fit 49 keys. Still planned: Türk, Czerny, Gurlitt, Beyer, Schumann op. 68.
- **Learned** once played cleanly in Tempo mode at its marked tempo or faster on two different days (the owner's rule).
- **Licences:** public domain, or CC BY 3.0 / 4.0 with the credit and a link shown under "Sources and credits".
  `pieceProblems` refuses a CC BY piece without both.

Pieces are written as text in `packages/curriculum/src/pieceCatalog.ts`, one line per hand (the notation is in
`pieces.ts` and HANDOFF). A unit test checks every piece: each bar adds up, the hands are the same length, no key is held
by both hands at once, slurs and hairpins close, and the drills it says it uses exist and are learnt by its stage.
A real piece is brought in from its LilyPond source with `packages/lilypond` (`bin/ly2piece.ts`), which writes each hand
in the notation and lists what it changed.

## Fingering reference (seed data for `packages/fingering`)

Finger 1 is the thumb on both hands.

**One-octave major scales, ascending**

| Keys | Right hand | Left hand |
| --- | --- | --- |
| C, G, D, A, E | 1 2 3 1 2 3 4 5 | 5 4 3 2 1 3 2 1 |
| F | 1 2 3 4 1 2 3 4 | 5 4 3 2 1 3 2 1 |
| B | 1 2 3 1 2 3 4 5 | 4 3 2 1 4 3 2 1 |

Flat keys starting on a black key have their own patterns and are added in stage 8.

**Triads (three-note, close position)**

| Inversion | Right hand | Left hand |
| --- | --- | --- |
| Root position | 1 3 5 | 5 3 1 |
| First inversion | 1 2 5 | 5 3 1 |
| Second inversion | 1 3 5 | 5 2 1 |

These are the standard defaults. The fingering module treats them as defaults with per-exercise overrides,
because the best fingering for a chord depends on where the hand is coming from and going next.

## Mastery model

Each skill (for example `triad.minor.D.inv1.RH`) carries:

- **State**: new → learning → solid, and solid → stale after a period without review.
- **Evidence**: recent accuracy and, in tempo mode, timing spread.
- **Next due**: simple expanding intervals (1, 3, 7, 16 days), reset to 1 on a poor run.

The session builder picks due skills first, then one new skill whose prerequisites are solid.
