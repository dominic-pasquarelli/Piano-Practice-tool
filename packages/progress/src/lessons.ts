import type { KeyValue } from './index';

/** Lessons done: when each was first finished (every question answered right), and when last. ms since epoch. */
export type LessonBook = Record<string, { first: number; last: number }>;

export const lessonDone = (book: LessonBook, id: string): boolean => !!book[id];

/** The book after finishing a lesson at `at`; reviewing one done before keeps when it was first done. */
export const withLessonDone = (book: LessonBook, id: string, at: number): LessonBook => ({ ...book, [id]: { first: book[id]?.first ?? at, last: at } });

/** Lessons done, saved. A new book object on each change, so React can tell. */
export class LessonStore {
  private data: LessonBook = {};
  private listeners = new Set<() => void>();

  constructor(private kv: KeyValue | null, private key = 'ppt.lessons.v1') {
    try {
      const raw = kv?.getItem(key);
      if (raw) this.data = JSON.parse(raw);
    } catch { /* corrupt or unavailable storage: start empty */ }
  }

  get book(): LessonBook { return this.data; }
  isDone(id: string): boolean { return lessonDone(this.data, id); }

  done(id: string, at = Date.now()): void {
    this.data = withLessonDone(this.data, id, at);
    try { this.kv?.setItem(this.key, JSON.stringify(this.data)); } catch { /* storage full or unavailable */ }
    this.listeners.forEach((l) => l());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}
