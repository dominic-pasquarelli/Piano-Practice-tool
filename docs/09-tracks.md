# Tracks, the skill tree, and lessons

Owner's choices, in their words where it matters:

- **Tracks on top of stages.** Stages 0–8 and their tests stay as they are. Drills are grouped into tracks, drawn as a tree.
- **Health, not points.** "Weak branches should be shown based on practice skills so that the downstream effect of
  forgetting areas or not practising can be shown and visualised easily as skills both improve and possibly degrade."
  There are still no points, levels or badges.
- **Pieces unlock from the track steps they need.**
- **Lessons: read, then play.** A short page, then 3–5 questions answered on the keyboard. Each lesson opens the drills
  that use it.
- **Triads: both.** Lessons on triads, and more triad drills.

## Tracks

Six tracks. Each drill belongs to exactly one. Pieces sit in their own column at the end.

| Track | What it trains | Drills |
|---|---|---|
| Technique | Hand shapes, fingering, both hands at once | orientation, five-finger patterns, scales, left-hand patterns, bass and chord tones |
| Reading | Playing from the staff | sight-reading |
| Listening | Hearing and naming | play it back, major or minor, intervals, chords by ear |
| Rhythm | Note lengths, the beat, counting | clap back; later, tapping rhythms read from the staff |
| Theory | How music is built: intervals, chords, keys | triads, inversions, chord kinds, chords of a key, progressions; most lessons |
| Touch | How notes are played: loud, soft, smooth, short, and the sustain pedal | touch drills (legato pedal from stage 5), and "How was it played?" by ear |

- **Where it is stored:** `DrillTemplate.track` in `catalog.ts`.
- **Defaults:** without a `track`, `trackOf` picks one from the recipe kind (the table above). A drill sets `track` only to
  differ from that.
- **Test:** every drill has a track, and every track has drills.

### Edges

The tree's edges are the drill-level prerequisites that unlocking already uses: `requires`, or else the drill before it on
its line. This is factored out of `prerequisites` as `drillRequires(d)`.

- Unlocking does not change, so stage tests and sessions behave as before.
- Edges can cross tracks. For example, "I – IV – V – I with bass" (Theory) needs the left-hand roots (Technique). This is
  how a weak area shows up somewhere else.

## Health

There are two numbers per skill (one drill, one key, one hand), both pure functions of its `SkillRecord` and `now`, in
`packages/progress/src/health.ts`.

**Level** (0–1) is how far along it is:

| State | Level |
|---|---|
| new | 0 |
| learning | 0.3 + 0.4 × (good runs among its last `SOLID_RUN`) / `SOLID_RUN` |
| solid or stale | 1 |

**Health** (0–1) is how well it is kept. It is tied to the timings mastery already uses, so the tree and the Keys grid
never disagree:

- **Until the review is due:** 1.
- **From due to stale** (`staleAt`, the moment `masteryOf` turns solid into stale): it slips in a straight line to 0.7.
- **After stale:** it halves its distance to 0.3 every 14 days.

```
staleAt = max(lastPlayed + STALE_AFTER_MS, dueAt(r) + STALE_GRACE_MS)
now ≤ due:            1
due < now ≤ staleAt:  1 − 0.3 × (now − due) / (staleAt − due)
now > staleAt:        0.3 + 0.4 × 0.5 ^ ((now − staleAt) / 14 days)
```

What this means in practice:

- **A stale skill is never strong,** and a solid one is never weak.
- **A young skill** (due a day after it was played):
  - fading after about 10 days unplayed;
  - weak after about 3½ weeks.
- **A skill on its 16-day interval:**
  - fading only after about 3 weeks;
  - weak after about 5.
- **Learning skills fade by the same rule.** "You were learning this, then stopped" shows up.

Bands (thresholds are constants, to tune after use):

| Band | Health |
|---|---|
| strong | ≥ 0.8 |
| fading | ≥ 0.55 |
| weak | < 0.55 |

### A node's health

A drill's node combines its skills:

- **level:** the mean over all its skills (keys × hands). This is how much of the drill is learned: the fill.
- **health:** the mean over its started skills only. This is how well what was learned is kept: the colour.
- **weakest:** the started skill with the least health. "Refresh" opens it in Practice.

A node with no started skills has no health. It is shown as new, or as locked while its prerequisites are not learned.

### Downstream

- **Weak:** a node whose health band is weak.
- **At risk:** an open or started node that is built on a weak node, or on a node at risk that is not strong itself.
  - A strong node in between shows the base is holding up, so the risk stops there. Without this rule, one weak first
    drill put the whole tree at risk (106 nodes in the first try), which said nothing.
  - Locked nodes are never at risk: they are not in play yet.
  - It shows a red "!" on the node, and "built on Finger numbers, which is weak" in its name.
- **Edges** that carry the risk (from a weak node, or from a node at risk that is not strong, into a node at risk) are
  drawn red and dashed.
- **The panel**, with nothing selected, names the weak node with the most built on it as the one to refresh first,
  with a Refresh button.
