# Handoff: current state and next steps

Read this first when picking the project up. It reflects the code on branch
`claude/affectionate-johnson-t7g8kf`.

## What exists and works

| Area | State |
| --- | --- |
| `packages/theory` | Note spelling, 6 scale types (major, natural and harmonic minor, both pentatonics, blues), 11 chord qualities, diatonic triads and sevenths with Roman numerals (`Imaj7`, `ii7`, `V7`, `viiø7`), chord recognition, close and closest (voice-led) voicings, optionally limited to a pitch range. Tested. |
| `packages/fingering` | One-octave major and harmonic minor scale fingerings for all 12 tonics and both hands, five-finger and triad defaults, a four-note chord rule, `motionBetween` (hold / move / lift / place, thumb-under, cross-over, shift). Tested. |
| `packages/exercise-engine` | `DrillRun` state machine: wait and tempo modes, count-in, early/late windows, looping on the beat, looping a range of steps, tempo changes mid-run without losing the playhead. `rampTempo` for auto tempo-up. `LoopClock` for Jam. Time is passed in; no DOM. Tested. |
| `packages/curriculum` | 6 recipe kinds, 22 drill templates in 7 stages (1 to 6 and 8), `expand(template, key, hand)` for 12 keys and L / R / Both. Unlock graph (`prerequisites`, `SKILL_ORDER`). 5 Jam progressions with `expandJam`. Tested for every combination. |
| `packages/session` | New, pure. `planSession` builds today's session; `buildSkillMap` gives each skill's state (locked / open / learning / solid / stale). Reads progress through `ProgressView`. Tested. |
| `packages/progress` | Per-skill record and mastery in localStorage, plus a review schedule (1, 3, 7, 16 days; back to 1 day after a poor run). Tested. |
| `packages/input` | Web MIDI (hot-plug), computer keyboard, pointer; merged into one `NoteSource`. Decoder tested. |
| `packages/audio` | `AudioEngine` with a synthesised piano-like voice behind `Instrument`, a second quieter voice (`backing`) for Jam chords, metronome click, mute. Not unit tested. |
| `packages/ui` | `Keyboard`, `Waterfall` (now with a step range), `Staff` (treble, bass, grand; seconds drawn side by side), `HandDiagram`, `SessionList`, `SkillMap`, `toneMarks`, design tokens with light / dark / auto. |
| `apps/web` | Five screens: **Home** (today's session, last session summary, progress), **Practice** (Wait / Tempo / Recall, loop a part, Speed up, session sidebar), **Skill map**, **Explore** (scales including harmonic minor, chord naming) and **Jam** (looping progression with backing chords, scale and chord tones lit). Settings persist. |
| `apps/desktop` | Electron main process that loads the web build and grants MIDI permission. |

## Decisions made with the owner this session

- **Session size**: top up to about 5 items. Order: due reviews (most overdue first, at most 4), one new skill whose prerequisites are solid, skills still being learned, then extra new skills, then solid skills by due date.
- **Unlock order**: hands right → left → both; keys C G D A F E B B♭ E♭ A♭ D♭ F♯; each skill unlocks when the one before it is solid. Drills can name other prerequisites with `requires`.
- **Jam**: the app plays the chords (bass note in C2 to B2, triad in C3 to B3).
- **Minor scales**: harmonic minor first. In D♭ and A♭ the drills use C♯ and G♯ minor, which are easier to read.

## How it was verified

- `pnpm test`: 84 unit tests in 13 files pass. `pnpm typecheck`: clean. `pnpm build`: succeeds.
- `pnpm e2e`: 24 Playwright tests in 6 files pass (home, practice, skills, explore, jam, drills). They use the on-screen and computer keyboards, so no hardware is needed. Each one fails on any console error.
- Every UI change was also screenshotted in headless Chromium, in light and dark themes where colour changed. The screenshots are not checked in.

## Not verified (no hardware or display in the build environment)

- **Real MIDI input.** The Web MIDI path is written and its decoder is tested, but no device was attached. First thing to try with the Launchkey 49.
- **Sound.** Nobody has listened to it, including the Jam backing chords and their level against the player's notes. Latency is unmeasured.
- **Timing under load.** The metronome, tempo-mode judging and Jam backing are driven by animation frames. How much they jitter on the real machine is unknown.
- **Electron.** `apps/desktop/main.cjs` passes a syntax check only; the Electron binary was not downloaded or launched.
- **Treble/bass clef glyphs** are font characters and depend on the system having a music-symbol font.

## Deliberate deviations from the plan docs

| Plan said | Code does | Why |
| --- | --- | --- |
| VexFlow for notation | Own SVG renderer in `packages/ui/src/Staff.tsx` | Single-voice drills are simple; avoids a large dependency. Swap behind the same props if notation needs grow. |
| Sampled piano | Synth voice (`SynthPiano`) | No sample set chosen or licensed yet. `Instrument` is the seam. |
| IndexedDB | localStorage behind `KeyValue` | Data is tiny. `ProgressStore` takes any `KeyValue`. |
| Keyboard range follows received notes | Fixed 49 keys, MIDI 36 to 84 | Not built yet. |
| `Exercise.repeat` in the engine contract | `loop` and `range` are `DrillRun` options | Looping is a way of practising, not part of the exercise. |
| Session builder in `progress` | Separate `packages/session` | `progress` stays storage plus schedule; planning needs the curriculum too, and `progress` must not depend on it. |
| Natural minor scales in stage 8 | Harmonic minor | Owner's choice (see above). Natural minor is one `quality` value away if wanted. |
| Metronome on the audio clock | Clicks and Jam chords are triggered from animation frames | Simple and good enough to test in the browser. Move to a look-ahead scheduler if hardware testing shows jitter. |

## Known gaps and rough edges

- **Not reviewed by a teacher.** The curriculum, fingering tables and rules are a first draft. Newest and least certain:
  - the harmonic minor fingering table;
  - the four-note chord rule (1 2 4 5 when the top interval, right hand, or the bottom interval, left hand, is a second);
  - the left-hand broken-chord fingering (5 2 1 2).
- No key signatures on the staff: every accidental is written on its note.
- When both hands play, the staff's label row shows right-hand fingers only.
- Left-hand high inversions sit on many ledger lines above the bass staff.
- The play line and cue chip are always the right-hand colour.
- The skill map's key columns are major keys. Minor drills in a column are that key's parallel minor (C column → C harmonic minor, D♭ column → C♯ harmonic minor), which may surprise a player.
- The seventh-chord drill ends on the first Imaj7 instead of going up an octave, so that it stays inside 49 keys.
- Stage 7 (freestyle) has no drills; Jam mode stands in for it and is not judged or tracked.
- Practice behaviours that are by design but should be confirmed with the owner:
  - looping a part of a drill does not record an attempt;
  - Speed up only works in Tempo mode with Loop on.
- No unit test covers `planSession`'s last fallback (topping up with solid skills when nothing else is left).

## Suggested next steps, in order

1. **Try it on the real hardware**: MIDI input, sound (including Jam backing), latency, Electron launch. Ask the owner what they observe before debugging any of it.
2. **Teacher review** of `docs/04-curriculum.md` and the fingering tables, especially harmonic minor and four-note chords.
3. **Staff polish**: key signatures, and left-hand fingers in the label row for both-hands drills.
4. **Look-ahead audio scheduling** for metronome and Jam backing, if step 1 shows timing problems.
5. **Sampled piano** behind `Instrument`; latency test screen in Settings.
6. **Curriculum**: stage 0 orientation drills, left-hand shell voicings, two-octave scales, more seventh-chord progressions, and the stage 6 exit check (left hand loops while the right hand plays chord tones).
7. **Jam**: minor progressions with minor pentatonic and blues, call and response, and a "lights off" goal that is tracked.
8. **Settings screen, keyboard-only navigation, accessibility pass.**
9. **Electron packaging** (installers, offline assets).

## Conventions

- Packages are source-only TypeScript (`main` points at `src/index.ts`); Vite and Vitest compile them. There is no per-package build step.
- Dependencies point downward: `theory` ← `fingering` ← `exercise-engine` ← `curriculum` ← `session` (which also reads `progress`); `ui` draws from props only; only `apps/web` wires things together (`services.ts`, `useDrill.ts`, `useSession.ts`, `useJam.ts`).
- Add a drill by adding a line to `packages/curriculum/src/catalog.ts`, with `requires` if it should not simply follow the drill before it. Add a drill type with a `Recipe` variant and a case in `expand`. Add a Jam progression to `JAMS` in the same file.
- Colours are CSS custom properties in `packages/ui/src/styles.css`; never hard-code one in a component.
- Every screen has a Playwright spec in `apps/web/e2e`, using the `app` fixture in `fixtures.ts`. Run `pnpm e2e` before committing UI changes.
