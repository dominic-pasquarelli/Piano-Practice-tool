# 02 · Architecture

## Stack

| Layer | Choice | Why |
| --- | --- | --- |
| Language | TypeScript (strict) | Theory and fingering logic is data-heavy and benefits from types. |
| UI | React + Vite | Component model maps directly to the UI primitives; fast dev loop. |
| MIDI | Web MIDI API | Same code in browser and Electron. No native module. |
| Audio | Web Audio API, sampled piano (Tone.js `Sampler` or `smplr`) | Standalone sound, no native module. |
| Notation | VexFlow, wrapped by one `ui` primitive | Staff rendering is a solved problem; keep it behind our own props so it can be swapped. |
| Styling | CSS custom properties as design tokens; `data-theme` on the root | Light, dark and auto themes without touching components. |
| Desktop | Electron, as a thin shell around the web build | Installed app; grants MIDI permission without a prompt; works offline. |
| Storage | IndexedDB behind a small repository interface | Works in both targets; swappable later. |
| Tests | Vitest for core packages, Playwright for the practice screen | Core logic is pure and cheap to test. |
| Repo layout | pnpm workspaces | Each module is its own package with an explicit public API. |

## Module map

Dependencies point downward only. Nothing in `packages/` imports from `apps/`.
The top four packages are pure TypeScript with no DOM, so they can be reused in another project
or run in a test without a browser.

```
apps/
  web/                React app: screens, routing, wiring
  desktop/            Electron main process + preload; loads the web build

packages/
  theory/             notes, intervals, scales, chords, keys, Roman numerals, voicings   (pure)
  fingering/          finger assignment for scales, chords and transitions                (pure)
  exercise-engine/    exercise model, step sequencer, evaluator, scoring                  (pure)
  curriculum/         lessons and exercises as data; unlock graph; stage tests, listening rounds and pieces as data  (pure data)
  input/              NoteSource adapters: Web MIDI, computer keyboard, on-screen clicks; keyboard range; MIDI controls
  audio/              Instrument (sampler), metronome, audio clock
  progress/           per-skill mastery, review schedule, persistence
  session/            today's session plan and the skill map, from progress + curriculum  (pure)
  gates/              stage tests: when they open, building, scoring, send-back, spot checks; practice mixes  (pure + a store)
  ui/                 presentational primitives (Keyboard, HandDiagram, Waterfall, Staff, ...); no app state
  lilypond/           tooling: reads LilyPond sources and writes pieces in the curriculum's notation  (pure; not used by the app)
```

```
            apps/web ──────────────── apps/desktop
               │
   ┌───────────┼───────────┬───────────┬──────────┬──────────┐
   ui        input       audio       gates     session   (and below)
   │                                   │  ╲        │
   │                                   │   ╲───────┤
   │                               progress    curriculum
   │                                               │
   └──────────── exercise-engine ──────────────────┘
                      │
                  fingering
                      │
                   theory
```

`gates` and `session` both read `curriculum` (the drills and the stage tests as data) and `progress` (through
`ProgressView`); neither depends on the other. `progress` depends on nothing but its own time helpers.

### Responsibilities and boundaries

| Package | Owns | Must not know about |
| --- | --- | --- |
| `theory` | Pitch maths, spelling, scale and chord construction, chord recognition from a note set. | Fingers, MIDI devices, UI. |
| `fingering` | Scale fingering tables; rule-based chord fingering by hand and inversion; thumb-under / cross-over cues. | How notes arrive, how they are drawn. |
| `exercise-engine` | A state machine: given an exercise and a stream of note events, emit step results. | React, Web MIDI, audio. |
| `curriculum` | What to practise and in what order. Declarative. | How exercises are evaluated. |
| `input` | Turning devices into one normalised event stream. The player's key range (sizes, octave buttons) and MIDI controls (which button or pad does what; drum-channel notes). | Exercises. |
| `audio` | Making sound with low latency; metronome scheduling. | Exercises, UI. |
| `progress` | What the player has mastered; what is due for review. | UI. |
| `session` | Which skills to practise today (refresh items, due reviews, one new skill, top-up) and each skill's map state (locked / open / mastery). Stages open through a `StageOpen` function passed in. | UI, storage, the test rules: it reads a `ProgressView`. |
| `gates` | Stage tests: when one opens, building and scoring it, two passes on two days, the two-strike send-back, spot checks, refresh items; practice mixes (individual and global). `GateStore` keeps the record. | UI, audio, devices. |
| `ui` | Drawing. Every primitive is driven entirely by props. | Engine internals, storage. |
| `lilypond` | Reading a LilyPond staff and writing it in the piece notation, listing what was changed. Used when adding a piece, not by the app. | The curriculum's types: it writes text that `parsePart` then checks. |

