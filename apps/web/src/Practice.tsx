import { type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DRILLS, type HandChoice, drillById, expand, freshSeed, isListening, isSightReading, keyFor } from '@ppt/curriculum';
import { DEFAULT_RAMP, rampTempo } from '@ppt/exercise-engine';
import { keysIn } from '@ppt/input';
import { type Finger, type Hand, GESTURE_LABEL, motionBetween } from '@ppt/fingering';
import { type Sight, partWeight, solidCount } from '@ppt/progress';
import { noteName, pitchName, spellMidi } from '@ppt/theory';
import { HandDiagram, KeepCase, type KeyMark, Keyboard, Staff, TouchSummary, Waterfall, type WaterfallHandle, keyNamer, marksKey } from '@ppt/ui';
import { LearnedNote } from './LearnedNote';
import { ListeningPractice } from './ListeningPractice';
import { PracticeAside } from './PracticeAside';
import { SessionNext } from './SessionNext';
import { keysBaseFor } from './keysBase';
import { fitHint, spanOf, useKeyRange } from './keyRange';
import { prefersReducedMotion, usePersistent } from './hooks';
import { gates, keyboard, pointer, practiceLog, progress } from './services';
import { useActions } from './actions';
import { type AttemptInfo, useDrill } from './useDrill';
import { type SessionControls, listItems } from './useSession';

const HAND_BUTTONS: [HandChoice, string][] = [['L', 'L'], ['R', 'R'], ['B', 'Both']];
/** Wait: advance when right. Tempo: on the beat. ('recall' is how "from memory" was saved before Show existed.) */
type Timing = 'wait' | 'tempo';
const TIMINGS: [Timing, string, string][] = [
  ['wait', 'Wait', 'Advance when the right notes are down'],
  ['tempo', 'Tempo', 'Play on the beat with the metronome'],
];
/** What is shown: lit keys (guided), the staff alone (reading), or nothing (from memory). */
const SIGHTS: [Sight, string, string][] = [
  ['keys', 'Keys', 'Lit keys, note names and the waterfall: guided practice'],
  ['staff', 'Staff only', 'Read it from the staff: no lit keys, names or waterfall'],
  ['memory', 'Memory', 'Play from the name alone: nothing on the keys or the staff'],
];
type Range = { from: number; to: number };
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

export interface PracticeProps {
  keyName: string;
  onKey: (k: string) => void;
  /** Drill and hand chosen in the library (or on the skill map); a session item overrides both. */
  drillId: string;
  onDrill: (id: string) => void;
  handPref: HandChoice;
  onHand: (h: HandChoice) => void;
  session: SessionControls;
  /** Go to the next drill of the session (or finish it after the last one). */
  onSessionNext: () => void;
  onSessionEnd: () => void;
  /** After the session's last drill: add more drills to it. */
  onKeepGoing: () => void;
  /** Player's measured latency from Settings; tempo mode judges notes this much earlier. */
  offsetMs?: number;
}

/** Practice: a listening drill gets the listening player, every other drill the drill player. */
export function Practice(props: PracticeProps): ReactElement {
  const item = props.session.active ? props.session.active.items[props.session.active.index] : null;
  const template = (item && drillById(item.drill)) || drillById(props.drillId) || DRILLS[0];
  return isListening(template) ? <ListeningPractice {...props} template={template} /> : <DrillPractice {...props} />;
}

