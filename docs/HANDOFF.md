# Handoff: current state and next steps

Read this first when picking the project up. It reflects the code on branch
`claude/affectionate-johnson-t7g8kf`.

## What exists and works

| Area | State |
| --- | --- |
| `packages/theory` | Note spelling, 6 scale types (major, natural and harmonic minor, both pentatonics, blues), 12 chord qualities (including the minor sixth, `m6`), diatonic triads and sevenths with Roman numerals (`Imaj7`, `ii7`, `V7`, `viiø7`), chord recognition, close and closest (voice-led) voicings, optionally limited to a pitch range. Key signatures (`keySignature`, `writtenAccidental`; minor scales use the relative major's). `chordFromNumeral` follows the numeral's case, so `V` in a minor key is major. `keyLandmark` says where a note sits among the black keys; `spokenNoteName` names notes in words for screen readers. Tested. |
| `packages/fingering` | One-octave major and harmonic minor scale fingerings for all 12 tonics and both hands, two-octave fingerings built from them (`twoOctaveFingering`, which checks the joins with `ascendingStepOk`), five-finger and triad defaults, a four-note chord rule, `motionBetween` (hold / move / lift / place, thumb-under, cross-over, shift). Checked against published fingerings (`docs/06-research.md`). Tested. |
| `packages/exercise-engine` | `DrillRun` state machine: wait and tempo modes, count-in, early/late windows, looping on the beat, looping a range of steps, tempo changes mid-run without losing the playhead, and a timing correction (`offsetMs`). `rampTempo` for auto tempo-up. `LoopClock` for Jam. `TapTest` and `estimateOffset` for the latency test. `echoScore` for call and response; `rhythmScore` and `countRhythm` for the rhythm of an answer. `LookAhead`, `beatsIn` and `clicksIn` for scheduling sound ahead; all three clocks give `timeAt` and `clickAt`. Time is passed in; no DOM. Tested. |
| `packages/curriculum` | 10 recipe kinds, 44 drill templates in 8 stages (0 to 6 and 8), including progressions and left-hand patterns in minor keys, `expand(template, key, hand)` for 12 keys and L / R / Both. Every exercise carries its key signature. Unlock graph (`prerequisites`, `SKILL_ORDER`). 8 Jam progressions (5 major, 3 minor) with `expandJam`, `chordScaleTones` (the scale to light while one chord plays), and `makePhrase` for call and response. Tested for every combination. |
| `packages/session` | New, pure. `planSession` builds today's session; `buildSkillMap` gives each skill's state (locked / open / learning / solid / stale). Reads progress through `ProgressView`. Tested. |
| `packages/progress` | Per-skill record and mastery in localStorage, plus a review schedule (1, 3, 7, 16 days; back to 1 day after a poor run). Solid needs the last three whole runs at 90% or better, played on at least two different days. A solid skill goes stale after 14 days unplayed, but never before its review has been due for a week. Part practice is kept separately (`partPractice`, `lastPart`). `JamStatsStore` keeps Jam statistics in their own store. Tested. |
| `packages/input` | Web MIDI (hot-plug), computer keyboard, pointer; merged into one `NoteSource`. Tells a refused MIDI permission (`denied`) from MIDI that cannot start (`unavailable`). Decoder and helpers tested. |
| `packages/audio` | `AudioEngine` with two voices behind `Instrument`: a recorded piano (`SampledPiano` playing the CC0 `UPRIGHT_KW` set) and the synthesised `SynthPiano`, which plays until the samples are ready or if they fail. A second quieter voice (`backing`) for Jam chords, metronome click, mute, and separate levels for master, click and backing. Notes and clicks can be given a start time on the audio clock (`Voices` keeps track of them; `ClockSync` and `audio.timeAt` map page time onto the audio clock). The sampler, `Voices` and `ClockSync` are unit tested with fake audio contexts; the engine itself is not. |
| `packages/ui` | `Keyboard`, `Waterfall` (with a step range), `Staff` (treble, bass, grand; key signatures; left-hand fingers under the bass staff when both hands play; 16 steps per page for long drills), `HandDiagram`, `SessionList`, `SkillMap`, `toneMarks`, `keyNamer` (key labels in a key's spelling), `describeStaff` (the staff in words, for screen readers), design tokens with light / dark / auto, including text ("ink") colours that meet WCAG AA contrast. Parts of a both-hands drill are coloured by hand. |
| `apps/web` | Six screens: **Home** (today's session, last session summary, progress), **Practice** (Wait / Tempo / Recall, loop a part, Speed up, session sidebar), **Skill map**, **Explore** (scales including harmonic minor, chord naming), **Jam** (major and minor progressions with backing chords, scale and chord tones lit, call and response, stats per progression and key) and **Settings** (sound levels, theme, MIDI device status, keyboard shortcuts, latency test). Settings persist. Usable from the keyboard alone, checked with axe-core in both themes (see below). |
| `apps/desktop` | Electron main process that loads the web build and grants MIDI permission. electron-builder makes installers (NSIS, DMG, AppImage) with the app icon; `smoke.cjs` launches the packaged app and checks it. |

## Decisions made with the owner

- **Session size**: top up to about 5 items. Order: due reviews (most overdue first, at most 4), one new skill whose prerequisites are solid, skills still being learned, then extra new skills, then solid skills by due date.
- **Unlock order**: hands right → left → both; keys C G D A F E B B♭ E♭ A♭ D♭ F♯; each skill unlocks when the one before it is solid. Drills can name other prerequisites with `requires`.
- **Jam**: the app plays the chords (bass note in C2 to B2, triad in C3 to B3).
- **Minor scales**: harmonic minor first. In D♭ and A♭ the drills use C♯ and G♯ minor, which are easier to read. Minor jams follow the same rule.
- **Looping a part** is saved as practice, at a lower weight (see below). It does not count towards solid.
- **Speed up** stays Tempo-mode-with-Loop only, and the skill map's minor drills stay in the major key columns (C column → C minor). Both were confirmed as they are.
- **Hardware** has not been tried yet. Ask the owner what they observe before debugging any of it. Meanwhile the owner asked for work that needs no hardware.
- **Piano sound**: a recorded piano with an open licence, keeping the synth as an option. The recording is the default; Settings switches.
- **Jam results** are statistics shown on the Jam screen only: time played, time with the dots off, calls answered and best echo, per progression and key. They never feed sessions, the skill map or reviews.
- **No teacher review.** The owner has no teacher, so the teaching material was checked against published sources instead: exam-board syllabi and excerpts, method-book samples, university handouts and reference sites. Results, sources and what is still unconfirmed are in `docs/06-research.md`.
- **Solid needs a second day.** Three good runs in one sitting are not enough; at least one of the last three has to be on another day. Chosen from the research's open questions.
- **V7 in stage 5.** I – IV – V7 – I comes straight after I – IV – V – I, as method books do; the full four-note seventh chords stay in stage 8.

## How the newer pieces behave

- **Key signatures.** Every exercise carries `signature` from `keySignature(tonic, scale)`. Minor scales take the relative major's signature, so C♯ harmonic minor is written in four sharps and only B♯ carries an accidental. `writtenAccidental` returns `null` when the signature already covers a note and `0` for a natural sign.
- **Staff paging.** Drills longer than 16 steps (two-octave scales) are drawn one page of 16 at a time, following the current step, with "page / pages" at the top left.
- **Timing correction.** Settings → Timing stores `ppt.timingOffset` in milliseconds (−150 to 300). `DrillRun` judges notes against `playhead − offset`, so a positive value forgives notes that arrive that much late; beats, the metronome and the waterfall are not shifted. The tap test plays 16 clicks at 90 bpm after a four-beat count-in and takes the median of the player's offsets, ignoring taps more than 0.4 beats away and double taps. It needs at least 6 taps and shows the spread so the player can tell a steady result from a noisy one.
- **Part practice.** A pass of a looped part records an attempt with weight `min(0.5, part steps / all steps)`. It adds to `partPractice` and sets `lastPart` only: accuracy, solid, stale and the review schedule are untouched. A skill with part practice and no full attempt is shown as learning, not new, and is due for review one day later.
- **Stage 0 and recall.** A drill can set `recall: true` to always hide the keys and the staff, whatever mode is picked (used by Find the notes and Every octave).
- **Minor progressions.** A `progression` recipe with `mode: 'minor'` plays in the key's parallel minor, like the harmonic minor scales (D♭ → C♯ minor). Its chords come from natural minor, with the case rule giving the major V; notes are spelled from each chord first, then from harmonic minor, so V in C♯ minor is G♯ B♯ D♯ and VII is B D♯ F♯. The key signature is the relative major's.
- **Key labels.** On the on-screen keyboard every key is named in the current key's spelling, and the octave is shown where C sits. When that note is spelled B♯, the octave is B♯'s: middle C reads B♯3.
- **Jam stats.** A run is Start to Stop. Runs stopped during the count-in are not saved, and changing key or progression mid-jam saves the run so far and starts a new one. "Dots off" means both the scale and the chord dots are off. A best echo needs a run of at least 4 echo calls. Stored under `ppt.jamStats.v1`.
- **Keyboard navigation.** All shortcuts go through `useShortcuts` in `apps/web/src/shortcuts.ts`. A shortcut is ignored with Ctrl, Alt or Meta held, on auto-repeat, and while a control that uses keys has focus (a button, link, field or slider), so Space presses a focused button. After a mouse click a button gives up focus (`releaseMouseFocus`), so Space works as the shortcut straight away and Tab carries on from that button. 1 to 6 switch screens. The first Tab shows a skip link to the screen's `<main>`. The focus ring uses `--focus`. The computer-keyboard piano ignores sliders and checkboxes, so it keeps playing after one is used.
- **Recorded piano.** `UPRIGHT_KW` in `packages/audio/src/sampler.ts` maps the FreePats Upright Piano KW (small) set: 26 samples a minor third apart, key ranges and the 0.6 s release from its SFZ file. It has one velocity layer, so soft notes are made quieter (`velocityGain`) and darker with a low-pass filter (`velocityCutoff`). The loop points are not used; samples run 0.8 to 9.6 s, longer in the bass. The files are mono Opus in `apps/web/public/samples/upright-kw/` (952 KB), fetched relative to the page so the same code works from a web server and from Electron's `file://`. Loading starts when the audio context does (first click or key press); `audio.sampleStatus` reports off / loading / ready / failed. The set is CC0, but the credit is still shown in Settings and the README. The level (`gain: 0.42`) was set by peak level against the synth, not by ear.
- **Desktop packaging.** `pnpm desktop:package` runs electron-builder for the current system. The web build is copied in as an extra resource (`resources/web`), and `main.cjs` loads it from there when `app.isPackaged`. Loading from `file://` was checked: `fetch` of the samples, localStorage and Web MIDI's permission flow all work there, so no custom protocol is needed. Nothing is published or auto-updated. Installers are not code-signed.
- **Accessibility.** `apps/web/e2e/a11y.spec.ts` runs axe-core on all six screens in light and dark and fails on serious or critical problems. Text drawn in a hand or status colour uses its "ink" token (`--rh-ink`, `--lh-ink`, `--ok-ink`, `--bad-ink`, `--warn-ink`, `--key-name`), which reads at 4.5:1 on the panel and on the matching `-soft` colour. The staff's accessible name comes from `describeStaff` (staves, key signature in words, the notes on the page, the step being played, how many are done). Drill buttons tell screen readers their mastery. Arrow keys move focus within a button group (`arrowsInGroups` in `shortcuts.ts`), Home and End to its ends; they never press anything. With `prefers-reduced-motion`, the waterfall starts hidden.
- **Scale lights over chords from outside the key.** Each Jam chord lists the notes it alters from the key (`altered`, by letter: the major V of C minor alters B♭ to B). `chordScaleTones` swaps them into the scale while that chord plays, so pentatonic and blues over a minor key's V light B, not B♭. Call phrases use the same tones.
- **App icon.** One source, `apps/web/public/icon.svg`. `pnpm --filter @ppt/desktop icons` renders `apps/desktop/build/icon.png` (1024 px; electron-builder makes the .ico, .icns and Linux set from it) and the page's PNG icons. Rerun it after changing the SVG.
- **Call and response.** In Jam, with Echo or Answer on, the app plays a phrase over every other chord and the player answers over the next one. The answer window opens half a beat early and closes when the next call starts, which is when the answer is judged. Echo compares pitch classes in order (longest common subsequence), so octave and timing are not judged. Answer checks whether the last note is a chord tone, and compares the answer's rhythm with the call's (`rhythmScore`: each phrase measured from its own first note, a note matches within a quarter of a beat). If they differ, the feedback counts both out ("The call went 1& 2 3 &; you played 2 3 4"). Phrases are 3 to 5 notes of the jam's scale between C4 and E5, moving by steps of one or two scale notes, starting and ending on chord tones; no note starts on the last beat of the bar.
- **Two days to solid.** `ProgressRecord.recentAt` keeps the time of each of the last three whole runs. `masteryOf` calls a skill solid only if those runs are all 90% or better and fall on at least two local calendar days (`localDay`). Records saved before this have no `recentAt` and keep the old rule until they are played again. When three good runs fall on one day, Practice's summary says one more good run on another day makes it solid (`solidAfterAnotherDay`).
- **Drills from the research.** `prog.145v7` (I – IV – V7 – I, stage 5, after `prog.1451`). `mprog6.251` (iiø7 – V7 – im6 in minor, after `mprog7.251`). `lh.shell10.251` (shells with the third a tenth above the root, bass pattern `shellTenth`, after `lh.shell.251`; the upper notes start near C♯4, so the root a tenth below stays on the 49 keys).
- **Look-ahead scheduling.** Clicks, Jam chords and call notes are put on the AudioContext clock ahead of time instead of being started on an animation frame. `apps/web/src/scheduler.ts` runs a timer every 25 ms (`SCHEDULE_EVERY_MS`); each time, `LookAhead` hands out the stretch of beats that has come within 100 ms (`LOOKAHEAD_MS`, plus the output latency the browser reports), and the caller schedules that stretch's sound at exact times. Clocks start 100 ms (plus latency) after Start is pressed (`START_LEAD_MS`) so the first click is scheduled ahead too; until then they stay at the start of the count-in. `audio.timeAt` maps page time onto the audio clock with the browser's output timestamp where it has one, so a click is *heard* on its beat; `ClockSync` smooths the readings and follows drift. Stopping calls `audio.cancelClicks()` and `allOff()`, which also cut sound scheduled for later. Jam plans each call when its chord comes within reach (`JamListener.schedule`); the phase, lit keys and judging still follow the playhead (`segment`, `frame`). Animation frames now only drive what is drawn. A timing correction measured before this change may be too large now, since the clicks used to come out late by the output latency: run the latency test again.

## How it was verified

- `pnpm test`: 187 unit tests in 24 files pass. `pnpm typecheck`: clean. `pnpm build`: succeeds.
- `pnpm e2e`: 62 Playwright tests in 10 files pass (home, practice, skills, explore, jam, drills, settings, keyboard, a11y, timing). The Jam tests were run three times in a row to check they are not flaky.
- Scheduling was checked in headless Chromium by recording every start time the page gave the audio clock (`timing.spec.ts` does the same): tempo-mode clicks at 60 bpm came out 1000.00 ms apart, each scheduled about 100 ms ahead; in a Jam with Echo at 160 bpm, chords fell on beats 0, 4, 8, 12 and call notes on whole and half beats, to within a microsecond, none late.
- The session tests were run in three time zones (Los Angeles, Kolkata, Auckland), since "solid" now depends on local calendar days.
- The recorded piano was decoded and rendered offline in Chromium: every sample tried has audio at full level, also when pitched.
- Electron: the Linux AppImage builds with the app icon (checked inside the AppImage), and `pnpm desktop:smoke` passes under Xvfb on the unpacked Linux build (page and icons load, recording loads, storage works, no console errors). There is no MIDI system in the build environment, so MIDI showed as unavailable there.
- The latency test was checked end to end in headless Chromium: taps aimed 70 ms late measured as 80 ms (another run gave 84 ms). They use the on-screen and computer keyboards, so no hardware is needed. Each one fails on any console error.
- Every UI change was also screenshotted in headless Chromium, in light and dark themes where colour changed. The screenshots are not checked in.

## Not verified (no hardware or display in the build environment)

- **Real MIDI input.** The Web MIDI path is written and its decoder is tested, but no device was attached. First thing to try with the Launchkey 49.
- **Sound.** Nobody has listened to it, including the recorded piano and its level against the synth, the Jam backing chords, the call phrases and the level sliders. Latency has not been measured on real hardware. The tap test measures the whole path (sound out, ears, hands, MIDI in) but has only been run with synthetic taps.
- **Timing on the real machine.** Sound is now scheduled ahead on the audio clock (see above), checked only in headless Chromium. Whether the output latency the browser reports is right for the owner's speakers or headphones is unknown; the latency test catches what it misses. Judging still uses the note's arrival time from the input, which is not affected by frames.
- **Electron on the owner's system.** It has only been launched on Linux under a virtual display. The Windows and macOS installers have not been built (each must be built on its own system) or launched, and nothing has been tested with a real MIDI device in Electron.
- **Treble/bass clef glyphs** are font characters and depend on the system having a music-symbol font.

## Deliberate deviations from the plan docs

| Plan said | Code does | Why |
| --- | --- | --- |
| VexFlow for notation | Own SVG renderer in `packages/ui/src/Staff.tsx` | Single-voice drills are simple; avoids a large dependency. Swap behind the same props if notation needs grow. |
| Sampled piano | Recorded upright piano (CC0, one velocity layer), with the synth as an option | The owner asked for an open-licence set and to keep the synth. A grand with more velocity layers (e.g. Salamander, CC-BY 3.0) can be added as another `SampleSet` with its credit. |
| IndexedDB | localStorage behind `KeyValue` | Data is tiny. `ProgressStore` takes any `KeyValue`. |
| Keyboard range follows received notes | Fixed 49 keys, MIDI 36 to 84 | Not built yet. |
| `Exercise.repeat` in the engine contract | `loop` and `range` are `DrillRun` options | Looping is a way of practising, not part of the exercise. |
| Session builder in `progress` | Separate `packages/session` | `progress` stays storage plus schedule; planning needs the curriculum too, and `progress` must not depend on it. |
| Natural minor scales in stage 8 | Harmonic minor | Owner's choice (see above). Natural minor is one `quality` value away if wanted. |

## Known gaps and rough edges

- **Checked against sources, not a teacher.** `docs/06-research.md` has the verdict for each item. Two scale fingerings were corrected (G♯ minor left hand, B♭ minor right hand). Still unconfirmed or a judgement call:
  - shell fingering 3 1 for root and third (no source gives shell fingers);
  - the left-hand four-note rule (5 4 2 1 when the bottom interval is a second): two sources disagree;
  - the exact mastery numbers (three runs at 90%, two days) and the review intervals: spacing is well supported, these exact numbers are not;
  - the call phrase rules, and the quarter-beat tolerance for an answer's rhythm;
  - middle C labelled B♯3 in keys that spell it B♯: correct, but it may confuse a beginner.
- Left-hand high inversions sit on many ledger lines above the bass staff.
- The skill map's key columns are major keys. Minor drills in a column are that key's parallel minor (C column → C harmonic minor, D♭ column → C♯ harmonic minor). Kept by the owner's choice.
- The seventh-chord drill ends on the first Imaj7 instead of going up an octave, so that it stays inside 49 keys.
- Stage 7 (freestyle) has no drills; Jam mode stands in for it. Jam stats are shown but never shape a session.
- The call phrase uses the player's own voice (`audio.noteOn`), so a note the player holds at the same pitch can be cut short by it, and a call note is lost if the player plays its pitch in the 100 ms before it is due.
- A tempo change takes effect after the sound already scheduled (up to about 100 ms).
- Call and response does not judge an answer if the jam is stopped before the next call.
- No unit test covers `planSession`'s last fallback (topping up with solid skills when nothing else is left). `useCallResponse` (including `rhythmFeedback`), `useTapTest`, `useJamStats`, `scheduler.ts` and `shortcuts.ts` (including `groupStep`) are covered only by the browser tests (unit tests run on `packages/*` only).

## Suggested next steps, in order

1. **Try it on the real hardware**: MIDI input, the recorded piano and the synth, whether the click sounds steady, the latency test with real taps, and the desktop installer for the owner's system (`pnpm desktop:package`, then `pnpm desktop:smoke`). Ask the owner what they observe before debugging any of it.
2. **Sound**: balance the recorded piano against the synth by ear; consider a grand set with velocity layers.
3. **A voice of its own for call phrases**, so they never cut the player's notes (see Known gaps).
4. **Keyboard range from the device** (the plan's "follows received notes"), now that the 49-key Launchkey is the target.
5. **Desktop polish**: code signing if the app is shared, auto-update only if wanted.

## Conventions

- Packages are source-only TypeScript (`main` points at `src/index.ts`); Vite and Vitest compile them. There is no per-package build step.
- Dependencies point downward: `theory` ← `fingering` ← `exercise-engine` ← `curriculum` ← `session` (which also reads `progress`); `ui` draws from props only; only `apps/web` wires things together (`services.ts`, `scheduler.ts`, `useDrill.ts`, `useSession.ts`, `useJam.ts`, `useCallResponse.ts`, `useTapTest.ts`, `useJamStats.ts`, `shortcuts.ts`).
- Add a drill by adding a line to `packages/curriculum/src/catalog.ts`, with `requires` if it should not simply follow the drill before it. Add a drill type with a `Recipe` variant and a case in `expand`. Add a Jam progression to `JAMS` in the same file.
- Colours are CSS custom properties in `packages/ui/src/styles.css`; never hard-code one in a component. For text in a hand or status colour, use its `-ink` token so it keeps 4.5:1 contrast.
- Add a keyboard shortcut with `useShortcuts` (never a raw `keydown` listener), and list it on the Settings screen.
- Every screen has a Playwright spec in `apps/web/e2e`, using the `app` fixture in `fixtures.ts`. Run `pnpm e2e` before committing UI changes; it includes the accessibility checks.
- Fingering or teaching changes: say which source supports them in `docs/06-research.md`.
- Sound that has to be in time goes through `startScheduler` with a time from `at(beat)`; never start it from an animation frame.