- **Track headers** count weak and at-risk nodes.
- **Shown as learning:** a node with nothing learned yet that is kept up shows as learning (blue), not strong. Once it
  is left to fade, it shows fading or weak, so an abandoned start still shows.

### Trend: growing and fading over time

`HealthLogStore` (progress, `ppt.health.v1`) stores each drill's level and health once a day: when the app opens, and again after each run,
which overwrites today's entry. It keeps 120 days.

- **The node** shows ▲ or ▼ when level or health moved by 0.05 or more since the entry 7 days back.
- **The node's panel** shows both lines over the last 8 weeks.

Days the app is not opened simply have no entry. The trend compares against the latest entry from 7 or more days back.
The log is needed because records keep only the present: health in the past cannot be worked out from them.

## The tree

`buildSkillTree(...)` in `packages/session/src/tree.ts` (beside `buildSkillMap`) is pure and returns:

```ts
interface TreeNode {
  id: string; kind: 'drill' | 'lesson' | 'piece'; title: string; track: TrackId | 'pieces'; stage: number;
  state: 'locked' | 'new' | 'started' | 'done';           // done: lessons read and answered, pieces learned
  level: number; health: number | null; band: 'strong' | 'fading' | 'weak' | null;
  trend?: { level: number; health: number };              // change since 7 days back
  weakest?: string;                                       // skill id for Refresh
  upstream: string[]; downstream: string[];               // direct edges
  risk: string[];                                         // weak nodes upstream, nearest first
}
interface SkillTreeModel { tracks: { id; title; blurb; weak: number; atRisk: number }[]; stages: number[]; nodes: TreeNode[]; edges: [from, to][] }
```

### Drawing

`SkillTree` (packages/ui) is driven only by props, and its layout is a pure helper, `treeLayout`, which is unit-tested.

- **Grid:** one column per track, plus Pieces. One band per stage, top to bottom, so tracks sit on top of the stages.
  Nodes in a cell keep curriculum order.
- **Node shapes:**
  - drill: a rounded box;
  - lesson: a box with a thick left edge, like a book's spine;
  - piece: a note shape.
- **Level:** a bar along the node's foot, and "4/24" (skills learned of all its keys and hands) in its status line.
- **Colour:** the health band sets the border colour.
- **Not colour alone:** weak is also hatched, and fading is dashed. Every node's name and state are in text.
- **Locked nodes** are outlined and muted.
- **Edges:**
  - Edges inside a track are faint. Edges across tracks show only for the selected node.
  - Weak branches always show.
  - Selecting a node lights up everything it is built on, and what is built on it directly. Lighting the whole
    downstream lit most of the tree.
- **Colours** are tokens in `styles.css`: `--health-strong`, `--health-fading`, `--health-weak`, `--health-none`. They are
  set for light and dark, and checked with the palette validator.
- **Lists view:** a toggle shows each track as a list, with each node's state, health and "built on" in words. This is
  the screen-reader and narrow-screen view.

### In the app

The Skill map screen gets two views: **Tree** (the default) and **Keys** (the current drill × key grid).

Selecting a node opens a panel with:

- its health and level in words, with the trend;
- the keys it is learned in;
- what it is built on, and what is built on it;
- **Refresh** (the weakest skill) or **Practise** (the next unlocked skill);
- for lessons, **Read the lesson** or **Read it again**;
- for pieces, the hands.

## Pieces

`Piece.needs` lists the track steps a piece needs, as drill or lesson ids. It defaults to `uses`.

- **When it opens:** a piece opens when every need is learned in its first key, or when its stage's test is passed. So
  stage tests still open pieces, and going down a track can open them sooner.
- **Test:** each piece needs at least one drill from its own stage or later, so no piece opens far ahead of its
  difficulty.
- **Health:** a piece's node uses the same formula over its hands.

## Lessons: read, then play

Lessons are data, in `packages/curriculum/src/lessons.ts`:

```ts
interface Lesson {
  id: string; track: TrackId; stage: number; title: string;
  requires?: string[];       // lessons before it
  opens: string[];           // drills that need it done before their first skill unlocks
  page: LessonBlock[];
  questions: LessonQuestion[];   // 3 to 5
}
type LessonBlock =
  | { kind: 'text'; text: string }
  | { kind: 'keys'; notes: string[]; caption?: string }    // keys lit and named, e.g. 'Eb4'
  | { kind: 'staff'; notes: string; hand?: Hand; key?: string; time?: string; caption?: string }   // piece notation
  | { kind: 'listen'; notes: string; caption: string };    // a button that plays it; chords in <angle brackets>
interface LessonQuestion {
  prompt: string; notes: string[];   // with octaves, e.g. 'F#4'
  together?: boolean;                // a chord
  exact?: boolean;                   // the octave counts; otherwise any octave will do
  lowest?: boolean;                  // a chord whose first note must be the lowest: an inversion
  show?: staff block;                // a staff to read the answer from
  hint: string;                      // said after a wrong answer
}
```