function DrillPractice(props: PracticeProps): ReactElement {
  const { keyName, onKey, session, onSessionNext, onSessionEnd, onKeepGoing, drillId, onDrill: setDrillId, handPref, onHand: setHand, offsetMs = 0 } = props;
  // In a session the item decides drill, key and hand (and, for refresh and mix items, how it is played);
  // otherwise the library, key picker and the Show and Timing buttons do.
  const active = session.active, item = active ? active.items[active.index] : null;
  const [savedMode, setMode] = usePersistent<Timing | 'recall'>('ppt.mode', 'wait');
  const [sight, setSight] = usePersistent<Sight>('ppt.see', savedMode === 'recall' ? 'memory' : 'keys');
  const mode: Timing = item?.timing ?? (savedMode === 'tempo' ? 'tempo' : 'wait');
  useEffect(() => { if (savedMode === 'recall') setMode('wait'); }, [savedMode, setMode]);
  const [bpm, setBpm] = usePersistent('ppt.bpm', 60);
  const [loop, setLoop] = usePersistent('ppt.loop', false);
  const [speedUp, setSpeedUp] = usePersistent('ppt.speedUp', false);
  const [show, setShow] = usePersistent('ppt.show', { fall: !prefersReducedMotion(), names: true, fingers: true });

  const template = (item && drillById(item.drill)) || drillById(drillId) || DRILLS[0];
  const key = item?.key ?? keyFor(template, keyName);
  const hand = item ? item.hand : template.hands.includes(handPref) ? handPref : template.hands[0];
  // Sight-reading: a new tune for every run, so it is always read from the staff.
  const fresh = isSightReading(template);
  const [variant, setVariant] = useState(freshSeed);
  const newTune = (): void => setVariant(freshSeed());
  // The player's own keyboard: the on-screen keyboard spans it, and says which octave button reaches the drill; a
  // piece too wide for it is played with its bars for a smaller keyboard.
  const { device, view } = useKeyRange();
  const keys = keysIn(device);
  const exercise = useMemo(() => expand(template, key, hand, { ...(fresh ? { variant } : {}), keys }), [template, key, hand, fresh, variant, keys]);
  /** What a drill is always played from, whatever is picked: the name alone (finding notes), or the staff (sight-reading). */
  const fixedSight: Sight | null = template.recall ? 'memory' : fresh ? 'staff' : null;
  /** A refresh item in a session is played the way it was tested; otherwise the player chooses. */
  const shown: Sight = fixedSight ?? (item?.see === 'memory' || item?.see === 'staff' || item?.see === 'keys' ? item.see : sight);
  /** From memory, or a drill that is always played from the name alone (finding notes). */
  const recall = shown === 'memory' || !!template.recall;
  /** Reading: the staff, and nothing on the keys. */
  const reading = shown === 'staff' && !recall;
  const guided = !recall && !reading;
  const waterfall = useRef<WaterfallHandle>(null);

  // Loop part of a drill: click a chip to start the part, another to end it. Cleared when the drill changes.
  const [part, setPart] = useState<{ range: Range; open: boolean } | null>(null);
  useEffect(() => setPart(null), [exercise]);
  const range = part?.range ?? null;
  const pickChip = (i: number): void => {
    if (part?.open && i !== part.range.from) setPart({ range: { from: Math.min(i, part.range.from), to: Math.max(i, part.range.from) }, open: false });
    else if (part?.open) setPart(null);
    else { setPart({ range: { from: i, to: i }, open: true }); setLoop(true); }
  };

  // Speed up: count clean passes in tempo mode and raise the tempo after DEFAULT_RAMP.after of them.
  const streak = useRef(0);
  useEffect(() => { streak.current = 0; }, [exercise, mode, range?.from, range?.to]);
  const { record } = session;
  const onAttempt = useCallback(({ accuracy, end, partial, steps: played }: AttemptInfo) => {
    if (end === 'pass' && speedUp && mode === 'tempo') {
      const next = rampTempo(bpm, streak.current, accuracy === 1);
      streak.current = next.streak;
      if (next.bpm !== bpm) setBpm(next.bpm);
    }
    // A looped part is saved as practice at a lower weight; it cannot make the skill solid or count for the session.
    const weight = partial ? partWeight(played, exercise.steps.length) : 1;
    const attemptMode = mode === 'tempo' ? 'tempo' : recall ? 'recall' : 'wait';
    progress.record(exercise.skill, { accuracy, mode: attemptMode, bpm: mode === 'tempo' ? bpm : undefined, at: Date.now(), weight, guided, target: exercise.target });
    if (partial) return;
    const see: Sight = recall ? 'memory' : reading ? 'staff' : 'keys';
    practiceLog.run(Date.now(), { skill: exercise.skill, accuracy, timing: mode, see, bpm: mode === 'tempo' ? bpm : undefined, solid: solidCount(progress, Date.now()) });
    if (see !== 'keys') gates.practised(exercise.skill, see, accuracy);
    if (item?.skill === exercise.skill) record(accuracy);
  }, [exercise, mode, recall, reading, guided, bpm, item, record, speedUp, setBpm]);
  const { run, down, flash, overlay, touch, start, reset } = useDrill(exercise, { mode: mode === 'tempo' ? 'tempo' : 'wait', bpm, loop, range, offsetMs }, waterfall, onAttempt);

  const steps = exercise.steps, total = steps.length, fin = run.finished;
  const step = steps[run.step];
  const nameOf = useCallback((m: number) => noteName(spellMidi(m, exercise.context)), [exercise]);
  const keyLabel = useMemo(() => keyNamer(exercise.context), [exercise]);

  const span = useMemo(() => spanOf(steps.flatMap((s) => s.expect.map((n) => n.midi))), [steps]);
  const rangeHint = fitHint(device, span);

  // Computer-keyboard input covers one octave: park it on the C that reaches the most notes of this drill.
  const keysBase = useMemo(() => keysBaseFor(steps), [steps]);
  useEffect(() => { keyboard.base = keysBase; }, [keysBase]);


  const prev = fin ? null : run.step > run.first ? steps[run.step - 1] : run.pass > 0 ? steps[run.last] : null;
  const motions = useMemo(() => (fin ? [] : motionBetween(prev?.expect ?? null, step.expect, nameOf)), [fin, prev, step, nameOf]);
  const cueMotion = motions.find((m) => m.gesture && m.gesture !== 'shift');
  // Hand colour for the play line and the current chip: the left hand's when it plays alone.
  const lead: Hand = steps.every((s) => s.expect.every((n) => n.hand === 'L')) ? 'L' : 'R';

  const marks = new Map<number, KeyMark>();
  if (!fin && guided) {
    if (exercise.kind === 'sequence') {
      for (const s of steps.slice(run.step + 1, run.step + 4)) for (const n of s.expect) {
        if (!marks.has(n.midi)) marks.set(n.midi, { state: 'upcoming', hand: n.hand, finger: n.finger });
      }
    }
    for (const n of step.expect) marks.set(n.midi, { state: 'target', hand: n.hand, finger: n.finger, held: run.isHeld(n.midi) });
  }

  const wrong = plural(run.wrong, 'wrong note');
  const off = run.lastOffsetMs == null ? '' : ' · last: ' + (Math.abs(run.lastOffsetMs) < 40 ? 'on the beat' : `${Math.round(Math.abs(run.lastOffsetMs))} ms ${run.lastOffsetMs < 0 ? 'early' : 'late'}`);
  const passText = loop || run.pass ? `Pass ${run.pass + 1}${run.lastPassClean == null ? '' : ` (last: ${run.lastPassClean}/${run.stepCount} clean)`} · ` : '';
  const partText = range ? `Steps ${range.from + 1}–${range.to + 1} only · ` : '';
  const rampText = speedUp && mode === 'tempo' && loop ? ` · speed-up ${streak.current}/${DEFAULT_RAMP.after}` : '';
  const passes = run.pass ? ` over ${run.pass + 1} passes` : '';
  const summary = mode === 'tempo'
    ? `${run.hits} of ${run.judged} steps in time${passes} · average ${Math.round(run.averageOffsetMs)} ms off the beat · ${wrong}`
    : `${run.clean} of ${run.judged} steps clean${passes} · ${wrong}`;
  const usedBy = (h: Hand): Finger[] => (fin || reading ? [] : step.expect.filter((n) => n.hand === h).map((n) => n.finger));
  const nextDrill = DRILLS[(DRILLS.indexOf(template) + 1) % DRILLS.length];
  const upNext = active && active.index + 1 < active.items.length ? listItems([active.items[active.index + 1]])[0] : null;
  const sessionNext = upNext ? `${upNext.title}, ${upNext.detail.toLowerCase()}` : null;
  const waiting = mode === 'tempo' && !run.running;
  const again = (): void => (fresh ? newTune() : mode === 'tempo' ? start() : reset());
  useActions({
    start: () => (fin ? again() : mode === 'tempo' ? start() : reset()),
    loop: () => setLoop((v) => !v),
    next: () => (active ? onSessionNext() : setDrillId(nextDrill.id)),
    slower: () => setBpm((b) => Math.max(40, b - 10)),
    faster: () => setBpm((b) => Math.min(160, b + 10)),
  });

  return (
    <div className="layout">
      <PracticeAside session={session} onSessionNext={onSessionNext} onSessionEnd={onSessionEnd} keyName={keyName} onKey={onKey}
        handPref={handPref} current={template.id} onDrill={setDrillId} />

      <main id="main" className={`h-${lead}`}>
        <div className="top">
          <section className="card prompt">
            <div className="eyebrow">Play now</div>
            <div className="row" aria-live="polite">
              <span className="name">{fin ? '✓' : reading ? `Step ${run.step + 1}` : step.label}</span>
              <span className="fn">{fin ? 'All steps played' : fresh && run.step === 0 && !run.status.length ? 'A new tune: read it through first, then play' : reading ? 'Read it from the staff' : step.detail}</span>
              {cueMotion?.gesture && !fin && guided ? <span className={`cue h-${cueMotion.hand}`}>{GESTURE_LABEL[cueMotion.gesture]}</span> : null}
            </div>
            {recall && !fin
              ? <p className="recall-note">From memory: find the notes from the name alone. The staff comes back when you finish.</p>
              : <>
                <Staff steps={steps} status={run.status} current={fin ? null : run.step} labels={reading && !fin ? 'none' : exercise.kind === 'chords' ? 'names' : 'fingers'} signature={exercise.signature} time={exercise.time} pickup={exercise.pickup} clefs={exercise.clefs} clefChanges={exercise.clefChanges} expression={exercise.expression} />
                {exercise.expression ? <p className="marks-key">{marksKey(exercise.expression)}</p> : null}
              </>}
          </section>
          <section className="card">
            <div className="eyebrow"><span className="as-written">{exercise.title}</span> · <KeepCase text={exercise.subtitle} /></div>
            <div className="strip" role="group" aria-label="Steps: click two to loop just that part">
              {steps.map((s, i) => {
                const inPart = !!range && i >= range.from && i <= range.to;
                return (
                  <button key={i} className={`chip ${run.status[i] ?? (i === run.step && !fin ? 'now' : '')}${inPart ? ' part' : ''}${range && !inPart ? ' outside' : ''}`}
                    aria-pressed={inPart} onClick={() => pickChip(i)} title={part?.open ? 'Click the last step of the part' : 'Click to loop from this step'}>
                    {reading && !fin ? <b>{i + 1}</b> : <><small>{s.roman}</small><b>{s.label}</b></>}
                  </button>
                );
              })}
            </div>
            <div className="part-line">
              {part?.open ? 'Now click the last step of the part (or the same one to loop just that step).'
                : range ? <>Looping steps {range.from + 1}–{range.to + 1}. Each pass is saved as practice; only whole drills count towards solid. <button className="linkbtn" onClick={() => setPart(null)}>Whole drill</button></>
                : 'Tip: click two steps to loop just the part between them.'}
            </div>
            <div className="hands">
              {(['L', 'R'] as Hand[]).map((h) => (
                <HandDiagram key={h} hand={h} used={usedBy(h)} motion={motions.find((m) => m.hand === h)} idle={!steps.some((s) => s.expect.some((n) => n.hand === h))} />
              ))}
            </div>
            <div className="motion">{guided ? motions.map((m) => <div key={m.hand}>{motions.length > 1 ? `${m.hand}: ` : ''}{m.caption}</div>) : null}</div>
            <div className="legend">Ring = keep holding · Arrow = move that way · Dashed finger = lift</div>
          </section>
        </div>

        <section className="card">
          <div className="kb-tools">
            {recall ? <span className="muted">From memory: lit keys, names and the waterfall are hidden.</span>
              : reading ? <span className="muted">Staff only: play what the staff shows. Lit keys, names and the waterfall are hidden.</span>
              : ([['fall', 'Waterfall'], ['names', 'Note names'], ['fingers', 'Finger numbers']] as const).map(([k, label]) => (
                <button key={k} className="toggle" aria-pressed={show[k]} onClick={() => setShow({ ...show, [k]: !show[k] })}>{label}</button>
              ))}
            <span className="spacer" />
            <span className="stats">{passText}{partText}Step {Math.min(run.step + 1, total)} of {total} · {wrong}{off}{rampText}</span>
          </div>
          {/* A finished drill's summary takes the waterfall's place, where the player is already looking. */}
          {fin ? (
            <div className={`summary card${show.fall && guided ? ' in-lane' : ''}`}>
              <h2>Drill complete</h2>
              <p>{summary}</p>
              {touch ? <TouchSummary report={touch} /> : null}
              <LearnedNote record={progress.get(exercise.skill)} target={exercise.target} now={Date.now()} />
              <div className="summary-actions">
                <button className="btn" onClick={again}>{fresh ? 'Again, a new tune' : 'Again'}</button>
                {active ? (
                  <SessionNext upNext={sessionNext} onNext={onSessionNext} onKeepGoing={onKeepGoing} />
                ) : (
                  <button className="btn primary" onClick={() => setDrillId(nextDrill.id)}>Next: {nextDrill.title}</button>
                )}
              </div>
            </div>
          ) : show.fall && guided ? (
            <Waterfall ref={waterfall} range={view} steps={steps} starts={run.starts} total={run.passBeats} first={run.first} last={run.last} base={run.base} loop={loop} countIn={run.countIn}
              meter={run.meter} pickup={run.pickup} status={run.status} current={fin ? null : run.step} overlay={overlay} />
          ) : null}
          {rangeHint ? <p className="kb-hint" role="status">{rangeHint}</p> : null}
          <Keyboard range={view} playable={device} marks={marks} pressed={down} flash={flash} showNames={show.names && guided} showFingers={show.fingers} nameOf={keyLabel}
            onPress={(m) => pointer.press(m)} onRelease={(m) => pointer.release(m)} />
          <div className="transport">
            <div className="seg" role="group" aria-label="Show">
              {SIGHTS.map(([v, label, title]) => (
                <button key={v} aria-pressed={shown === v} disabled={(!!fixedSight && v !== fixedSight) || (!!item?.see && v !== shown)} title={title} onClick={() => setSight(v)}>{label}</button>
              ))}
            </div>
            <div className="seg" role="group" aria-label="Timing">
              {TIMINGS.map(([m, label, title]) => <button key={m} aria-pressed={mode === m} disabled={!!item?.timing && m !== mode} title={title} onClick={() => setMode(m)}>{label}</button>)}
            </div>
            <div className="seg" role="group" aria-label="Hand">
              {HAND_BUTTONS.map(([h, label]) => (
                <button key={h} aria-pressed={hand === h} disabled={!template.hands.includes(h) || (!!item && h !== hand)} onClick={() => setHand(h)}>{label}</button>
              ))}
            </div>
            {mode === 'tempo' ? (
              <div className="tempo">
                <button className="btn" aria-label="Slower" onClick={() => setBpm(Math.max(40, bpm - 10))}>−</button>
                <output>{bpm} bpm</output>
                <button className="btn" aria-label="Faster" onClick={() => setBpm(Math.min(160, bpm + 10))}>+</button>
              </div>
            ) : null}
            <button className="toggle" aria-pressed={loop} onClick={() => setLoop(!loop)} title="Repeat this drill until switched off (L)">⟳ Loop</button>
            {mode === 'tempo' ? (
              <button className="toggle" aria-pressed={speedUp} onClick={() => setSpeedUp(!speedUp)}
                title={`While looping, add ${DEFAULT_RAMP.step} bpm after ${DEFAULT_RAMP.after} clean passes in a row (up to ${DEFAULT_RAMP.max})`}>Speed up</button>
            ) : null}
            <span className="spacer" />
            {fresh ? <button className="btn" onClick={newTune} title="Another tune to read">New tune</button> : null}
            <button className={`btn${waiting && !fin ? ' primary' : ''}`} onClick={mode === 'tempo' ? start : reset}>{waiting ? 'Start' : 'Restart'}</button>
          </div>
          <p className="note">
            Computer keyboard: <kbd>A</kbd> to <kbd>K</kbd> are the white keys from {pitchName(spellMidi(keysBase))}, <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd> the black keys.
            {' '}<kbd>Space</kbd> restarts (or starts Tempo mode), <kbd>L</kbd> toggles Loop, <kbd>N</kbd> goes to the next drill, <kbd>−</kbd> and <kbd>+</kbd> change the tempo. Clicked keys stay down in Wait mode so chords can be built with a mouse.
          </p>
        </section>
      </main>
    </div>
  );
}
