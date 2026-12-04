# Piano Practice Tool

A desktop/browser trainer for learning to play piano **freely** rather than learning songs:
finger position first, then scales, chords and chord progressions, built around a
Novation Launchkey 49.

Status: **planning**. No application code yet.

| Doc | What it covers |
| --- | --- |
| [docs/01-scope.md](docs/01-scope.md) | Goals, non-goals, decisions made, open questions |
| [docs/02-architecture.md](docs/02-architecture.md) | Stack, module boundaries, core data contracts |
| [docs/03-ui-primitives.md](docs/03-ui-primitives.md) | UI/UX primitives, screens, practice modes |
| [docs/04-curriculum.md](docs/04-curriculum.md) | Learning path from near-beginner to freestyle |
| [docs/05-roadmap.md](docs/05-roadmap.md) | Phased build plan with exit criteria |
| [mockup/index.html](mockup/index.html) | Clickable mockup of the core practice screen |

## Trying the mockup

Open `mockup/index.html` in Chrome or Edge. It is a single self-contained file.
It shows the prompt with staff notation, hand diagram with movement cues, waterfall and keyboard,
in Wait and Tempo modes, with a light / dark / auto theme switch.
Click the on-screen keys, use the computer keyboard (`A S D F G H J K` = C4 to C5,
`W E T Y U` = black keys), or plug in the Launchkey and allow MIDI access.
