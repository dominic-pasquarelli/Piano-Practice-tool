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
