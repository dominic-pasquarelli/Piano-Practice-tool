# Piano Practice Tool

A desktop/browser trainer for learning to play piano **freely**, not just learning songs:
finger position first, then scales, chords and chord progressions, built around a
Novation Launchkey 49. Pieces of real music open as a reward as each stage is passed.

Status: **working first version**. Guided drills in all 12 keys; what you see (lit keys, staff only, memory)
chosen apart from timing (Wait / Tempo); listening drills (major or minor, play it back, clap back a rhythm, name intervals, major, minor or dominant 7th, the seventh chords, augmented and diminished 7th, name I, IV and V, and i, iv and V in minor, and say how a tune was played: loud or soft, getting louder or softer, smooth or detached, getting slower or faster); sight-reading with a new tune every run, in major and minor keys, from one hand to passed between the hands to hands together, with dotted rhythms, 2/4 time and rests from stage 3, ties, 6/8 and tunes in the left hand later, and from stage 2 marked forte and piano, legato and staccato (from stage 4 also mezzo piano and mezzo forte, crescendo and diminuendo, and accents), judged from a MIDI keyboard's key speed and key releases, and touch drills on the five-finger pattern, the scale, left-hand broken chords and two-octave scales (legato and staccato, forte and piano, accents, crescendo and diminuendo); a daily session that lasts as long as you keep going, a skill map,
stage tests (stages 0 to 6 and 8) that have to be passed on two days before the next stage opens, pieces that each passed test opens
(folk tunes and famous themes for stages 0 to 3, then real pieces as written: minuets, a musette, a polonaise, a march and a Clementi sonatina, two voices in a hand and triplets where printed; all public domain), individual and global practice mixes,
practice time with streaks, a calendar and personal bests, statistics, Explore and Jam screens, and Settings for your keyboard's size, its buttons and pads,
and a latency test. Progress is saved locally. See [docs/HANDOFF.md](docs/HANDOFF.md) for what is done and what is next.

## Install

Download the installer for Windows, macOS or Linux from the
[releases page](https://github.com/dominic-pasquarelli/Piano-Practice-tool/releases/latest).
[docs/INSTALL.md](docs/INSTALL.md) walks through the first open (the app is not code-signed yet) and how updates work.

## Run it from the source

Needs Node 22+ and pnpm 10+.

```bash
pnpm install
```

```bash
pnpm dev
```

Then open http://localhost:5173 in Chrome or Edge (Web MIDI is not available in Safari).
Plug in the keyboard and allow MIDI access; without one, click the on-screen keys or use
`A S D F G H J K` (white keys) and `W E T Y U` (black keys).

| Command | What it does |
| --- | --- |
| `pnpm dev` | Web app with hot reload |
| `pnpm build` | Production build into `apps/web/dist` |
| `pnpm test` | Unit tests for the core packages |
| `pnpm e2e` | Browser tests (Playwright) for the web app, including accessibility checks; starts its own dev server on port 5174 |
| `pnpm typecheck` | TypeScript check across the workspace |
| `pnpm desktop` | Build the web app and open it in Electron |
| `pnpm desktop:dev` | Open Electron against the running dev server |
| `pnpm desktop:package` | Build an installer for this computer's system into `apps/desktop/release` (Windows: one-click installer, macOS: DMG and zip for Apple Silicon and Intel, Linux: AppImage) |
| `pnpm desktop:smoke` | Launch the unpacked desktop build and check that it loads, with its update bridge, icons, the recorded piano and storage working |

Installers are built on the system they are for: build the Windows installer on Windows and the DMG on a Mac.
Releases are built on all three by GitHub Actions when a version tag is pushed (`.github/workflows/release.yml`;
see *Releasing* in [docs/HANDOFF.md](docs/HANDOFF.md)), and installed copies update from them.
They are not code-signed, so Windows SmartScreen and macOS Gatekeeper ask for confirmation the first time.
`pnpm --filter @ppt/desktop package:dir` builds the app without an installer, which is what `desktop:smoke` launches.
The app icon's source is `apps/web/public/icon.svg`; after changing it, run `pnpm --filter @ppt/desktop icons` to redraw the PNGs.

The browser tests need Playwright's Chromium once per machine:

```bash
pnpm --filter @ppt/web exec playwright install chromium
```

## Layout

```
apps/web           React app: Home, Practice, Skill map, Pieces, Explore, Jam, Stats, Settings and the stage test screens
apps/web/e2e       Playwright smoke tests (keyboard and on-screen input, no hardware needed)
apps/desktop       Electron shell around the web build
packages/theory            notes, scales, chords, Roman numerals, voice leading   (pure)
packages/fingering         fingering tables, hand-motion derivation               (pure)
packages/exercise-engine   drill state machine, latency tap test, echo and rhythm scoring, look-ahead (pure)
packages/curriculum        drill recipes, the catalogue, stage tests and listening rounds as data, pieces, Jam progressions (pure)
packages/input             Web MIDI, computer keyboard, on-screen keys; your keyboard's range; MIDI controls
packages/audio             sampled and synthesised piano, metronome, scheduling on the audio clock
packages/progress          per-skill mastery and review schedule, persisted locally
packages/session           today's session plan and the skill map model (pure)
packages/gates             stage tests, send-back, spot checks and practice mixes (pure, plus its store)
packages/ui                Keyboard, Waterfall, Staff, HandDiagram, SessionList, SkillMap + tokens
packages/lilypond          tooling: LilyPond sources to pieces (ly2piece); not used by the app
mockup/            the original single-file design mockup (reference only)
```

## Credits

The recorded piano is **Upright Piano KW** from the [FreePats project](https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html),
recorded by Gonzalo and Roberto from a Kawai upright piano and released under CC0 1.0 (public domain).
The files and notes on how they were converted are in `apps/web/public/samples/upright-kw/`.
A synthesised piano is also built in; choose between them in Settings.

## Docs

| Doc | What it covers |
| --- | --- |
| [docs/01-scope.md](docs/01-scope.md) | Goals, non-goals, decisions made, open questions |
| [docs/02-architecture.md](docs/02-architecture.md) | Stack, module boundaries, core data contracts |
| [docs/03-ui-primitives.md](docs/03-ui-primitives.md) | UI/UX primitives, screens, practice modes |
| [docs/04-curriculum.md](docs/04-curriculum.md) | Learning path from near-beginner to freestyle |
| [docs/05-roadmap.md](docs/05-roadmap.md) | Phased build plan with exit criteria |
| [docs/06-research.md](docs/06-research.md) | Fingerings and teaching choices checked against published sources |
| [docs/07-gates.md](docs/07-gates.md) | Stage tests, sending back, spot checks, and ways to practise: the research and the owner's decisions |
| [docs/08-hardware-check.md](docs/08-hardware-check.md) | Step-by-step check on a real keyboard |
| [docs/09-tracks.md](docs/09-tracks.md) | Tracks, the skill tree with health, lessons, more triad drills |
| [docs/INSTALL.md](docs/INSTALL.md) | Installing the desktop app on Windows, macOS or Linux, updates, where progress is kept |
| [docs/HANDOFF.md](docs/HANDOFF.md) | Current state, known gaps, next steps |
