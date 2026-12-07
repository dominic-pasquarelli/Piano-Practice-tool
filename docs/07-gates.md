# 07 · Stage gates

**Goal:** you can only move on once a skill has stuck, not after copying lit keys for an afternoon. Things already learned keep getting checked, so they are not quietly forgotten.

**Status:** built, all five steps of the build order (section 8). The owner decided on the following, in December 2026.

- **Pass rule:** pass twice, on two different days.
- **Pass mark:** 90% in every section.
- **Send-back:** two strikes.
- **Sections:** memory, reading and listening.
- **Each section can be practised on its own.**
- **Individual practice and global practice** (see section 8).
- **Plenty of ways to practise at every stage,** so a long stay on one stage stays interesting.

A rule marked *Inference* is our own reasoning from the research, not something a source states.

## What the research says

Two research passes, done in December 2026. The full source list is at the end.

### How exam boards decide you are ready

- **Scales and chords are played from memory.** RCM, ABRSM, Trinity and AMEB all require it. The examiner picks the key and the hand from a published list.
- **Each level sets a minimum tempo.**
  - RCM Prep A: five-finger patterns at ♩=100, one note per beat.
  - ABRSM Grade 1: two notes per beat at ♩=60.
  - Trinity Grade 2: ♩=80.
- **Everyone also gets unseen music and listening tests.** Unseen music: 30 seconds to look at a short piece, then play it. Listening: clap back a rhythm, say major or minor, play back a short tune heard twice.
- **Marks are added up across sections.** You can pass overall with a weak section. No board makes you pass the earlier grades first, and none sends you back to one.
- **ABRSM has keys "graduate".** A key is tested hands separately at one grade and hands together at the next.

### What adult method books do

- **Every unit reviews earlier units.** This is true of Alfred and of Faber.
- **Alfred's tests are cumulative.** Alfred's Group Piano Book 2 puts a test after about every five units. Each test covers all the scales so far.
- **None publishes a pass mark.**

### What learning science says

- **Playing well right after practice does not prove you learned it.**
  - A test a day or more later is the better measure (Kantak & Winstein 2012; Soderstrom & Bjork 2015).
  - Pianists played fixed-order practice faster at first, but random-order practice faster two days later. They still believed fixed order was better.
  - Clarinettists showed the same pattern: random practice was ahead 24 hours later.
- **Testing yourself helps you remember.** Expecting a cumulative final test helps even more (Roediger & Karpicke 2006; Lawrence 2013, where about 20% of each exam was earlier material).
- **Mastery learning works.** The cycle is: test, fix what went wrong, then take a second version of the test.
  - Pass marks in the studies run from 80% (Bloom) to near-perfect (Keller).
  - A stricter mark helps more but costs more time (Kulik & Kulik 1987).
  - Repeating the check on spaced days does more than raising the mark for a single sitting (Rawson & Dunlosky 2011).
- **Relearning is quick.** Forgotten material comes back much faster than it was first learned. Spaced rechecks at 1 to 2 months keep skills for years (Bahrick 1993; Cepeda 2008).
- **Lit-key and falling-notes guides may make players lean on them.** No study has tested playing without the guide a day later, so this is unproven. Visual guides made learners depend on them, while a metronome click did not (Ronsse 2011).

## Proposed design

### 1. When a stage test opens

A stage's test opens once every skill in the stage's **test set** is solid.

- "Solid" already needs good runs on two different days (`SOLID_RUN`, see HANDOFF).
- Each stage's test set is listed with its drills, in `packages/curriculum/src/catalog.ts`. It comes from the exit checks in `04-curriculum.md`. For example, stage 1 uses C, G, D, A and F, with each hand and then both hands.
- Stage 8's exit check ("skill map mostly solid across keys") is not a test, so its set is *our inference*: harmonic minor up and down and i – iv – V – i in A, E and D minor (the boards' first minor keys); two-octave major scales in D, B♭ and E♭ (black-key flat keys, as the boards add around Grade 3); seventh chords and ii7 – V7 – Imaj7 in C, G and F; left-hand shells; four minor chords by ear; and every interval by ear. Stage 7 (freestyle) has no drills and no test.
- *Inference:* there is no minimum number of days per stage. No source supports one, and the rules below already spread a stage over several days.

### 2. What a test is

- **Mixed order.** About ten items, in random order, with keys and hands drawn at random from the test set.
- **No help while playing.** No lit keys, no waterfall and no note names. The metronome stays on.
- **First attempt counts.** You see the score at the end, not after each note.
- **Sections by condition:**
  - **From memory:** the app names a drill, a key and a hand.
  - **Reading:** play from the staff only: known drills, and unseen tunes from the sight-reading drills (every stage from 1; stage 2 includes A and D minor, stage 8 is in minor keys).
  - **Listening:** say major or minor by ear, play back a short tune heard twice, clap back a rhythm, name an interval, name a chord's kind, or name I, IV and V in a progression.
