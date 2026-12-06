import { type ReactElement, useMemo } from 'react';
import { HAND_LABEL, STAGES, drillById, handFree } from '@ppt/curriculum';
import { type MixScope, buildMix, mixPool, seeded, testedStages, weakAreas } from '@ppt/gates';
import type { SessionItem } from '@ppt/session';
import { usePersistent, useProgressVersion } from './hooks';
import { progress } from './services';
import type { SessionControls } from './useSession';
import { useGateBook } from './useStageTest';

/** A stage needs this many played skills before it can be mixed. */
const MIN_POOL = 2;
const pct = (v: number): string => `${Math.round(v * 100)}%`;

/**
 * Open-ended practice that keeps changing: one stage (individual practice) or everything from the stages
 * whose test was taken (global practice). Each start plays a mix of eight as a session; the ways of playing
 * carry on from one mix to the next.
 */
export function PracticeMix({ session, onPlay }: { session: SessionControls; onPlay: () => void }): ReactElement | null {
  const book = useGateBook();
  const version = useProgressVersion();
  const [turn, setTurn] = usePersistent('ppt.mixTurn', 0);
  const [chosen, setChosen] = usePersistent<number | null>('ppt.mixStage', null);
  const view = useMemo(() => {
    const pools = STAGES.map((s) => ({ s, pool: mixPool({ kind: 'stage', stage: s.n }, book, progress) }));
    const stages = pools.filter((p) => p.pool.length >= MIN_POOL).map((p) => p.s);
    const global = mixPool({ kind: 'global' }, book, progress);
    // Weak areas of what global practice covers, or of everything played before any test was taken.
    return { stages, global, tested: testedStages(book), weak: weakAreas(global.length ? global : pools.flatMap((p) => p.pool), book, progress) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book, version]);
  if (!view.stages.length) return null;
  const stage = view.stages.find((s) => s.n === chosen) ?? view.stages[view.stages.length - 1];
  const busy = !!session.active;

  const start = (scope: MixScope): void => {
    const now = Date.now();
    const mix = buildMix(mixPool(scope, book, progress), book, progress, now, seeded(now), turn);
    const items: SessionItem[] = mix.map((m) => ({ drill: m.drill, key: m.key, hand: m.hand, skill: m.skill, reason: 'mix', before: progress.mastery(m.skill, now), see: m.see, timing: m.timing }));
    if (!items.length) return;
    session.start(items);
    setTurn(turn + items.length);
    onPlay();
  };

  return (
    <section className="card practice-mix" aria-labelledby="pm-title">
      <h2 id="pm-title" className="eyebrow">Practice mix</h2>
      <p className="muted small">Eight drills at a time, switching between the staff, memory, tempo and lit keys, weakest first. Start another whenever you like.</p>
      <div className="pm-row">
        <div className="seg" role="group" aria-label="Stage to mix">
          {view.stages.map((s) => <button key={s.n} aria-pressed={s.n === stage.n} title={s.title} onClick={() => setChosen(s.n)}>{s.n}</button>)}
        </div>
        <button className="btn" disabled={busy} onClick={() => start({ kind: 'stage', stage: stage.n })}>Mix stage {stage.n}: {stage.title}</button>
      </div>
      <div className="pm-row">
        <button className="btn primary" disabled={busy || view.global.length < MIN_POOL} onClick={() => start({ kind: 'global' })}>Global practice</button>
        <span className="muted small">
          {view.tested.length ? `Everything from stage${view.tested.length > 1 ? 's' : ''} ${view.tested.join(', ')}, where your stage tests were taken.` : 'Opens once you have taken a stage test.'}
        </span>
      </div>
      {view.weak.length ? (
        <>
          <h3 className="pm-weak-title">Needs work</h3>
          <ul className="pm-weak">
            {view.weak.map((w) => (
              <li key={`${w.drill}|${w.hand}`}>
                Stage {w.stage} · {drillById(w.drill)?.title}{handFree(drillById(w.drill)!) ? '' : `, ${HAND_LABEL[w.hand].toLowerCase()}`}: {pct(w.accuracy)}{w.missed ? ` · ${w.missed} missed in tests` : ''}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {busy ? <p className="muted small">Finish or end the session in progress to start a mix.</p> : null}
    </section>
  );
}
