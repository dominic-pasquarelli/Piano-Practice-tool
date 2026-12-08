import { type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HAND_LABEL, STAGES, describeSkill, drillById, expand, gateFor, isListening, isSightReading, skillTitle } from '@ppt/curriculum';
import { SECTION_NAME, type TestItem, gateStatus, scoreItems, statusWords } from '@ppt/gates';
import { solidCount } from '@ppt/progress';
import { Keyboard, Staff, type WaterfallHandle } from '@ppt/ui';
import { keysBaseFor } from './keysBase';
import { EarRound } from './Listening';
import { fitHint, spanOf, useKeyRange } from './keyRange';
import { useActions } from './actions';
import { gates, keyboard, pointer, practiceLog, progress } from './services';
import { type AttemptInfo, useDrill } from './useDrill';
import type { ActiveTest, StageTestControls } from './useStageTest';

const NO_MARKS = new Map();
const NO_FLASH = new Map<number, 'hit' | 'wrong'>();
const pct = (v: number): string => `${Math.round(v * 100)}%`;
const stageTitle = (n: number): string => STAGES.find((s) => s.n === n)?.title ?? '';
const dateWords = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const timeWords = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const WHEN = { date: (ms: number) => dateWords.format(ms), time: (ms: number) => timeWords.format(ms) };

/** One item: the name (from memory) or the staff (reading), nothing on the keys, and no marks as it is played. */
function TestItemView({ item, index, count, seed, onDone, offsetMs }: { item: TestItem; index: number; count: number; seed: number; onDone: (accuracy: number) => void; offsetMs: number }): ReactElement {
  const template = drillById(item.drill)!;
  // A sight-reading item is a new tune, the same one again if the test is resumed.
  const exercise = useMemo(() => expand(template, item.key, item.hand, { variant: seed }), [template, item.key, item.hand, seed]);
  const fresh = isSightReading(template);
  const none = useRef<WaterfallHandle>(null);
  const onAttempt = useCallback(({ accuracy, partial }: AttemptInfo) => {
    if (partial) return;
    const now = Date.now();
    progress.record(item.skill, { accuracy, mode: item.timing === 'tempo' ? 'tempo' : item.see === 'memory' ? 'recall' : 'wait', bpm: item.bpm, at: now });
    practiceLog.run(now, { skill: item.skill, accuracy, timing: item.timing, see: item.see === 'memory' ? 'memory' : 'staff', bpm: item.bpm, solid: solidCount(progress, now) });
    onDone(accuracy);
  }, [item, onDone]);
  const { run, down, overlay, start } = useDrill(exercise, { mode: item.timing, bpm: item.bpm ?? 60, loop: false, range: null, offsetMs }, none, onAttempt);
  useEffect(() => { keyboard.base = keysBaseFor(exercise.steps); }, [exercise]);
  const tempo = item.timing === 'tempo', waiting = tempo && !run.running;
  useActions({ start: () => { if (waiting) start(); } });
  const name = describeSkill(template, item.key, item.hand).title;
  const { device, view } = useKeyRange();
  const rangeHint = fitHint(device, useMemo(() => spanOf(exercise.steps.flatMap((s) => s.expect.map((n) => n.midi))), [exercise]), false);

  return (
    <>
      <section className="card test-prompt">
        <div className="eyebrow">Item {index + 1} of {count} · {SECTION_NAME[item.see]} · {tempo ? `Tempo, ${item.bpm} bpm` : 'Wait'}</div>
        {item.see === 'memory' ? (
          <>
            <div className="test-name">{name}</div>
            <p>{HAND_LABEL[item.hand]}. Play it from memory: nothing is shown on the keys.</p>
          </>
        ) : (
          <>
            <p className="test-read">{HAND_LABEL[item.hand]}. {fresh ? 'A tune you have not seen: read it through, then play it.' : 'Play what the staff shows.'}</p>
            <Staff steps={exercise.steps} status={[]} current={run.step} labels="none" signature={exercise.signature} time={exercise.time} pickup={exercise.pickup} clefs={exercise.clefs} clefChanges={exercise.clefChanges} expression={exercise.expression} />
          </>
        )}
        {tempo ? <p className="test-overlay" aria-live="polite">{overlay}</p> : null}
      </section>
      <section className="card">
        {rangeHint ? <p className="kb-hint" role="status">{rangeHint}</p> : null}
        <Keyboard range={view} playable={device} marks={NO_MARKS} pressed={down} flash={NO_FLASH} showNames={false} showFingers={false} nameOf={() => ''}
          onPress={(m) => pointer.press(m)} onRelease={(m) => pointer.release(m)} />
        <div className="transport">
          {waiting ? <button className="btn primary" onClick={start}>Start</button> : null}
          <span className="spacer" />
          <button className="btn" onClick={() => onDone(0)} title="Counts as missed">Skip this item</button>
        </div>
        <p className="note">No restarts and no marks while you play: the first try counts, and you see the score at the end.</p>
      </section>
    </>
  );
}

