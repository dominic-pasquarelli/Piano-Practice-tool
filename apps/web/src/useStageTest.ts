import { useCallback, useSyncExternalStore } from 'react';
import { GATES, gateFor } from '@ppt/curriculum';
import { type GateBook, type ItemResult, type TestItem, buildCheck, buildTest, gateStatus, seeded } from '@ppt/gates';
import { usePersistent } from './hooks';
import { gates, progress } from './services';

/** A stage test or spot check being taken. Saved, so leaving the screen does not re-roll its items. */
export interface ActiveTest {
  stage: number;
  kind: 'test' | 'check';
  items: TestItem[];
  /** Accuracy of each item as played (0 to 1); null until played. */
  results: (number | null)[];
  startedAt: number;
  /** Set once every item is played (or the rest were given up) and the result was saved. */
  finishedAt?: number;
}

export interface StageTestControls {
  test: ActiveTest | null;
  /** Build and start a test (or spot check) of a stage. */
  begin(stage: number, kind: 'test' | 'check'): void;
  /** The current item was played with this accuracy (0 when skipped). */
  record(accuracy: number): void;
  /** Count the items not yet played as missed, and finish. */
  stop(): void;
  /** Leave the result screen. */
  close(): void;
}

/** Results to save: each item with its accuracy, unplayed items as missed. */
const resultsOf = (t: ActiveTest): ItemResult[] => t.items.map((it, i) => ({ skill: it.skill, see: it.see, stage: it.stage, accuracy: t.results[i] ?? 0 }));

export function useStageTest(): StageTestControls {
  const [test, setTest] = usePersistent<ActiveTest | null>('ppt.test', null);
  const finish = useCallback((t: ActiveTest): ActiveTest => {
    const now = Date.now();
    gates.result(t.stage, t.kind, resultsOf(t), now);
    return { ...t, finishedAt: now };
  }, []);
  return {
    test,
    begin: useCallback((stage, kind) => {
      const spec = gateFor(stage);
      if (!spec) return;
      const now = Date.now(), rand = seeded(now);
      const items = kind === 'test' ? buildTest(spec, gates.book, progress, now, rand) : buildCheck(spec, gates.book, progress, now, rand);
      setTest({ stage, kind, items, results: items.map(() => null), startedAt: now });
    }, [setTest]),
    record: useCallback((accuracy) => setTest((t) => {
      if (!t || t.finishedAt) return t;
      const i = t.results.indexOf(null);
      if (i < 0) return t;
      const next = { ...t, results: t.results.map((r, k) => (k === i ? accuracy : r)) };
      return next.results.includes(null) ? next : finish(next);
    }), [setTest, finish]),
    stop: useCallback(() => setTest((t) => (t && !t.finishedAt ? finish({ ...t, results: t.results.map((r) => r ?? 0) }) : t)), [setTest, finish]),
    close: useCallback(() => setTest(null), [setTest]),
  };
}

/** Stage test results, kept up to date as they are saved. */
export function useGateBook(): GateBook {
  return useSyncExternalStore((l) => gates.subscribe(l), () => gates.book);
}

/** Every stage test with where it stands now. */
export const gateRows = (book: GateBook, now: number) => GATES.map((spec) => ({ spec, status: gateStatus(spec, book, progress, now) }));
