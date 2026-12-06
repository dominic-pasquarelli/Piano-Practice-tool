import { useEffect, useSyncExternalStore } from 'react';
import type { PracticeArea, PracticeDays } from '@ppt/progress';
import { notes, practiceLog } from './services';

/** How often time played is saved and shown while the player keeps going. */
const FLUSH_EVERY_MS = 5000;

/**
 * Counts time spent playing on the screens where playing is practice (`area`; null elsewhere, such as
 * Settings, whose latency test is not practice). Saves every few seconds and when the page is hidden.
 */
export function usePracticeTracking(area: PracticeArea | null): void {
  useEffect(() => {
    if (!area) return;
    const off = notes.subscribe((e) => { if (e.kind === 'on') practiceLog.note(Date.now(), area); });
    const timer = window.setInterval(() => practiceLog.flush(), FLUSH_EVERY_MS);
    return () => { off(); clearInterval(timer); practiceLog.flush(); };
  }, [area]);
  useEffect(() => {
    const save = (): void => practiceLog.flush();
    const hidden = (): void => { if (document.visibilityState === 'hidden') save(); };
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', hidden);
    return () => { window.removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', hidden); };
  }, []);
}

/** Practice days, kept up to date as they are saved. */
export function usePracticeDays(): PracticeDays {
  return useSyncExternalStore((l) => practiceLog.subscribe(l), () => practiceLog.days);
}

/** First day of the week in the player's locale: 0 for Sunday, 1 for Monday. Sunday where the browser cannot tell. */
export function weekStart(): number {
  try {
    const locale = new Intl.Locale(navigator.language) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
    const first = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay;
    return first == null ? 0 : first % 7;
  } catch {
    return 0;
  }
}
