import { type ReactElement, useMemo } from 'react';
import { STAGES } from '@ppt/curriculum';
import { stageOpen, statusWords } from '@ppt/gates';
import { useProgressVersion } from './hooks';
import { type StageTestControls, gateRows, useGateBook } from './useStageTest';

const dateWords = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const timeWords = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const WHEN = { date: (ms: number) => dateWords.format(ms), time: (ms: number) => timeWords.format(ms) };
const stageTitle = (n: number): string => STAGES.find((s) => s.n === n)?.title ?? '';

/**
 * The stage tests: where each stands and a button for any that can be taken now. `all` lists every stage
 * (the skill map); otherwise only the tests that matter today (Home): the next one to pass, retests, and
 * spot checks that are due.
 */
export function StageTests({ tests, onOpen, all = false }: { tests: StageTestControls; onOpen: () => void; all?: boolean }): ReactElement | null {
  const book = useGateBook();
  const version = useProgressVersion();
  const now = Date.now();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rows = useMemo(() => gateRows(book, now), [book, version]);
  const next = rows.find((r) => book.gates[r.spec.stage]?.passedAt == null);
  const shown = all ? rows : rows.filter((r) => r === next || r.status.state === 'check' || (r.status.state !== 'passed' && book.gates[r.spec.stage]?.passedAt != null));
  const active = tests.test && !tests.test.finishedAt ? tests.test : null;
  const take = (stage: number, kind: 'test' | 'check'): void => { tests.begin(stage, kind); onOpen(); };
  if (!shown.length && !active) return null;

  return (
    <section className="card stage-tests" aria-labelledby="st-tests">
      <h2 id="st-tests" className="eyebrow">Stage tests</h2>
      {active ? (
        <div className="st-row">
          <div><b>Stage {active.stage} {active.kind === 'test' ? 'test' : 'spot check'}</b> in progress: {active.results.filter((r) => r != null).length} of {active.items.length} played.</div>
          <button className="btn primary" onClick={onOpen}>Continue</button>
        </div>
      ) : null}
      <ul>
        {shown.map(({ spec, status }) => {
          const words = statusWords(status, WHEN, now);
          const kind = status.state === 'check' ? 'check' : 'test';
          return (
            <li key={spec.stage} className={`st-row ${status.state}`}>
              <div>
                <b>Stage {spec.stage} · {stageTitle(spec.stage)}</b>
                <span className="st-words">{words.text}</span>
              </div>
              {words.canTake && !active ? (
                <button className="btn primary" onClick={() => take(spec.stage, kind)}>{kind === 'check' ? 'Take the spot check' : 'Take the test'}</button>
              ) : null}
            </li>
          );
        })}
      </ul>
      {!all ? (
        <p className="muted small">
          {next && !stageOpen(next.spec.stage + 1, book) ? `Stage ${next.spec.stage + 1} opens once this test is passed on two different days. ` : ''}
          Tests show no lit keys or names, so they check what you know rather than what you can follow.
        </p>
      ) : null}
    </section>
  );
}
