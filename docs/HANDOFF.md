# Handoff: current state and next steps

Read this first when picking the project up. It reflects the code on branch
`claude/affectionate-johnson-t7g8kf`.

## What exists and works

| Area | State |
| --- | --- |
| `packages/theory` | Note spelling, 6 scale types (major, natural and harmonic minor, both pentatonics, blues), 12 chord qualities (including the minor sixth, `m6`), diatonic triads and sevenths with Roman numerals (`Imaj7`, `ii7`, `V7`, `viiø7`), chord recognition, close and closest (voice-led) voicings, optionally limited to a pitch range. Key signatures (`keySignature`, `writtenAccidental`; minor scales use the relative major's). `chordFromNumeral` follows the numeral's case, so `V` in a minor key is major. `keyLandmark` says where a note sits among the black keys; `spokenNoteName` names notes in words for screen readers. Intervals up to the octave (`interval.ts`: `INTERVALS`, `intervalOf`, `intervalAbove` spelled by the interval, so a minor 3rd above E♭ is G♭; `intervalsText`). Tested. |
| `packages/fingering` | One-octave major and harmonic minor scale fingerings for all 12 tonics and both hands, two-octave fingerings built from them (`twoOctaveFingering`, which checks the joins with `ascendingStepOk`), five-finger and triad defaults, a four-note chord rule, `motionBetween` (hold / move / lift / place, thumb-under, cross-over, shift). Checked against published fingerings (`docs/06-research.md`). Tested. |
| `packages/exercise-engine` | `DrillRun` state machine: wait and tempo modes, count-in, early/late windows, looping on the beat, looping a range of steps, tempo changes mid-run without losing the playhead, and a timing correction (`offsetMs`). `rampTempo` for auto tempo-up. `LoopClock` for Jam. `TapTest` and `estimateOffset` for the latency test. `echoScore` for call and response; `rhythmScore` and `countRhythm` for the rhythm of an answer. `LookAhead`, `beatsIn` and `clicksIn` for scheduling sound ahead; all three clocks give `timeAt` and `clickAt`. Time is passed in; no DOM. Tested. |
| `packages/curriculum` | 16 recipe kinds, 64 drill templates in 8 stages (0 to 6 and 8), `expand(template, key, hand, { variant })` for 12 keys (or the drill's own `keys`: `keysOf`, `keyFor`) and L / R / Both. Five of the kinds are **listening** drills (`hearQuality`, `playBack`, `hearChords`, `clapBack`, `hearInterval`; questions built in `listening.ts`), and one is **sight-reading** (`sightRead`; tunes built in `sightReading.ts` from `variant`). Seeded random helpers in `random.ts` (`seeded`, `shuffle`, `pick`, `freshSeed`). Every exercise carries its key signature. Unlock graph (`prerequisites`, `SKILL_ORDER`). **`GATES`**: each stage's test set (drill, keys, hands, sections), stages 0 to 6 and 8. 8 Jam progressions (5 major, 3 minor) with `expandJam`, `chordScaleTones` and `makePhrase` for call and response. Tested for every combination. |
| `packages/gates` | **New.** Stage tests, pure. `rules.ts`: when a test opens (`gateStatus`), scoring by section (`scoreItems`), what a result changes (`applyResult`: passes, strikes, send-back, spot checks, refresh items). `build.ts`: a test or spot check from a stage's test set, with about a quarter earlier material picked by need. `mix.ts`: individual (one stage) and global practice mixes, and `weakAreas`. `words.ts`: status in plain words. `GateStore` saves under `ppt.gates.v1`. Tested. |
| `packages/session` | `planSession` builds today's session (`skip` leaves out skills already played; `planMore` plans more for Keep going); `buildSkillMap` gives each skill's state (locked / open / learning / solid / stale). New skills of a stage wait until the stage before it has passed its test (`stageOpen`), and up to 2 refresh items (missed test items, in the same condition) go in each session. Tested. |
| `packages/progress` | Per-skill record and mastery in localStorage, plus a review schedule (1, 3, 7, 16 days; back to 1 day after a poor run). Solid needs the last three whole runs at 90% or better, played on at least two different days. A solid skill goes stale after 14 days unplayed. Part practice is kept separately. Attempts with lit keys set `lastGuided`. **Practice log** (`ppt.practice.v1`): time played per day and area (a gap over 30 s is not counted), runs, good runs, and per-skill accuracy by what was shown; streaks (a day counts from 1 minute), the calendar, comparisons, the Stats series (`weeklySeries`, `skillProgress`) and personal bests (`personalBests`, `MILESTONE_HOURS`). `JamStatsStore` for Jam. Tested. |
| `packages/input` | Web MIDI (hot-plug), computer keyboard, pointer; merged into one `NoteSource`. Tells a refused MIDI permission (`denied`) from MIDI that cannot start (`unavailable`). **New:** `range.ts` (keyboard sizes, `followNote`, `fitNotes`, `viewRange`) and `controls.ts` (`parseMidi`, `ControlRouter`: MIDI buttons, pads and pedals to actions, drum channel). Tested. |
| `packages/audio` | `AudioEngine` with two voices behind `Instrument`: a recorded piano (`SampledPiano`, CC0 `UPRIGHT_KW`) and `SynthPiano`. Voices for Jam chords (`backing`) and for call phrases and listening questions (`call`), metronome click, mute, levels. Notes and clicks can be given a start time on the audio clock (`Voices`, `ClockSync`, `audio.timeAt`). The sampler, `Voices` and `ClockSync` are unit tested; the engine itself is not. |
| `packages/ui` | `Keyboard` (keys outside the player's keyboard drawn striped, `playable`), `Waterfall`, `Staff` (with `meter`: time signature, bar lines, whole / dotted / eighth notes, eighth pairs beamed; helpers in `rhythm.ts`), `HandDiagram`, `SessionList`, `SkillMap`, `PracticeCalendar`, `TrendChart`, `StatTile`, `KeepCase` (keeps lowercase chord numerals as written in uppercased text; `caseRuns`), `toneMarks`, `keyNamer`, `describeStaff`, design tokens with light / dark / auto and AA-contrast "ink" colours. |
| `apps/web` | Seven screens plus the test screen: **Home** (today's session, stage tests, practice time), **Practice** (what you see: Keys / Staff / Memory, apart from timing: Wait / Tempo; loop a part, Speed up; listening drills; individual and global practice mixes), **Skill map** (with each stage's test), **Explore**, **Jam**, **Stats** (improvement over 12, 26 or 52 weeks) and **Settings** (sound, theme, daily goal, MIDI status, keyboard size, buttons on your keyboard, shortcuts, latency test). The **stage test** screen runs tests and spot checks. Usable from the keyboard alone, checked with axe-core in both themes. |
| `apps/desktop` | Electron main process that loads the web build and grants MIDI permission. electron-builder makes installers (NSIS, DMG, AppImage) with the app icon; `smoke.cjs` launches the packaged app and checks it. |

## Decisions made with the owner

- **Session size**: top up to about 5 items. Order: due reviews (most overdue first, at most 4), one new skill whose prerequisites are solid, skills still being learned, then extra new skills, then solid skills by due date.
- **Unlock order**: hands right → left → both; keys C G D A F E B B♭ E♭ A♭ D♭ F♯; each skill unlocks when the one before it is solid. Drills in minor keys go A D E G B C F♯ F D♭ B♭ A♭ E♭ minor instead (`MINOR_KEY_ORDER`; D♭ and A♭ are C♯ and G♯ minor): the exam boards' first minor keys, then by sharps and flats. Stage 1's minor five-finger pattern keeps the major order, as it is learned beside the major one. Drills can name other prerequisites with `requires`.
- **Jam**: the app plays the chords (bass note in C2 to B2, triad in C3 to B3).
- **Minor scales**: harmonic minor first. In D♭ and A♭ the drills use C♯ and G♯ minor. Minor jams follow the same rule.
- **Looping a part** is saved as practice, at a lower weight. It does not count towards solid.
- **Speed up** stays Tempo-mode-with-Loop only, and the skill map's minor drills stay in the major key columns.
- **Hardware** has not been tried yet. Ask the owner what they observe before debugging any of it. Meanwhile the owner asked for work that needs no hardware, and for everything to stay independent of the controller.
- **Piano sound**: a recorded piano with an open licence, keeping the synth as an option.
- **Jam results** are statistics on the Jam screen only. They never feed sessions, the skill map or reviews.
- **No teacher review.** The teaching material was checked against published sources (`docs/06-research.md`).
- **Solid needs a second day.** At least one of the last three good runs has to be on another day.
- **V7 in stage 5.** I – IV – V7 – I comes straight after I – IV – V – I.
- **Stage gates** (the owner's aim: actually learn, not mimic or rush; full design in `docs/07-gates.md`):
  - Open-ended, but each stage has a test before the next stage's new skills open.
  - **Pass rule:** pass twice, on two different days. Plenty of ways to practise meanwhile, so a long stay on one stage is not dull.
  - **Pass mark:** 90% in every section.
  - **Sections:** from memory, reading (staff only) and listening. Each can be practised on its own.
  - **Earlier stages are in every test.** Missing a stage's items on two different days sends you back to retake that stage's test ("two strikes").
  - **Individual and global practice.** Individual: one stage's skills. Global: everything from stages whose test you have taken, homing in on weak items while cycling through many.
- **Reward time, not a plan.** A session lasts as long as the player keeps going (Keep going adds drills not yet played), and time played counts towards the streak, the calendar and the comparisons wherever it is played.
- **Personal bests, quiet and factual**: best day, best week, longest streak and milestones of hours, marked when they happen. No points or badges, which can reward grinding over learning.
- **Stage 8 has a test** like the other stages (memory, reading, listening; two passes on two days; spot checks), so the minor-key work is kept.
- **Listening in stages 5, 6 and 8**: name I, IV and V (stages 5 and 6), and i, iv and V in minor keys (stage 8).
- **Major test keys stay C, G and F** in stages 3 to 6, though reaching F passes through D and A (2 more skills a drill, in keys played in stages 1 and 2).
- **Chord listening keeps its order**: four chords in stage 6 and the minor cadences in stage 8, with the minor progressions, though RCM's lists for other instruments put minor cadences at Level 6 and four chords at Level 8.
- **Intervals by ear** in stages 1 to 6, one drill a stage, adding intervals as the RCM's piano ear tests do from Level 1 to Level 6, and in each stage's test.
- **Sight-reading in minor** in stage 2: A and D minor tunes are in the stage 2 test.
- **Minor drills start in A minor**, so stage 8's test (A, E and D minor) needs no minor keys it does not name. Before, they started in C minor (three flats), and reaching E minor meant C, G, D, A and F minor first.
- **Defaults chosen while the owner was away** (ask whether they suit):
  - Keyboard wider than the drills: the on-screen keyboard widens to match. Narrower: the keys it lacks are striped, with a hint naming the octave button to press.
  - Keyboard size: picked from a list, or found by playing the lowest and highest key ("Find my keyboard").
  - Assignable actions: start / stop / again, next drill, loop, slower and faster, with computer keys Space, N, L, − and +.
  - Channel 10 (drum pads) plays nothing unless a pad is given an action; a switch in Settings makes pads play notes.

## How the newer pieces behave

The older entries (key signatures, staff paging, timing correction, part practice, recall, minor progressions, key labels, Jam stats, keyboard navigation, recorded piano, packaging, accessibility, call and response, two days to solid, look-ahead scheduling) are unchanged; see the git history of this file for them, or the code comments.

- **What you see, apart from timing.** Practice has **See: Keys / Staff / Memory** and **Timing: Wait / Tempo**, each saved (`ppt.see`, `ppt.mode`). Only Keys counts as guided: it sets `lastGuided`, and a stage test waits 20 hours after guided practice of its test set (`GUIDED_WAIT_MS`). Every run is logged with what was shown (`see`).
- **Sight-reading** (`sight.five` in stage 1, `sight.rhythm` and `sight.minor` in stage 2; right or left hand). Every run is a new tune in the five-finger position, shown on the staff only (Keys and Memory are disabled), with a time signature and bar lines. "Again, a new tune" and "New tune" draw another; Restart plays the same one again. Level 1: four bars of 4/4 in quarter and half notes, by steps and thirds, from the key note back to it. Level 2: 4/4 or 3/4, adding eighth-note pairs and dotted half notes, moves up to a fifth, repeated notes, starting on any note of the key chord. Minor tunes (`sightRead` with `mode: 'minor'`) are level 2 in the minor five-finger position (the first five notes of harmonic minor, so no raised seventh), in the minor key signature; like every minor drill they start in A and D minor, the keys the exam boards add at their first grade. At most 16 notes, so a tune fits one page. Progress is per skill (drill, key, hand), so three good tunes on two days make it solid. In a stage test a sight-reading item is an unseen tune, built from the test's start time and the item number so a resumed test shows the same tune; mixes always play it from the staff. Sight-reading drills run on their own unlock line, like listening.
- **Practice time.** Time is counted while notes are played in Practice, Jam or Explore, with gaps over 30 s left out. A day counts towards the streak from 1 minute. Home shows the streak, today against the daily goal (Settings, `ppt.dailyGoal`, 0 = no goal) and yesterday, the last 7 days against the 7 before, and a calendar of recent weeks; a streak pill sits in the header.
- **Keep going.** A session has no set length. After its last drill (and on Home's session summary) **Keep going** adds more drills to the same session (`useKeepGoing`, `planMore`): planned like today's session, leaving out what it has already played, coming round to the same skills only when nothing else is open. The summary counts every drill played and the time played while the session ran (`playedBefore`, from the practice log).
- **Personal bests** (`records.ts`, `PersonalBests.tsx`). All time: best day, best week (by the player's first weekday), longest streak, time in all, and milestones at 1, 5, 10, 25, 50, 100, 250, 500 and 1000 hours. A record is marked on the day it is set, and only once there is an earlier one to beat. Home's practice-time card says what today set ("New today: best day (45 min) · 1 hour in all") and how far the next milestone is; Stats has a Personal bests card with the milestones.
- **Stats.** Week by week: time, accuracy and skills solid; how each skill has come along; and where the time went. Over 12, 26 or 52 weeks (`ppt.statsWeeks`). Every chart has the same numbers as a table.
- **Stage tests** (`packages/gates`; numbers in `rules.ts`):
  - A test opens when every skill in the stage's test set is solid. One attempt a day.
  - About 10 items in mixed order, a quarter from earlier stages, chosen by need (missed, weak, or longest unchecked). No lit keys, no waterfall, no note names; first attempt counts; the score comes at the end.
  - Each section passes at 90% on its own. Two passes on different days pass the stage. The next stage's new skills open from the first time a stage is passed.
  - Spot checks of 4 items come 30, 60 and then every 120 days after passing. A missed spot check comes back the next day.
  - A missed item of a stage (in its spot check or in a later stage's test) is a strike, one a day at most. Two strikes send that stage back: its test must be passed twice again, and later stages' tests wait for it. A clean set of a stage's items clears its strikes.
  - Missed items go on a **refresh** list and into sessions (up to 2 each) in the same condition, until played at 90% or better.
  - An unfinished test is kept (`ppt.test`) and can be resumed.
- **Practice mixes** (`mix.ts`): 8 items, rotating the way they are played (staff or memory or keys, wait or tempo), interleaved so the same drill is not twice in a row. Each item says why it is there (missed, weak, not played for a while, variety). Individual practice picks a stage (`ppt.mixStage`); global covers every stage whose test was taken. The mix screen lists up to 3 weakest areas under "Needs work".
- **Listening.**
  - **Major or minor?** A five-finger pattern and its chord (stage 1), or a triad of the key (stage 3: I, IV, V major; ii, iii, vi minor; never the same chord twice running). A round is 6 questions.
  - **Which chords?** I, IV and V in keyboard style: the root in the bass, rising from the tonic (G2 to F♯3) to IV and V, and three upper notes moving as little as they can from I in root position from C4. Each chord lasts 2 beats; the progression is played twice. Stage 5 (`hear.cadence`): I – IV – I or I – V – I, name the middle chord, 6 per round (as many IVs as Vs), as RCM Level 5 does. Stage 6 (`hear.chords4`): four chords from I, IV and V, starting on I, never the same twice running, ending on I or V; the player names the last three, 4 per round. Stage 8 has both again in minor keys (`hear.mcadence`, `hear.mchords4`, recipe `mode: 'minor'`): i, iv and V in the key's parallel minor, V taken from harmonic minor as in the minor progressions (D♭ is heard as C♯ minor, with G♯ for V). The answer is given with buttons (I, IV, V or i, iv, V), filling slots in order; each chord named right is a mark. After a miss the slot shows the wrong numeral struck through and the right one, with a tip for the mode.
  - **Which interval?** (`hear.int1` to `hear.int6`, one in each of stages 1 to 6; recipe `hearInterval`). Two notes, one after the other, going up or down; from stage 5 then both together. The player names the interval with buttons, smallest first. Stage by stage, as the RCM's piano ear tests from Level 1 to Level 6: minor and major 3rds; + perfect 5th; + perfect 4th; + octave; + minor and major 6ths, heard together too; + minor and major 2nds. 8 questions a round, each interval about as often as the others and as many up as down, so always giving one answer scores no better than chance. The lower note is new each time, from F3 to E4, spelled with plain names (no E♯, C♭ or double sharps) and the upper note spelled by the interval. After an answer in practice, the right button is outlined green and a wrong one struck through, the tip ties the interval to the scale (a major 3rd is do to mi), and the two notes light up on the keys, named as the question spells them. Like clapping, each drill exists in C only (`keys: ['C']`): an interval sounds the same from any note.
  - **Clap it back** (`clap.1` in stage 1, `clap.2` in stage 2). A bar of metronome clicks counts in, then a two-bar rhythm plays on middle C, using sight-reading's bar rhythms (level 1: quarter and half notes; level 2: 4/4 or 3/4 with eighth pairs and dotted halves), always with notes of more than one length. The player taps it back on any key; 4 rhythms a round. The taps are stretched to the rhythm's length, first note to last (`tapBeats`), so the rhythm is marked and the tempo is not; each note within a quarter of a beat (`RHYTHM_TOLERANCE`) counts. Feedback counts both bar by bar: "It went 1 2 & 3 | 1; you tapped 1 2 3 4 | 1" (`countBars`). The drill exists in C only (`keys: ['C']`), since a rhythm is the same in every key: one skill, one cell on the skill map, and the key picker falls back to C.
  - **Play it back.** The key chord, then a tune of 3, 4 or 5 notes played twice, at 80 bpm (`EAR_BPM`). The tune starts on the tonic, moves by step or third within the five-finger position and ends on a chord tone. It is marked by pitch class in order (`echoScore`), so octave and timing are not judged. A round is 3 tunes.
  - In practice each answer is marked straight away; after a missed tune its keys light with their fingers. A round is saved as one run.
  - In a test there are no marks until the end, and one extra listen per question. The questions are seeded from the test's start time and the item number, so a resumed test asks the same ones.
  - Listening drills have their own unlock line beside the playing drills, so they never hold up a playing drill. Stages 1 to 6 have a listening section of 2 items.
- **Keyboard size** (`ppt.keyRange`, `keyRange.ts`). The drills are written for 49 keys (C2 to C6). Sizes 25, 37, 49, 61, 76 and 88, or found by playing. The on-screen keyboard shows the union of the drills' 49 keys and the player's; keys the player lacks are striped. When a drill falls outside the player's keyboard, a hint names the octave button: "This needs C3 to G3. Press your keyboard's octave down (−) button once." If the octave buttons are used, the range follows the MIDI notes received (`followNote`, whole octaves, trusting the stored size). If a drill is wider than the keyboard, the hint says to play the striped keys on screen or with the computer keyboard.
- **Buttons on your keyboard** (`ppt.controls`, `actions.ts`). Settings → Assign, then press a button, pad or pedal; it is taken off any other action. A CC control acts when it crosses 64 going up; a note or pad acts on note-on. Assigned notes never reach the drill. Every action also has a computer key, and `useActions` binds both.

## How it was verified

- `pnpm test`: 299 unit tests in 39 files pass. `pnpm typecheck`: clean. `pnpm build`: succeeds.
- `pnpm e2e`: 103 Playwright tests in 18 files pass, including stage tests, mixes, listening, sight-reading, keyboard size and controls. The sight-reading tests read the tune from the staff's screen-reader text and play it (in C major and D minor). Rhythm tests tap through a stand-in Web MIDI keyboard (`e2e/midi.ts`) with exact timestamps, since key presses carry the browser's real event time. The MIDI controls test replaces Web MIDI with a stand-in before the page loads, so messages go through the app's real MIDI path.
- The listening e2e works out the test's tunes and progressions from the same seed and answers them.
- Every UI change was screenshotted in headless Chromium, in light and dark where colour changed, and at a narrow width for the listening screen. The screenshots are not checked in.
- Earlier rounds' checks (scheduling, time zones, recorded piano decoding, Electron smoke test, latency test) are unchanged.

## Not verified (no hardware or display in the build environment)

- **Real MIDI input.** No device was attached. First thing to try with the Launchkey 49.
- **MIDI buttons and pads on real hardware.** The Launchkey's buttons may send different messages from the stand-in's. In particular, buttons set to toggle (127 then 0 on alternate presses) would act on every second press.
- **Octave following.** Untested with a real octave button. It trusts the stored size, so a wrong size gives a wrong range.
- **Sound.** Nobody has listened to it: the recorded piano, its level against the synth, Jam's backing and call phrases, the listening questions (chords, tunes, progressions in keyboard style, the 80 bpm pace), and the level sliders. Latency has not been measured on real hardware.
- **Timing on the real machine.** Scheduling was checked only in headless Chromium.
- **Electron on the owner's system.** Launched only on Linux under a virtual display; Windows and macOS installers not built.
- **Treble/bass clef glyphs** depend on a music-symbol font.

## Deliberate deviations from the plan docs

| Plan said | Code does | Why |
| --- | --- | --- |
| VexFlow for notation | Own SVG renderer in `packages/ui/src/Staff.tsx` | Single-voice drills are simple; avoids a large dependency. |
| Sampled piano | Recorded upright piano (CC0, one velocity layer), with the synth as an option | The owner asked for an open-licence set and to keep the synth. |
| IndexedDB | localStorage behind `KeyValue` | Data is tiny. |
| Keyboard range follows received notes | A size setting, with the range then moved by whole octaves as notes arrive | A range learnt only from notes played is wrong until every key has been pressed; a size plus octave shifts is right from the first note. |
| `Exercise.repeat` in the engine contract | `loop` and `range` are `DrillRun` options | Looping is a way of practising, not part of the exercise. |
| Session builder in `progress` | Separate `packages/session` | `progress` must not depend on the curriculum. |
| Natural minor scales in stage 8 | Harmonic minor | Owner's choice. |
| Gate logic in `progress` and `session` (07-gates draft) | Its own package, `packages/gates` | Tests, mixes and their store change together; `session` only takes `stageOpen` and refresh items. |

## Known gaps and rough edges

- **Existing progress and the gates.** A player with progress from before the gates must pass stage 0's test before stage 1's new skills open. Skills already played keep their state; only unplayed ones are locked.
- **Stage 1's test set** now includes 8 listening skills (Major or minor? and Play it back with 3 notes, in C, G and D; Clap it back and Minor or major 3rd? in C) and 6 sight-reading skills (C, G and D, each hand): 44 skills, all solid before the test opens. Each of stages 2 to 6 has one more skill too: its interval drill. Stage 2 adds 10 sight-reading skills: tunes with rhythm in C, G and D, and minor tunes in A and D minor, each hand (34 skills in all).
- **Sight-reading levels are our inference** from the exam boards' first-grade unseen tests (five-finger position, hands separately, short and simple); no syllabus's exact rhythm list was used. Minor tunes stay in the five-finger position, so they never use the raised seventh; the boards' first minor unseens are as plain.
- **Stages 5 and 6 now have a listening section** (naming I, IV and V), so their test sets need those drills solid too.
- **Interval levels are from the RCM Piano Syllabus, 2015 edition** (Levels 1 to 6, read in full); the 2022 edition was not read. RCM's 2024 musicianship addendum for other instruments has the same lists, and says piano follows its own 2022 syllabus. Intervals stop at stage 6: the 7ths and the tritone (RCM Levels 7 and up) are not in the app.
- **Stage 6's four-chord drill comes earlier than RCM's.** RCM Level 5's I – IV – I / I – V – I is confirmed for piano. RCM's 2024 addendum for other instruments adds minor i – iv – i / i – V – i at Level 6, I – IV – V at Level 7, and four chords (with vi) only at Level 8 (`docs/06-research.md`). So the app asks four chords in stage 6 and the minor cadences only in stage 8. The owner chose to keep this order.
- **Stage 8's test set is our own pick** (its exit check, "mostly solid across keys", is not a test): harmonic minor up and down and i – iv – V – i in A, E and D minor; two-octave major scales in D, B♭ and E♭; seventh chords of the key and ii7 – V7 – Imaj7 in C, G and F; left-hand shells in C, G and F; four minor chords by ear in A, E and D minor. Each hand where the drill has it: 36 skills. Memory 4, reading 3, listening 2, at ♩=60 like stages 3 to 6.
- **Major test keys pass through D and A.** Stages 3 to 6 (and stage 8's seventh chords and shells) test in C, G and F, but keys unlock C G D A F, so F needs D and A in the first hand too: 2 skills per drill that the set does not name, in keys already played in stages 1 and 2 (the owner chose to keep this). Stage 8's two-octave scales in D, B♭ and E♭ pass through C, G, A, F, E and B (6 more per hand chain). Minor drills no longer have this (A, D and E minor come first). A unit test checks the minor sets.
- **Checked against sources, not a teacher.** Still unconfirmed: shell fingering 3 1, the left-hand four-note rule, the exact mastery and gate numbers (90%, two days, strikes, spot-check spacing), call-phrase rules, the listening round sizes, and B♯3 as a label.
- Left-hand high inversions sit on many ledger lines above the bass staff.
- The seventh-chord drill ends on the first Imaj7 to stay inside 49 keys.
- Stage 7 (freestyle) has no drills; Jam stands in for it.
- A tempo change takes effect after the sound already scheduled (up to about 100 ms).
- Never write to a store (progress, gates, practice log) inside a React state update function: StrictMode runs those twice. `useStageTest` keeps the latest test in a ref and saves results outside the update for this reason.
- `apps/web` hooks (`useActions`, `keyRange.ts`, `useStageTest`, `useKeepGoing`, `useCallResponse`, `useTapTest`, `scheduler.ts`, `shortcuts.ts`) are covered only by the browser tests; unit tests run on `packages/*`.

## Suggested next steps, in order

1. **Try it on the real hardware**, step by step with `docs/08-hardware-check.md`: MIDI input, assigning a Launchkey button and pad, the octave buttons with a smaller keyboard size, the sound (piano, synth, listening questions), the latency test with real taps, and the desktop installer. Ask the owner what they observe before debugging any of it.
2. **LED feedback** on the Launchkey's pads (needs its documented SysEx; hardware first).
3. **Sound**: balance the recorded piano against the synth by ear.
4. **Desktop polish**: code signing if the app is shared, auto-update only if wanted.

## Conventions

- Packages are source-only TypeScript (`main` points at `src/index.ts`); Vite and Vitest compile them.
- Dependencies point downward: `theory` ← `fingering` ← `exercise-engine` ← `curriculum` ← `session` and `gates` (both also read `progress`); `input` and `audio` stand alone; `ui` draws from props only; only `apps/web` wires things together (`services.ts`, `scheduler.ts`, `useDrill.ts`, `useSession.ts`, `useStageTest.ts`, `actions.ts`, `keyRange.ts`, …).
- A drill that means the same in every key (a rhythm) names its `keys`, in unlock order. Drills in a minor key (`inMinorKey`: minor scales and `mode: 'minor'`) use `MINOR_KEY_ORDER` without naming it. Screens choose the key with `keyFor`, and loops over a drill's keys use `keysOf`, never `KEY_ORDER` directly.
- Material that should be new each run (listening questions, sight-reading tunes) is built from a seed with the helpers in `random.ts`, never from `Math.random` directly, so tests can rebuild it.
- Add a drill by adding a line to `packages/curriculum/src/catalog.ts`, with `requires` if it should not simply follow the drill before it; add it to a stage's `GATES` entry if the stage test should cover it. Add a drill type with a `Recipe` variant and a case in `expand`. A listening drill also needs `isListening` to know it.
- Colours are CSS custom properties in `packages/ui/src/styles.css`; never hard-code one in a component. Text in a hand or status colour uses its `-ink` token.
- Text shown in small capitals (`.eyebrow`) keeps chord numerals as written: titles go in `.as-written`, and other text that may hold a lowercase numeral (i, iv) goes through `KeepCase` from `@ppt/ui`, or CSS would turn iv into IV.
- Keyboard shortcuts go through `useShortcuts`; anything that is also an assignable action (start, next, loop, slower, faster) goes through `useActions` instead, so MIDI buttons work too. List shortcuts on the Settings screen.
- Ranges of keys come from `useKeyRange()` (`device` for what the player has, `view` for what to draw); never hard-code 36 to 84 in a screen.
- Every screen has a Playwright spec in `apps/web/e2e`, using the `app` fixture. Run `pnpm e2e` before committing UI changes.
- Fingering or teaching changes: say which source supports them in `docs/06-research.md`.
- Sound that has to be in time goes through `startScheduler` with a time from `at(beat)`; listening questions use `playHeard` in `earPlayer.ts`.