/** A listening item: one round of the drill, with no marks until the end and one extra listen to each question. */
function EarTestItem({ item, index, count, seed, onDone }: { item: TestItem; index: number; count: number; seed: number; onDone: (accuracy: number) => void }): ReactElement {
  const onRound = useCallback((accuracy: number) => {
    const now = Date.now();
    progress.record(item.skill, { accuracy, mode: 'wait', at: now });
    practiceLog.run(now, { skill: item.skill, accuracy, timing: 'wait', see: 'listening', solid: solidCount(progress, now) });
    onDone(accuracy);
  }, [item, onDone]);
  return (
    <>
      <EarRound template={drillById(item.drill)!} keyName={item.key} hand={item.hand} seed={seed} test onDone={onRound}
        eyebrow={`Item ${index + 1} of ${count} · ${SECTION_NAME.listening}`} />
      <div className="card transport">
        <span className="spacer" />
        <button className="btn" onClick={() => onDone(0)} title="Counts as missed">Skip this item</button>
      </div>
    </>
  );
}

/** The result: each section's score, the items missed, and what happens next. */
function Results({ test, onClose }: { test: ActiveTest; onClose: () => void }): ReactElement {
  const results = test.items.map((it, i) => ({ skill: it.skill, see: it.see, stage: it.stage, accuracy: test.results[i] ?? 0 }));
  const score = scoreItems(results);
  const spec = gateFor(test.stage)!;
  const status = gateStatus(spec, gates.book, progress, Date.now());
  const record = gates.book.gates[test.stage];
  const justPassed = test.kind === 'test' && record?.passed && record.passes.length >= 2 && record.passes[record.passes.length - 1] === test.finishedAt;
  const check = test.kind === 'check';
  const earlier = results.filter((r) => r.stage !== test.stage);
  return (
    <section className="card test-result" aria-labelledby="tr-title">
      <div className="eyebrow">Stage {test.stage} · {stageTitle(test.stage)}</div>
      <h2 id="tr-title">{check ? (score.passed ? 'Spot check passed' : 'Spot check missed') : score.passed ? (justPassed ? `Stage ${test.stage} passed` : 'Test passed') : 'Not this time'}</h2>
      <table className="tr-sections">
        <thead><tr><th scope="col">Section</th><th scope="col">Notes right</th><th scope="col">Result</th></tr></thead>
        <tbody>
          {score.sections.map((s) => (
            <tr key={s.see}><th scope="row">{SECTION_NAME[s.see]}</th><td>{pct(s.accuracy)}</td><td className={s.passed ? 'ok' : 'miss'}>{s.passed ? '✓ passed' : '✗ under 90%'}</td></tr>
          ))}
        </tbody>
      </table>
      {score.missed.length ? (
        <>
          <h3>To practise again</h3>
          <ul className="tr-missed">
            {score.missed.map((m) => <li key={`${m.skill}|${m.see}`}>{skillTitle(m.skill)}, {SECTION_NAME[m.see].toLowerCase()}{m.stage !== test.stage ? ` (stage ${m.stage})` : ''}: {pct(m.accuracy)}</li>)}
          </ul>
          <p className="muted small">These join your sessions as refresh drills, played the way they were tested. Things learned once come back much faster than the first time.</p>
        </>
      ) : null}
      {earlier.length ? <p className="muted small">{earlier.length} of the items came from earlier stages, to keep them fresh.</p> : null}
      <p>{justPassed ? `Stage ${test.stage + 1} is open. A short spot check comes back in a month.` : statusWords(status, WHEN, Date.now()).text}</p>
      {!score.passed && !check ? <p className="muted small">A test a day after practice is harder than playing along: that is why it shows what has stuck.</p> : null}
      <div className="actions"><button className="btn primary" onClick={onClose}>Done</button></div>
    </section>
  );
}

/** Taking a stage test or spot check, item by item, then its result. */
export function StageTest({ tests, onLeave, offsetMs = 0 }: { tests: StageTestControls; onLeave: () => void; offsetMs?: number }): ReactElement {
  const { test } = tests;
  const [stopping, setStopping] = useState(false);
  if (!test) {
    return (
      <main id="main" className="test-screen">
        <section className="card"><p>No test in progress.</p><button className="btn" onClick={onLeave}>Back to Home</button></section>
      </main>
    );
  }
  if (test.finishedAt) {
    return <main id="main" className="test-screen"><Results test={test} onClose={() => { tests.close(); onLeave(); }} /></main>;
  }
  const index = test.results.indexOf(null), item = test.items[index];
  return (
    <main id="main" className="test-screen">
      <div className="card test-top">
        <h2 className="eyebrow">Stage {test.stage} {test.kind === 'test' ? 'test' : 'spot check'} · {stageTitle(test.stage)}</h2>
        {stopping ? (
          <span className="test-stop">The items not played count as missed. <button className="btn" onClick={() => { tests.stop(); setStopping(false); }}>Stop the test</button>
            <button className="btn" onClick={() => setStopping(false)}>Keep going</button></span>
        ) : <button className="btn" onClick={() => setStopping(true)}>Stop…</button>}
      </div>
      {isListening(drillById(item.drill)!)
        ? <EarTestItem key={index} item={item} index={index} count={test.items.length} seed={test.startedAt + index} onDone={tests.record} />
        : <TestItemView key={index} item={item} index={index} count={test.items.length} seed={test.startedAt + index} onDone={tests.record} offsetMs={offsetMs} />}
    </main>
  );
}
