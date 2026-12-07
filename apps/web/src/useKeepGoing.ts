import { useCallback } from 'react';
import { stageOpen } from '@ppt/gates';
import { planMore } from '@ppt/session';
import { gates, lessons, progress } from './services';
import { doneIn } from './useLessons';
import type { SessionControls } from './useSession';

/**
 * Keep going after a session's drills: plan more, leaving out what the session has already played, with the same
 * rules as today's session (open stages, lessons done, items missed in tests), and add them to the session. The stage tests are
 * read when it is used, not watched, so the screen that holds it does not redraw while a test is played.
 */
export function useKeepGoing(session: SessionControls): () => void {
  return useCallback(() => {
    const book = gates.book;
    const played = (session.active?.items ?? session.last?.items ?? []).map((i) => i.skill);
    session.keepGoing(planMore(progress, played, { now: Date.now(), stageOpen: (n) => stageOpen(n, book), lessonDone: doneIn(lessons.book), refresh: book.refresh }));
  }, [session]);
}
