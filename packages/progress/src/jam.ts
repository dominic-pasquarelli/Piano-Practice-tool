import type { KeyValue } from './index';

/**
 * Jam statistics, per progression and key. Kept apart from skill progress: they are shown on the
 * Jam screen only and never affect sessions, the skill map or reviews.
 */
export interface JamStat {
  /** The expanded jam's id: progression id and key, e.g. `jam.1564.C`. */
  id: string;
  /** Runs (Start to Stop) that got past the count-in. */
  runs: number;
  /** Time jammed, and the part of it with both the scale and the chord dots turned off. */
  ms: number;
  dotsOffMs: number;
  /** Calls the app played and was answered, in echo or answer mode. */
  calls: number;
  answered: number;
  /** Best echo score of a run with at least MIN_ECHO_CALLS echo calls: notes matched / notes played by the app. */
  bestEcho: number | null;
  lastPlayed: number;
}

/** What one run contributes. */
export interface JamRun {
  ms: number;
  dotsOffMs: number;
  calls: number;
  answered: number;
  /** Echo calls in the run and their notes: matched by the player, and played by the app. */
  echoCalls: number;
  echoMatched: number;
  echoTotal: number;
}

/** A run needs this many echo calls for its score to count as a best, so one lucky call is not a record. */
export const MIN_ECHO_CALLS = 4;

export const emptyRun = (): JamRun => ({ ms: 0, dotsOffMs: 0, calls: 0, answered: 0, echoCalls: 0, echoMatched: 0, echoTotal: 0 });

/** Echo score of a run, or null when it had too few echo calls to count. */
export const runEcho = (run: JamRun): number | null =>
  run.echoCalls >= MIN_ECHO_CALLS && run.echoTotal > 0 ? run.echoMatched / run.echoTotal : null;

export function applyJamRun(prev: JamStat | undefined, id: string, run: JamRun, at: number): JamStat {
  const r = prev ?? { id, runs: 0, ms: 0, dotsOffMs: 0, calls: 0, answered: 0, bestEcho: null, lastPlayed: 0 };
  const echo = runEcho(run);
  return {
    ...r,
    runs: r.runs + 1,
    ms: r.ms + run.ms,
    dotsOffMs: r.dotsOffMs + run.dotsOffMs,
    calls: r.calls + run.calls,
    answered: r.answered + run.answered,
    bestEcho: echo == null ? r.bestEcho : Math.max(r.bestEcho ?? 0, echo),
    lastPlayed: at,
  };
}

export class JamStatsStore {
  private stats: Record<string, JamStat> = {};
  private listeners = new Set<() => void>();

  constructor(private kv: KeyValue | null, private key = 'ppt.jamStats.v1') {
    try {
      const raw = kv?.getItem(key);
      if (raw) this.stats = JSON.parse(raw);
    } catch { /* corrupt or unavailable storage: start empty */ }
  }

  get(id: string): JamStat | undefined { return this.stats[id]; }
  all(): JamStat[] { return Object.values(this.stats); }

  record(id: string, run: JamRun, at = Date.now()): JamStat {
    const next = applyJamRun(this.stats[id], id, run, at);
    this.stats = { ...this.stats, [id]: next };
    try { this.kv?.setItem(this.key, JSON.stringify(this.stats)); } catch { /* storage full or unavailable */ }
    this.listeners.forEach((l) => l());
    return next;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
