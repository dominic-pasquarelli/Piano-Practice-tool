import { useCallback } from 'react';
import { describeSkill, drillById, handFree } from '@ppt/curriculum';
import type { Mastery } from '@ppt/progress';
import { DAY_MS, practiceTotals } from '@ppt/progress';
import { type SessionItem, dueBy } from '@ppt/session';
import type { SessionListItem } from '@ppt/ui';
import { usePersistent } from './hooks';
import { practiceLog, progress } from './services';

/** A session being played. Saved, so it can be left at any drill boundary and resumed. */
export interface ActiveSession {
  items: SessionItem[];
  index: number;
  /** Accuracy (0-1) of the latest attempt at each item; null until played. */
  results: (number | null)[];
  startedAt: number;
  /** All time played, in ms, when the session started: the time played in it is the difference at the end. */
  playedBefore?: number;
}

export interface SessionSummary {
  items: SessionItem[];
  results: (number | null)[];
  /** Mastery of each item when the session ended. */
  after: Mastery[];
  /** Skills due within a day of finishing. */
  dueSoon: number;
  finishedAt: number;
  startedAt?: number;
  /** Time played while the session ran, in ms. Missing for sessions saved before it was counted. */
  ms?: number;
  playedBefore?: number;
}

export interface SessionControls {
  active: ActiveSession | null;
  last: SessionSummary | null;
  start(items: SessionItem[]): void;
  /** Store the result of an attempt at the current item. */
  record(accuracy: number): void;
  /** Move to the next item, or finish after the last one. */
  next(): void;
  /** End now; items not played are left out of the summary. */
  finish(): void;
  /**
   * Play more: add `items` after the session's drills and go to the first of them. After a session has finished,
   * it opens again with them, so its summary counts everything played.
   */
  keepGoing(items: SessionItem[]): void;
}

const REASON_TAG = { review: 'Review', new: 'New', practice: 'Practice', refresh: 'Refresh', mix: 'Mix' } as const;
/** How a refresh item is played, after the hand. */
const SEE_WORDS = { keys: 'with lit keys', memory: 'from memory', staff: 'from the staff', listening: 'by ear' } as const;

/** Display rows for a list of session items. Pass the active session to mark progress through it. */
export function listItems(items: SessionItem[], active?: ActiveSession | null): SessionListItem[] {
  return items.map((it, i) => {
    const d = drillById(it.drill);
    const text = d ? describeSkill(d, it.key, it.hand) : { title: it.skill, subtitle: '' };
    const result = active?.results[i];
    return {
      title: text.title,
      // A listening drill answered by name already says "By ear".
      detail: text.subtitle.split(' · ')[0] + (it.see && !(d && handFree(d)) ? `, ${SEE_WORDS[it.see]}` : '') + (it.timing === 'tempo' ? ', at tempo' : ''),
      tag: REASON_TAG[it.reason],
      tagKind: it.reason,
      state: !active ? undefined : i === active.index ? 'now' : result != null ? 'done' : 'next',
      score: result != null && i !== active?.index ? `${Math.round(result * 100)}%` : undefined,
    };
  });
}

/** All time played so far, in ms. */
const playedSoFar = (): number => practiceTotals(practiceLog.days).ms;

export function useSession(): SessionControls {
  const [active, setActive] = usePersistent<ActiveSession | null>('ppt.session', null);
  const [last, setLast] = usePersistent<SessionSummary | null>('ppt.lastSession', null);

  const finishWith = useCallback((s: ActiveSession) => {
    const played = s.items.map((_, i) => i).filter((i) => s.results[i] != null);
    const now = Date.now();
    setLast({
      items: played.map((i) => s.items[i]),
      results: played.map((i) => s.results[i]),
      after: played.map((i) => progress.mastery(s.items[i].skill, now)),
      dueSoon: dueBy(progress, now + DAY_MS),
      finishedAt: now,
      startedAt: s.startedAt,
      ...(s.playedBefore != null ? { ms: Math.max(0, playedSoFar() - s.playedBefore), playedBefore: s.playedBefore } : {}),
    });
    setActive(null);
  }, [setActive, setLast]);

  return {
    active,
    last,
    start: useCallback((items) => setActive({ items, index: 0, results: items.map(() => null), startedAt: Date.now(), playedBefore: playedSoFar() }), [setActive]),
    record: useCallback((accuracy) => setActive((s) => s && { ...s, results: s.results.map((r, i) => (i === s.index ? accuracy : r)) }), [setActive]),
    next: useCallback(() => {
      if (!active) return;
      if (active.index + 1 < active.items.length) setActive({ ...active, index: active.index + 1 });
      else finishWith(active);
    }, [active, setActive, finishWith]),
    finish: useCallback(() => { if (active) finishWith(active); }, [active, finishWith]),
    keepGoing: useCallback((items) => {
      if (!items.length) return;
      const base: ActiveSession = active ?? (last
        ? { items: last.items, index: 0, results: last.results, startedAt: last.startedAt ?? last.finishedAt, ...(last.playedBefore != null ? { playedBefore: last.playedBefore } : {}) }
        : { items: [], index: 0, results: [], startedAt: Date.now(), playedBefore: playedSoFar() });
      setActive({ ...base, items: [...base.items, ...items], results: [...base.results, ...items.map(() => null)], index: base.items.length });
    }, [active, last, setActive]),
  };
}
