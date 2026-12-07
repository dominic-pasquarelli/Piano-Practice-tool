import { useSyncExternalStore } from 'react';
import { type LessonBook, lessonDone } from '@ppt/progress';
import { lessons } from './services';

const subscribe = (l: () => void): (() => void) => lessons.subscribe(l);

/** The lessons done, redrawn when one is finished. */
export const useLessonBook = (): LessonBook => useSyncExternalStore(subscribe, () => lessons.book);

/** Whether a lesson is done, in this book: what opening a drill asks. */
export const doneIn = (book: LessonBook) => (id: string): boolean => lessonDone(book, id);