## Core contracts

These types are the seams between modules. Getting them right matters more than any implementation.

```ts
// input → everything
type NoteEvent = {
  kind: 'on' | 'off';
  midi: number;            // 0-127
  velocity: number;        // 0-1
  time: number;            // ms, performance.now() timebase
  source: string;          // 'webmidi:Launchkey 49' | 'keyboard' | 'pointer'
};

interface NoteSource {
  readonly id: string;
  subscribe(listener: (e: NoteEvent) => void): () => void;
}

// fingering
type Hand = 'L' | 'R';
type Finger = 1 | 2 | 3 | 4 | 5;        // 1 = thumb, both hands
type FingeredNote = { midi: number; hand: Hand; finger: Finger };

// exercise-engine
type Step = {
  expect: FingeredNote[];               // one note = sequence step, several = chord step
  beat?: number;                        // only used in tempo mode
  label?: string;                       // 'G/B', 'thumb under'
};

type Exercise = {
  id: string;
  skill: string;                        // key into progress, e.g. 'scale.major.C.RH'
  title: string;
  steps: Step[];
  mode: 'wait' | 'tempo';
  tempo?: number;
  repeat?: 'once' | 'loop' | { from: number; to: number };   // loop the whole drill or a range of steps
};

type StepResult = {
  stepIndex: number;
  pass: number;                         // 0-based repetition count when looping
  correct: boolean;
  wrongNotes: number[];                 // pressed but not expected
  timingMs?: number;                    // tempo mode: signed offset from the beat
  fingerCheck?: 'ok' | 'wrong' | 'unknown';   // 'unknown' unless a FingerObserver is attached
};

// audio
interface Instrument {
  noteOn(midi: number, velocity: number): void;
  noteOff(midi: number): void;
}
```

### Hand motion

The hand diagram shows how to get from the previous step to the current one. That is derived, not authored:

```ts
type FingerMove = 'hold' | 'left' | 'right' | 'place' | 'lift';
type HandMotion = {
  hand: Hand;
  fingers: Partial<Record<Finger, FingerMove>>;
  gesture?: 'thumb-under' | 'cross-over' | 'shift' | 'stretch';
  caption: string;                      // '1 moves down to B · 5 holds G'
};

// fingering package
function motionBetween(prev: Step | null, next: Step): HandMotion[];
```

### One clock for waterfall and judging

The waterfall and the evaluator read the same `playhead` (in beats). In Wait mode the playhead jumps to the
current step; in Tempo mode it follows the audio clock. The waterfall is therefore a pure function of
`(exercise, playhead, results)` and has no timing logic of its own.

### The webcam opening

Fingering verification is deferred, but the seam exists from day one so that adding it later touches
one package and no existing code:

```ts
interface FingerObserver {
  // Best guess at which finger is on a key right now; null when not confident.
  fingerOn(midi: number, at: number): { hand: Hand; finger: Finger; confidence: number } | null;
}
```

The evaluator accepts an optional `FingerObserver`. Without one, `fingerCheck` is always `'unknown'`
and the UI simply does not show a finger verdict.

### Exercises are generated, not hand-written

`curriculum` stores compact recipes, and `theory` + `fingering` expand them into steps:

```ts
{ kind: 'scale', key: 'G', quality: 'major', hand: 'R', octaves: 1, direction: 'up-down' }
{ kind: 'progression', key: 'C', numerals: ['I', 'V', 'vi', 'IV'], hand: 'R', voicing: 'closest' }
```

One recipe type covers all twelve keys, so adding a key or a progression is a one-line content change.

## Platform notes

- **Web MIDI**: Chrome and Edge support it directly; Firefox asks for a site permission; Safari does not support it.
  It needs a secure context (`https://` or `localhost`).
- **Electron**: the main process grants the `midi` permission through the session permission handlers,
  so there is no prompt. Renderer runs with `contextIsolation` on and no Node integration; the preload exposes nothing in phase 0.
- **Launchkey 49**: 49 keys, MIDI notes 36 to 84 at the default octave setting (to be confirmed on the device).
  The octave buttons shift the range and the app cannot read that setting, so the on-screen keyboard scrolls to follow the notes it actually receives.
- **Latency budget**: target under about 20 ms from key press to sound. `AudioContext({ latencyHint: 'interactive' })`,
  samples decoded up front, no work on the main thread between MIDI event and `noteOn`.
