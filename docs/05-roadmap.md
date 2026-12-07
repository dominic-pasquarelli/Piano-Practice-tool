# 05 · Roadmap

Each phase ends with something playable. Phases are small enough to stop after any one of them.

**Status:** phases 0 to 4 are built in the browser (home screen, session builder, skill map, Jam, recall, range loop, auto tempo-up),
plus a Settings screen with a latency test, stage 0 orientation drills, the stage 6 exit check, and part of stage 8's content
(harmonic minor and two-octave scales, seventh chords and seventh-chord progressions, left-hand shells, progressions in minor keys).
Jam has minor progressions, call and response, and stats. The app can be used from the keyboard alone, and an
accessibility pass (contrast, screen-reader text for the staff, arrow keys in button groups, reduced motion) is done.
It plays a recorded piano (CC0) with the synth as an option, and `pnpm desktop:package` builds a desktop installer with the app icon.
The fingerings and teaching choices were checked against published sources ([06-research.md](06-research.md)),
and the drills the research suggested were added. Clicks, Jam chords and call notes are scheduled ahead on the
audio clock (phase 3's "metronome on the audio clock"); Jam's Answer mode also judges rhythm.
Since then: practice time with streaks, a calendar, a daily goal and personal bests; sessions that last as long as you keep going; a Stats screen (improvement over time);
stage tests for stages 0 to 6 and 8 with two passes on two days, a two-strike send-back and spot checks ([07-gates.md](07-gates.md));
what you see chosen apart from timing; individual and global practice mixes; listening drills (major or minor,
play it back, clap back a rhythm, name intervals, major, minor or dominant 7th, the seventh chords, augmented and diminished 7th, name I, IV and V, and i, iv and V in minor, and say how a tune was played: loud or soft, getting louder or softer, smooth or detached, getting slower or faster) with a listening section in stage tests; sight-reading with a new tune each run, in major and minor keys, from one hand to passed between the hands to hands together, with dotted rhythms, 2/4 time and rests from stage 3, ties, 6/8 and tunes in the left hand later, and from stage 2 marked forte and piano, legato and staccato (from stage 4 also mezzo piano and mezzo forte, crescendo and diminuendo, and accents), judged from a MIDI keyboard's key speed and key releases, and touch drills on the five-finger pattern, the scale, left-hand broken chords and two-octave scales (legato and staccato, forte and piano, accents, crescendo and diminuendo); the player's keyboard size, with octave-button hints; and
MIDI buttons and pads assignable to actions (phase "Later": Launchkey pads for navigation, without LED feedback);
and pieces: folk tunes and famous themes set for stages 0 to 3 and real pieces as written from stage 4, opened as a reward when a stage test is passed.
Hardware checks in phase 0's exit are still open.
See [HANDOFF.md](HANDOFF.md) for exactly what exists, what is unverified and what comes next.

## Phase 0 · Vertical slice: press a key, see it, hear it
- pnpm workspace, TypeScript, Vite + React app, Electron shell that loads it.
- `input`: Web MIDI source, pointer source, computer-keyboard source behind `NoteSource`.
- `audio`: sampled piano behind `Instrument`.
- `ui`: design tokens with light / dark / auto theme, Keyboard primitive (P1), device status pill (P7).
- **Exit**: Launchkey key press lights the on-screen key and sounds, in the browser and in Electron.
  Latency measured on the real machine and written down.

## Phase 1 · First guided drill
- `theory`: notes, intervals, major and minor scales, triads.
- `fingering`: scale table and triad rules from the curriculum doc.
- `exercise-engine`: wait mode, step evaluator, results, whole-drill loop.
- `fingering`: `motionBetween` for hold / move / lift / thumb-under.
- `ui`: prompt card (P3) with staff (P13), hand diagram with motion cues (P2), progression strip (P4),
  waterfall in step-advance form (P12), feedback (P6), label toggles (P9).
- Content: stages 0 and 1.
- **Exit**: complete a five-finger drill and a C major scale drill end to end, with finger numbers shown.

## Phase 2 · Chords and progress
- `theory`: inversions, diatonic chords, Roman numerals, closest-voicing voice leading.
- `curriculum`: recipe format, stages 2 to 4.
- `progress`: mastery model, IndexedDB persistence, session builder.
- `ui`: home screen, skill map (P10), end-of-session summary.
- **Exit**: "Start session" produces a sensible 5 to 10 minute session two days in a row.

## Phase 3 · Time
- `audio`: metronome on the audio clock, count-in.
- `exercise-engine`: tempo mode, timing judgement; recall mode; gapless looping on the beat, range loop, auto tempo-up.
- `ui`: transport (P5); waterfall scrolling on the audio clock with beat lines and count-in.
- Content: stage 5.
- **Exit**: play I–V–vi–IV in three keys in tempo mode and get a timing report.

## Phase 4 · Freestyle
- `theory`: chord recognition from held notes, pentatonic and blues scales.
- Explore screen and Jam screen; backing loop (simple LH pattern or drums + bass).
- `ui`: key picker (P8), theory cards (P11).
- Content: stages 6 and 7.
- **Exit**: jam over a looping progression with fitting notes lit, then with the lights off.

## Phase 5 · Ship it
- Electron packaging and installers, offline samples, auto-update decision.
- Settings screen, latency test, accessibility pass, keyboard-only navigation.
- Content: stage 8.

## Later, unordered
- Webcam finger verification through `FingerObserver`.
- Launchkey pads: LED feedback (navigation from pads and buttons is built: Settings → Buttons on your keyboard).
- MIDI-thru to an external synth or DAW.
- Bass clef and grand staff for two-hand drills.
- Custom drills and progressions authored in the app.
- More real pieces: eleven are in, from Minuet in G to Clementi op. 36 no. 1, with two voices in a hand where printed,
  triplets, and pieces wider than 49 keys as written on bigger keyboards. Next: Türk, Gurlitt or Beyer typed in from
  public-domain scans, or more of Mutopia's public-domain catalogue beyond the Notebook.

## Testing approach
- `theory`, `fingering`, `exercise-engine`: table-driven unit tests; these are pure and should be near fully covered.
- `exercise-engine`: replay recorded `NoteEvent` streams as fixtures, including sloppy real playing.
- `ui`: one Playwright test per screen using the pointer source, so tests need no hardware.
