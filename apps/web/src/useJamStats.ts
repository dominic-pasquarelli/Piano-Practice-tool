import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { type JamRun, type JamStat, emptyRun } from '@ppt/progress';
import { jamStats } from './services';
import type { CallResult } from './useCallResponse';
import type { JamListener } from './useJam';

/** A human summary of a jam's statistics, or null if it has never been played. */
export function jamStatsText(s: JamStat | undefined): string | null {
  if (!s || !s.runs) return null;
  const min = (ms: number): string => (ms < 60_000 ? 'under a minute' : `${Math.round(ms / 60_000)} min`);
  const parts = [`Played ${min(s.ms)}`];
  if (s.dotsOffMs >= 1000) parts[0] += `, ${min(s.dotsOffMs)} of it with the dots off`;
  if (s.calls) parts.push(`${s.answered} of ${s.calls} calls answered`);
  if (s.bestEcho != null) parts.push(`best echo ${Math.round(s.bestEcho * 100)}%`);
  return parts.join(' · ');
}

/**
 * Collects statistics for a running jam and saves one run per Start–Stop (and per key or progression,
 * if either changes while it plays). `dotsOff`: both the scale and the chord dots are off.
 */
export function useJamStats(jamId: string, dotsOff: boolean): { stat: JamStat | undefined; listener: JamListener; onCall(r: CallResult): void } {
  const stat = useSyncExternalStore((n) => jamStats.subscribe(n), () => jamStats.get(jamId));
  const run = useRef<{ id: string; data: JamRun; at: number; chords: number } | null>(null);
  const flags = useRef({ jamId, dotsOff });

  /** Add the time since the last call to the run, counting it as dots-off if the dots were off. */
  const advance = useCallback((now: number): void => {
    const r = run.current;
    if (!r) return;
    const dt = now - r.at;
    r.data.ms += dt;
    if (flags.current.dotsOff) r.data.dotsOffMs += dt;
    r.at = now;
  }, []);
  const flush = useCallback((): void => {
    const r = run.current;
    if (!r) return;
    advance(performance.now());
    run.current = null;
    if (r.chords > 0) jamStats.record(r.id, r.data);       // runs stopped during the count-in are not kept
  }, [advance]);
  const begin = useCallback((): void => {
    run.current = { id: flags.current.jamId, data: emptyRun(), at: performance.now(), chords: 0 };
  }, []);

  // A change of dots counts from now on; a change of key or progression closes the run and starts a new one.
  useEffect(() => { advance(performance.now()); flags.current.dotsOff = dotsOff; }, [dotsOff, advance]);
  useEffect(() => {
    flags.current.jamId = jamId;
    if (run.current && run.current.id !== jamId) { flush(); begin(); }
  }, [jamId, flush, begin]);

  const listener = useMemo<JamListener>(() => ({
    start: begin,
    segment: () => { if (run.current) run.current.chords++; },
    stop: flush,
  }), [begin, flush]);

  const onCall = useCallback((c: CallResult): void => {
    const r = run.current?.data;
    if (!r) return;
    r.calls++;
    if (c.answered) r.answered++;
    if (c.mode === 'echo') { r.echoCalls++; r.echoMatched += c.matched; r.echoTotal += c.total; }
  }, []);

  return { stat, listener, onCall };
}
