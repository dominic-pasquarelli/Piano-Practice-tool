import { describe, expect, it } from 'vitest';
import { type KeyValue, LessonStore, lessonDone, withLessonDone } from './index';

describe('lesson book', () => {
  it('keeps when a lesson was first done and when last, and is saved', () => {
    const data: Record<string, string> = {};
    const kv: KeyValue = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
    const s = new LessonStore(kv);
    let heard = 0;
    s.subscribe(() => heard++);
    expect(s.isDone('lesson.keys')).toBe(false);
    s.done('lesson.keys', 10);
    s.done('lesson.keys', 20);
    expect([new LessonStore(kv).book, heard]).toEqual([{ 'lesson.keys': { first: 10, last: 20 } }, 2]);
    expect(lessonDone(withLessonDone({}, 'a', 1), 'a')).toBe(true);
  });
});