`lessonStaff(block)` turns a staff block into steps for `Staff`, with fingers from the thumb on the lowest note (right
hand) or the highest (left). `lessonSound(notes)` turns a listen block into notes for the player.

### Answering

A question is answered by playing its notes:

- **In order:** as many notes as it asks, in any octave unless it is `exact`.
- **A chord:** its different notes, held together or played one after another (a mouse plays one key at a time). With
  `lowest`, the lowest key played must be its first note.

All pure, in `lessons.ts`: `answerReady(q, played)` says when enough is played to mark, `checkAnswer(q, played)` marks it,
and `playedCount` and `answerLength` give "2 of 3 notes played". A wrong answer shows the hint and clears the try; **Show
me** lights the answer's keys, named, and it still has to be played. Each question must be answered right to go on. A
lesson is done when the last one is.

### Records

`LessonStore` (progress) keeps when each lesson was first and last done, under `ppt.lessons.v1`.

- Lessons do not fade, and the health log leaves them out. What they teach is kept up by the drills they open.
- A done lesson can be read again any time.
- Unlocking takes a `lessonDone` check, injected like `StageOpen` (`drillOpen`, `isUnlocked`, `planSession`,
  `buildSkillMap`, `buildSkillTree`). Its default is "all done", so code that does not pass one is unchanged.
- A drill already started is never locked again: its next keys open as before, lesson or not.

### In the app

- **Home:** "Lessons ready" lists each lesson that is all that keeps a drill shut (`readyLessons`), with **Read**.
- **Skill tree:** lessons are nodes in their track, with edges to the drills they open. The panel says what a lesson
  needs first and what it opens, with **Read the lesson** or **Read it again**. A drill a lesson keeps shut says so.
- **Keys view:** a locked chip says which lesson it waits for.
- **The lesson screen:** the page (`LessonPage` in ui: text, lit keys that sound when pressed, staves, listen buttons),
  then the questions on the full keyboard, then what it opened, with **Practise** for each drill now open. Leaving goes
  back to the screen it was opened from.

### First lessons

| Lesson | Track | Stage | Opens |
|---|---|---|---|
| Notes on the keyboard | Theory | 0 | orient.find |
| The staff: clefs and middle C | Reading | 1 | sight.five |
| Note lengths and the beat | Rhythm | 1 | clap.1 |
| Half steps, whole steps, and intervals | Theory | 1 | five.minor, hear.int1 |
| Key signatures | Reading | 2 | sight.rhythm |
| Triads: root, third and fifth | Theory | 3 | triad.mm, hear.triad |
| Inversions | Theory | 3 | triad.I, triad.broken |

Later lessons:

- the major scale pattern;
- time signatures and eighth notes;
- loud and soft, smooth and short;
- chords of a key;
- cadences;
- seventh chords;
- minor keys;
- 6/8.

## More triad drills

All work in all 12 keys. Built so far:

| Drill | Stage | Track | What it is |
|---|---|---|---|
| `triad.mm` Major and minor triads | 3 | Theory | `chordKinds` with `back`: C, Cm, C. The third moves a half step down and back. Opened by the triads lesson. |
| `triad.broken` Broken triads in each position (I) | 3 | Theory | `brokenTriad`: low, middle, top, middle, in root position, first and second inversion and root position an octave up, then the root held; fingered as the block chords. Opened by the inversions lesson, after `triad.I`. |
| `diatonic.inv1`, `diatonic.inv2` Chords of the key in first / second inversion | 4 | Theory | `diatonic` with `inversion`: I to vii° and I again, all in one inversion. The first chord's lowest note sits where root position's root does, so they climb no higher than root position. |
| `kinds.triads` Augmented, major, minor, diminished | 4 | Theory | Moved from stage 8, after `diatonic`, where the diminished vii° first appears. `kinds.sevenths` (stage 8) now needs `seventh.diatonic` and it. |

Order on the playing line: `triad.mm` → `triad.I` → `triad.vi` → `diatonic` → `diatonic.inv1` → `diatonic.inv2`;
`triad.broken` branches from `triad.I`, `kinds.triads` from `diatonic`, and `prog.1451` still follows `diatonic`.
The stage tests are unchanged.

**Arpeggios** (recipe kind `arpeggio`), in the **Technique** track beside the scales rather than Theory, since they
are played like scales: `arp.major` (after `triad.broken`) and `arp.minor` (after it and `triad.mm`) at stage 4, one
octave up and down; `arp2.major` (after `scale2.updown`) and `arp2.minor` at stage 8, two octaves, starting where a
two-octave scale starts so they fit 49 keys. Fingering is `arpeggioFingering`, checked against published charts as
the scales' were (docs/06-research.md, section 4).

## Order of work

1. Health and the log (progress), with tests. Done.
2. Tracks data and `drillRequires` (curriculum), with tests. Done.
3. `buildSkillTree` (session), with tests. Done.
4. `treeLayout` and `SkillTree` (ui), with tests. Done.
5. Wiring, e2e and screenshots. Done.
6. Lessons: the first seven. Done.
7. Triad drills and arpeggios. Done.
8. `Piece.needs`.