- **Tempo items** must be played at or above the stage's minimum tempo:

  | Stage | Minimum tempo | Based on |
  | --- | --- | --- |
  | 1 | ♩=100, one note per beat | RCM Prep A |
  | 2 | ♩=60, two notes per beat | ABRSM Grade 1 |
  | 3 | broken chords ♩=50, blocked chords ♩=100 | RCM Level 1 |

  Stages 4 to 6 and 8 test at ♩=60. Unseen tunes are played at ♩=60 in every stage's test, whatever the stage's
  tempo for known drills (owner's choice): a first sight of a tune is read slow and steady.

- **About a quarter of every test is earlier material.** It favours items that are weak or have not been checked for the longest time.

### 3. Passing

- **The pass mark is per section:** 90% of notes right, with no restarts. Each section must pass on its own. This is stricter than the exam boards on purpose.
- **A stage counts as passed after two passes on two different days.** Each attempt must come at least 20 hours after you last practised those items with lit keys.
- **A failed test is never a penalty.** You are shown the items that missed. Each becomes a short "refresh" drill, and you can retake the test from the next day.

### 4. Earlier material and being sent back

When earlier items fail, they get two strikes:

1. **First miss.** The missed items join your sessions as refresh drills.
2. **Second miss, on another day.** That earlier stage's test reopens. The current stage's test waits until it is passed again.
3. **While you are sent back,** the current stage stays open to practise. Only its test waits.

Why two strikes: a single bad day should not undo a stage. Mastery-learning studies found that stricter self-paced schemes made more students give up (Kulik 1990).

### 5. Keeping what was passed

- **Spot checks.** Each passed stage gets a short spot check of 3 or 4 items. They come about 1, 2 and then 4 months after passing, and then every 4 months.
  - *Inference:* these gaps come from Bahrick's 56-day gaps and Cepeda's ratio, rounded off. Evenly spaced gaps work as well as growing ones, so the exact numbers matter little.
- **Failing a spot check** sends you back under the two-strike rule.
- **The skills keep their own reviews too.** Each skill still has its 1, 3, 7 and 16-day reviews. Spot checks sit on top of those.

### 6. Where it shows

- **Skill map:** each stage shows its test. It is either "opens when…", "ready", "passed on…", or "retest needed".
- **Home:** a session offers "Take the stage 1 test" once it is ready, and spot checks once they are due.
- **Test screen:** shows one item at a time with no hints. At the end you get a score for each section, the items that missed, and when you can try again.
- **Stats:** shows tests passed and the date of each.

### 7. Ways to practise: individual and global

- **What you see and how you are timed are two separate choices.** Every drill can be practised in any combination:
  - **What you see:**
    - *Keys:* lit keys, waterfall, names and staff. This is guided practice.
    - *Staff only:* reading.
    - *Nothing:* from memory.
  - **Timing:** *Wait* or *Tempo*.
  - **Listening** drills train the listening section.
- **What counts as guided.** Only practice with lit keys counts as guided for the 20-hour rule. Reading, memory and listening practice never delay a test.
- **Individual practice** works on one stage or one skill.
  - It cycles through formats: lit keys, then staff only, then memory, then a tempo ladder, then mixed keys and hands. The point is that time spent on a stage feels varied, not repetitive.
- **Global practice** covers every stage whose test you have taken.
  - It picks the next item adaptively. Weak items come up more often: low recent accuracy, misses in tests or spot checks, and items not played for the longest time.
  - It keeps cycling through stages, drills, keys, hands and sections, so practice stays mixed. Research shows that mixing beats repeating one thing.
  - Areas that need work are named, for example "stage 2 scales, left hand, from memory".

### 8. Build plan (modules)

- **`packages/curriculum`:** each stage's test set, tempos and sections, as data.
- **A new `packages/gates`, pure functions:**
  - when a test opens;
  - building a test;
  - scoring it;
  - the pass rules;
  - the two-strike send-back;
  - the spot-check schedule.
- **`packages/progress`:** a store for test results, kept separate from skill records.
- **`packages/session`:** offers tests, spot checks and refresh drills. The next stage unlocks only once the stage's test has passed.
- **`apps/web`:** the test screen, plus the gate shown on the skill map and on Home.
- **Sight-reading items** are a new tune each time (`sightReading.ts`): four bars in the five-finger position,
  one hand, quarter and half notes in stage 1; 3/4 or 4/4 with eighth pairs, dotted halves and wider moves in stage
  2, in major keys and in A and D minor (the minor five-finger position, in the minor key signature). From stage 3 both
  hands, as the RCM's piano sight-reading tests grow: passed between the hands (stage 3, RCM Level 1), past the
  five-finger position (stage 4, Level 2), hands together over a held left hand (stage 5, Levels 3 and 4), eight bars with the left hand moving
  (stage 6, Level 5), one tune in three in the left hand under chord notes held in the right, and the same in minor
  keys (stage 8). From stage 2 tunes are marked forte and piano, legato and staccato, and from stage 4 also mezzo
  piano and mezzo forte, crescendo and diminuendo, and accents; tests draw the marks but do not judge them yet. They go only in the reading section. *Inference:* stages 1
  and 2 follow the boards' first-grade unseen tests in spirit (short, five-finger, hands separately); the later forms,
  lengths and keys are RCM's. The syllabus prints its note values as images, so the rhythms are our own order: the
  dotted quarter and eighth and 2/4 time from stage 3, quarter rests inside the tune from stage 4, ties over a bar
  line from stage 6, and 6/8 time, counted in two, in stage 8.
- **Clapping back** a two-bar rhythm on any key, after a bar's count-in (stages 1 and 2, in C only), marks the
  rhythm and not the speed: taps are stretched to the rhythm's length before they are compared.
- **Listening items** use three more drill kinds in `packages/curriculum` (`listening.ts`): say major or minor (a
  five-finger pattern and its chord, or a major or minor triad of the key); play back a tune of 3 to 5 notes
  in the five-finger position, heard twice after the key chord; and name chords heard twice in keyboard style
  (stage 5: I – IV – I or I – V – I, as RCM Level 5; stage 6: four chords from I, IV and V, our inference; both again
  with i, iv and V in minor keys in stage 8). Stages 1 to 6 also name intervals, adding them as RCM Levels 1 to 6
  do (3rds; 5th; 4th; octave; 6ths, then heard together; 2nds), named or played back from any key; stage 8 adds
  the 7ths and the tritone (Levels 7 and 8). Stage 5 names a chord's kind, major, minor or dominant 7th, heard
  once with its notes together (Level 5); stage 8 practises the four seventh chords it plays and names the
  five kinds of Levels 7 and 8 (with augmented and diminished 7th), played first on one root. A round
  (6 questions, 3 tunes, 6 cadences, 4 progressions, 8 intervals or 8 chords) is one run. Stages 1 to 6 and 8 have a listening section of 2
  items; stage 0 has none. In a test there
  are no marks until the end and one extra listen per question. Listening drills run on their own unlock line
  beside the playing drills.
- **Build order:**
  1. Split what you see from timing in Practice, and record guided practice.
  2. The gates logic and its data.
  3. The test screen, with the gate shown on the skill map and Home.
  4. Individual and global practice.
  5. Listening drills and the listening section.

## Sources

- **Exam boards:**
  - [RCM Piano Syllabus 2022](https://teacherportal.rcmusic.com/getattachment/57f3734d-97e5-4777-b67e-4b1111ee31a3/piano-syllabus-2022-edition.pdf)
  - [ABRSM Piano 2025–26](https://www.abrsm.org/sites/default/files/2024-06/Piano%202025%20&%202026%20Prac%20syllabus%2020240524_access.pdf)
  - [Trinity Piano from 2023](https://www.trinitycollege.com/resource?id=9079)
  - [UNI piano proficiency](https://music.uni.edu/sites/default/files/inline-uploads/piano_proficiency_requirements_level_1.pdf)
- **Methods:**
  - [Alfred Group Piano for Adults Book 2 lesson plans](https://images.alfred.com/pdf/Piano/AGPA2_Lesson_Plans_Complete.pdf)
  - [Faber Adult Piano Adventures](https://pianoadventures.com/piano-books/adult-piano-adventures/level-1/things-to-know/)
- **Mastery learning:**
  - [Bloom 1984](https://doi.org/10.3102/0013189X013006004)
  - [Kulik, Kulik & Bangert-Drowns 1990](https://doi.org/10.3102/00346543060002265)
  - [Kulik & Kulik 1987](https://doi.org/10.2190/FG7X-7Q9V-JX8M-RDJP)
  - [Slavin 1987, a critique](https://doi.org/10.3102/00346543057002175)
- **Performance versus learning:**
  - [Soderstrom & Bjork 2015](https://doi.org/10.1177/1745691615569000)
  - [Kantak & Winstein 2012](https://doi.org/10.1016/j.bbr.2011.11.028)
  - [Simon & Bjork 2001](https://doi.org/10.1037/0278-7393.27.4.907)
- **Retrieval and relearning:**
  - [Roediger & Karpicke 2006](https://doi.org/10.1111/j.1467-9280.2006.01693.x)
  - [Lawrence 2013](https://doi.org/10.1177/0098628312465858)
  - [Rawson & Dunlosky 2011](https://doi.org/10.1037/a0023956)
  - [Bahrick 1993](https://doi.org/10.1111/j.1467-9280.1993.tb00571.x)
  - [Cepeda 2008](https://doi.org/10.1111/j.1467-9280.2008.02209.x)
- **Music practice:**
  - [Stambaugh 2011](https://doi.org/10.1177/0022429410385945)
  - [Abushanab & Bishara 2013](https://doi.org/10.3758/s13421-013-0311-z)
  - [Simmons 2012](https://doi.org/10.1177/0022429411424798)
- **Guidance:**
  - [Ronsse et al. 2011](https://doi.org/10.1093/cercor/bhq209)
  - [AR piano review 2026](https://doi.org/10.3389/fpsyg.2026.1842929)
