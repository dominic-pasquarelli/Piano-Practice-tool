# 01 · Scope

## Goal

Get from near-beginner to being able to sit down and improvise ("freestyle") with both hands:
a left hand that can hold a chord progression and a right hand that can find notes that fit,
with fingering that does not have to be unlearned later.

## What the app teaches (in priority order)

1. **Finger position**: which finger goes on which key, for every scale, chord and transition.
2. **Chords**: triads, inversions, later sevenths; recognising and playing them by name and by function.
3. **Chord progressions**: common progressions in several keys, with smooth voice leading.
4. **Music theory**: keys, scale degrees, intervals, Roman numerals. Taught through the hands,
   not as a separate reading course.
5. **Freestyle**: guided improvisation over a looping progression.
6. **Pieces**: real music that uses what each stage taught, opened as a reward when its stage test is passed.
   Optional: never part of a session or a test.

## Non-goals (for now)

- A large song library, or loading your own sheet music or MIDI files. Pieces are a small set, chosen for each stage and
  checked against it (public domain, or CC BY with a credit; the Moonlight Sonata alone is CC BY-SA, by the owner's
  leave, in a file of its own).
- Sight reading as a course of its own. Notation is shown alongside every prompt so it becomes familiar; the sight-reading
  drills are short, made-up tunes at each stage's level, not graded reading exams.
- Accounts, cloud sync, social features.
- Mobile / tablet layouts.
- Recording, DAW features, MIDI file export.

## Decisions made

| Topic | Decision | Consequence |
| --- | --- | --- |
| Fingering | **Guided display.** The app shows finger numbers on the on-screen keys and on a hand diagram, checks notes via MIDI, and trusts the player to use the shown fingers. | MIDI cannot report which finger pressed a key, so fingering is taught, not verified. |
| Webcam finger verification | Very low priority. Keep an opening for it. | One optional interface in the architecture (`FingerObserver`), nothing else built. |
| Sound | Built into the app (sampled piano via Web Audio). | App works standalone. Audio latency becomes our problem (see risks). |
| Starting level | Near beginner. | Curriculum starts at keyboard geography and finger numbers. |
| Target hardware | Launchkey 49 (49 keys). | On-screen keyboard defaults to a 49-key range. Any class-compliant MIDI keyboard also works. |
| Waterfall | Falling-note lane above the keyboard, in every guided drill. Steps advance on correct notes in Wait mode and scroll on the beat in Tempo mode. | Timing and "what comes next" are taught by the same display. Can be hidden. |
| Notation | The prompt card shows the current drill on a staff, current step highlighted. | Needs a notation renderer (VexFlow) and correct enharmonic spelling from `theory`. |
| Theme | Light and dark, following the system by default with a manual override. | All colours are design tokens from phase 0. |
| Delivery | One web app, wrapped by Electron for the installed version. | Single codebase. Browser version needs Chrome, Edge or Firefox (Safari has no Web MIDI). |

## Design principles

- **One prompt on screen at a time.** The player always knows the single next thing to do.
- **Short sessions.** A session is 5 to 10 minutes of drills chosen by the app; starting takes one click.
- **Immediate, quiet feedback.** Right and wrong are shown on the key that was pressed, within the same frame.
- **Wait mode by default.** Nothing advances until the right notes are down. Tempo is opt-in.
- **No punishment loops.** No lives, no lost streaks. Progress is mastery per skill, and it only goes up or goes stale.
- **Hands, then names.** Every theory concept is introduced by playing it, then labelled.

## Risks

| Risk | Why it matters | Mitigation |
| --- | --- | --- |
| Audio latency | Web Audio on Windows without a low-latency driver can lag enough to feel wrong. | Measure in phase 0 on the real machine. Fallbacks: smaller buffer, optional MIDI-thru to an external synth. |
| Fingering is unverified | A player can press the right notes with the wrong fingers and be marked correct. | Make the finger display impossible to miss; periodic "check your hand" prompts; webcam hook later. |
| Curriculum is the real product | The code is the easy part; a bad lesson order wastes practice time. | Content is data, separate from code, so it can be rewritten without touching the engine. |
| Sample licensing and size | Piano samples are large and licensed. | Use a permissively licensed set (e.g. Salamander Grand, CC-BY); ship a reduced set. |

## Open questions (not blocking the plan)

- Which Launchkey generation (MK2 / MK3 / MK4)? Only matters for pad LEDs and pad navigation, which are a late nice-to-have.
- Which operating system is the main practice machine? Decides how much audio-latency work phase 0 needs.
- Is an installable PWA enough instead of Electron? It would be less to maintain; Electron is only needed
  if we want things the browser cannot do (auto-granting MIDI permission, bundled samples offline, later native audio).
