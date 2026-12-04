# Handoff: current state and next steps

Read this first when picking the project up. It reflects the code on branch
`claude/affectionate-johnson-t7g8kf`.

## What exists and works

| Area | State |
| --- | --- |
| `packages/theory` | Note spelling, 5 scale types, 11 chord qualities, diatonic chords + Roman numerals, chord recognition, close and closest (voice-led) voicings. Tested. |
| `packages/fingering` | One-octave major scale fingerings for all 12 keys and both hands, five-finger and chord defaults, `motionBetween` (hold / move / lift / place, thumb-under, cross-over, shift). Tested. |
| `packages/exercise-engine` | `DrillRun` state machine: wait mode, tempo mode with count-in and early/late windows, looping on the beat, per-step results. Time is passed in; no DOM. Tested. |
| `packages/curriculum` | 5 recipe kinds, 15 drill templates in 6 stages, `expand(template, key, hand)` for 12 keys and L / R / Both. Tested for every combination. |
| `packages/input` | Web MIDI (hot-plug), computer keyboard, pointer; merged into one `NoteSource`. Decoder tested. |
| `packages/audio` | `AudioEngine` with a synthesised piano-like voice behind `Instrument`, metronome click, mute. Not unit tested. |
| `packages/progress` | Per-skill record and mastery (new / learning / solid / stale) in localStorage. Tested. |
| `packages/ui` | `Keyboard`, `Waterfall`, `Staff` (treble, bass, grand), `HandDiagram`, shared key geometry, design tokens with light / dark / auto. |
| `apps/web` | Practice screen (library, key picker, prompt + staff, strip, hands, waterfall, keyboard, transport, summary) and Explore screen (scale dots, chord highlight, live chord naming). Settings persist. |
| `apps/desktop` | Electron main process that loads the web build and grants MIDI permission. |

## How it was verified

- `pnpm test`: 40 unit tests pass. `pnpm typecheck`: clean. `pnpm build`: succeeds.
- Headless Chromium runs against the built app, driven by the computer-keyboard input: a chord progression in Wait mode,
  a both-hands scale, a left-hand scale (cross-over cue), Tempo mode at 120 bpm with Loop, Explore chord naming,
  dark theme, and progress surviving a reload. No console errors.

## Not verified (no hardware or display in the build environment)

- **Real MIDI input.** The Web MIDI path is written and its decoder is tested, but no device was attached. First thing to try with the Launchkey 49.
- **Sound.** Audio code ran without errors but nobody has listened to it. Latency is unmeasured.
- **Electron.** `apps/desktop/main.cjs` passes a syntax check only; the Electron binary was not downloaded or launched.
- **Treble/bass clef glyphs** are font characters and depend on the system having a music-symbol font.

## Deliberate deviations from the plan docs

| Plan said | Code does | Why |
| --- | --- | --- |
| VexFlow for notation | Own SVG renderer in `packages/ui/src/Staff.tsx` | Single-voice drills are simple; avoids a large dependency. Swap behind the same props if notation needs grow. |
| Sampled piano | Synth voice (`SynthPiano`) | No sample set chosen or licensed yet. `Instrument` is the seam. |
| IndexedDB | localStorage behind `KeyValue` | Data is tiny. `ProgressStore` takes any `KeyValue`. |
| Keyboard range follows received notes | Fixed 49 keys, MIDI 36 to 84 | Not built yet. |
| `Exercise.repeat` in the engine contract | `loop` is a `DrillRun` option | Range loop not built yet. |

## Known gaps and rough edges

- No key signatures on the staff: every accidental is written on its note.
- Staff does not offset noteheads a second apart, so it is only correct for triads and single lines.
- When both hands play, the staff's label row shows right-hand fingers only.
- Left-hand high inversions sit on many ledger lines above the bass staff.
- Minor scales have no fingering table, so there is no minor scale drill (minor five-finger patterns exist).
- The play line and cue chip are always the right-hand colour.
- No automated browser test is checked in; the Playwright runs above were ad hoc.
- Curriculum content and fingering tables are a first draft and have not been reviewed by a teacher.

## Suggested next steps, in order

1. **Try it on the real hardware**: MIDI input, sound, latency, Electron launch. Fix what that turns up.
2. **Check in a Playwright smoke test** for the Practice screen (pointer and keyboard sources need no hardware).
3. **Home screen and session builder** (roadmap phase 2): "Start today's session" picks due skills from `progress` plus one new drill.
4. **Skill map** (P10): drills by key grid coloured by mastery.
5. **Jam mode** (phase 4): looping progression, scale tones lit, chord tones emphasised; reuse Explore's marking and `DrillRun`'s clock.
6. **Recall mode**: hide key marks and waterfall, prompt by name only.
7. **Range loop and auto tempo-up** on clean passes.
8. **Sampled piano** behind `Instrument`; latency test screen in Settings.
9. **Curriculum**: stage 0 orientation drills, minor scales, seventh chords, left-hand patterns (root + fifth, broken chords).
10. **Electron packaging** (installers, offline assets).

## Conventions

- Packages are source-only TypeScript (`main` points at `src/index.ts`); Vite and Vitest compile them. There is no per-package build step.
- Dependencies point downward: `theory` ← `fingering` ← `exercise-engine` ← `curriculum`; `ui` draws from props only; only `apps/web` wires things together (`services.ts`, `useDrill.ts`).
- Add a drill by adding a line to `packages/curriculum/src/catalog.ts`; add a drill type by adding a `Recipe` variant and a case in `expand`.
- Colours are CSS custom properties in `packages/ui/src/styles.css`; never hard-code one in a component.
