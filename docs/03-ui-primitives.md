# 03 · UI / UX primitives

Every primitive lives in `packages/ui`, is driven only by props, and has no knowledge of the engine.
Screens in `apps/web` compose them. The mockup in `mockup/index.html` shows P1 to P7, P9, P12 and P13 together.

## Visual language

| Meaning | Encoding |
| --- | --- |
| Right hand | Blue, label `R` |
| Left hand | Orange, label `L` |
| Finger | Number 1 to 5 in a badge (1 = thumb on both hands). Never colour alone. |
| Target (play this now) | Filled in hand colour with finger badge |
| Upcoming | Outline in hand colour, badge dimmed |
| Correct | Green fill |
| Wrong | Red fill with a short shake; clears on release |

**Themes.** Light and dark, following the system setting by default, with a manual override that is remembered.
Every colour is a token; no component hard-codes one. Both themes must pass contrast checks for key labels and finger badges.

Colour is always paired with a number, letter or shape so the display stays readable with colour-vision differences.

## Primitives

### P1 · Keyboard
The centre of every screen.

- Props: `range` (default 49 keys), `keys: Map<midi, KeyState>`, `labels: { noteNames, fingers, degrees }`, `onPress / onRelease`.
- `KeyState`: `idle | target | upcoming | correct | wrong | scaleTone | chordTone`, plus optional `{ hand, finger }`.
- Finger badge sits at the front edge of the key, where the fingertip lands.
- Middle C is always marked. The range follows the notes received, so octave shifts on the controller do not desync it.
- Clickable and playable from the computer keyboard, so the app is usable without the controller.

### P2 · Hand diagram
Two hands drawn from above, as the player sees their own, fingers numbered 1 to 5.

- Fingers used in the current step are filled in the hand colour.
- **Movement from the previous step** is drawn on the hand:
  - ring above a finger = keep holding that key
  - arrow above a finger = that finger moves left or right
  - dashed finger = lift
  - curved arrow under the palm = thumb under (mirrored for cross over), with a hand-shift arrow
- A one-line caption states the same thing in words: `1 moves down to B · 2 onto D · 5 holds G · 3 lifts`.
- An idle hand is dimmed, so "right hand only" is obvious at a glance.
- Later gestures to add: shift position, stretch, cross over.

### P3 · Prompt card
The single instruction: a large name (`G/B`), a function (`V · first inversion`) and an optional cue (`Thumb under`).
Below it sits the staff (P13). Only one prompt card is ever visible.

### P4 · Progression strip
A row of chord chips, each with Roman numeral above and chord name below. Current chip highlighted, completed chips ticked.
For scale drills the same strip shows scale degrees. Doubles as the step progress indicator.

### P5 · Transport
- Mode switch: **Wait** (advance when correct) or **Tempo** (metronome, timing judged).
- Tempo control, count-in, restart.
- **Loop** toggle: the drill repeats until switched off. Works in both modes; in Tempo mode the next pass starts on the
  next beat with no count-in, and the waterfall shows the start of the next pass coming. Switching Loop off ends the drill
  at the end of the current pass. The pass number and last pass score are shown, and the summary covers all passes.
- Hand selector: `L`, `R`, `Both`.

### P6 · Feedback
- Per step: the key itself turns green or red. No pop-ups during a drill.
- Running: accuracy and clean-step count, small and peripheral.
- End of drill: one summary card with accuracy, the steps that were missed, and exactly two actions: **Again** and **Next**.

### P7 · Device status pill
Always visible in the header: MIDI device name or "No keyboard, using mouse", plus an audio indicator.
Clicking opens device settings. A disconnect mid-drill pauses the drill.

### P8 · Key and scale picker
Circle of fifths as the picker for "which key am I in". Shows key signature and relative minor.
Also used as a teaching diagram in theory lessons.

### P9 · Label toggles
Chips that switch key labels between note names, finger numbers and scale degrees.
Turning labels **off** is a difficulty step, used by the curriculum for recall drills.

### P10 · Skill map
The curriculum as a grid of skills (rows = skill type, columns = keys). Each cell shows mastery: new, learning, solid, stale.
Replaces a linear lesson list, because freestyle needs breadth across keys.

### P11 · Theory card
A short explanation (two or three sentences plus one diagram) shown **after** the player has just played the thing it explains.

### P12 · Waterfall
A lane directly above the keyboard, sharing its key columns. Each expected note is a block that falls toward its key;
the bottom edge of the lane is the "play now" line.

- Block height is the note's length; the finger number sits at the bottom of the block, where it meets the key.
- Hand colour as elsewhere; current step is solid, upcoming steps are dimmed, hit turns green, missed turns red.
- **Wait mode**: the lane steps forward when the current step is played correctly. It is a preview of what comes next, with no time pressure.
- **Tempo mode**: the lane scrolls on the beat after a count-in; beat and bar lines are drawn across it. Each step is judged early / on the beat / late.
- Can be hidden with a label toggle (P9) for recall drills.
- Props: `exercise`, `playhead` (beats), `results`, `range`. No internal clock.

### P13 · Staff
The current drill in standard notation inside the prompt card: treble and/or bass clef, the whole drill laid out left to right,
current step highlighted, completed steps in green. Chord symbols above chords, finger numbers above scale notes,
as printed music does. Read-only; it exists so notation becomes familiar by association, not as something to sight-read.

## Screens

| Screen | Composition | Purpose |
| --- | --- | --- |
| Home | "Start today's session" button, P10 summary, P7 | One click to start practising |
| Practice | P3 + P13, P4, P2, P12, P1, P5, P6, P9, P7 | All guided drills |
| Explore | P1, P2, P8, live chord-name readout | Play anything; the app names the chord or scale and shows fitting notes |
| Jam | P4 (looping), P1 with scale tones lit and chord tones emphasised, P5 | Guided freestyle over a backing progression |
| Skill map | P10, P11 | Choose what to practise; see progress |
| Settings | Devices, audio latency test, keyboard range, label defaults | Setup |

## Practice modes

| Mode | Advances when | Used for |
| --- | --- | --- |
| **Wait** | The expected notes are down | Default. Learning shapes and fingerings. |
| **Tempo** | The beat arrives (waterfall scrolls, metronome clicks) | Timing and fluency once a shape is known. |
| **Recall** | Expected notes are down, with labels hidden | "Play D minor, first inversion" with nothing lit. |
| **Explore** | Never; nothing is expected | Naming what is played, building the ear to hand link. |
| **Jam** | The backing loop moves on | Freestyle with guard rails that are removed over time. |

Loop is a modifier on Wait, Tempo and Recall rather than a mode of its own. Later refinements: loop a selected range of steps
(for one awkward change), and raise the tempo automatically after a set number of clean passes.

## Session flow

1. Home → **Start session**. The app picks 4 to 6 drills: mostly due reviews, one new item.
2. Each drill: prompt, play, summary, next. No menus between drills.
3. Session end: what improved, what is due next time. Then Explore or Jam is offered as free time.

A session can be left at any drill boundary with nothing lost.
