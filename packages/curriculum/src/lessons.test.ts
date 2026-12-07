import { describe, expect, it } from 'vitest';
import { LESSONS, TRACKS, answerLength, answerReady, checkAnswer, drillById, lessonById, lessonMidi, lessonSound, lessonStaff, lessonsOpening } from './index';
import type { LessonQuestion } from './lessons';

describe('lessons', () => {
  it('are whole: 3 to 5 questions each, drills and lessons that exist, opened no earlier than their stage', () => {
    const ids = new Set<string>();
    for (const l of LESSONS) {
      expect(ids.has(l.id), l.id).toBe(false);
      ids.add(l.id);
      expect(l.questions.length, l.id).toBeGreaterThanOrEqual(3);
      expect(l.questions.length, l.id).toBeLessThanOrEqual(5);
      expect(TRACKS.map((t) => t.id)).toContain(l.track);
      for (const d of l.opens) expect(drillById(d)?.stage, `${l.id} opens ${d}`).toBeGreaterThanOrEqual(l.stage);
      for (const r of l.requires ?? []) expect(ids.has(r), `${l.id} needs ${r} before it`).toBe(true);   // listed earlier: no cycles
    }
  });

  it('draws every staff, plays every sound, and takes each question\'s own answer', () => {
    for (const l of LESSONS) {
      for (const b of [...l.page, ...l.questions.flatMap((q) => (q.show ? [q.show] : []))]) {
        if (b.kind === 'staff') expect(lessonStaff(b).steps.length, `${l.id}: ${b.notes}`).toBeGreaterThan(0);
        if (b.kind === 'listen') expect(lessonSound(b.notes).length, `${l.id}: ${b.notes}`).toBeGreaterThan(0);
        if (b.kind === 'keys') b.notes.forEach(lessonMidi);
      }
      for (const q of l.questions) expect(checkAnswer(q, q.notes.map(lessonMidi)), `${l.id}: ${q.prompt}`).toBe(true);
    }
  });

  it('writes a staff in its key, its notes fingered from the thumb', () => {
    const g = lessonStaff({ kind: 'staff', notes: 'G4:4-1 A4 B4 C5-1 | D5 E5 F#5 G5 |', key: 'G' });
    expect(g.signature).toEqual({ accidental: 1, count: 1 });
    expect(g.steps.map((s) => s.expect[0].finger)).toEqual([1, 2, 3, 1, 2, 3, 4, 5]);
    expect(lessonStaff({ kind: 'staff', notes: 'C3:4 D3 E3 F3 | G3:1 |', hand: 'L' }).steps.map((s) => s.expect[0].finger)).toEqual([5, 4, 3, 2, 1]);
  });

  it('plays a listen block\'s notes, chords and rests, each length kept until the next', () => {
    expect(lessonSound('<C4 E4>:2 r:4 G4 | A4:2.')).toEqual([
      { midi: 60, beat: 0, beats: 2 }, { midi: 64, beat: 0, beats: 2 }, { midi: 67, beat: 3, beats: 1 }, { midi: 69, beat: 4, beats: 3 },
    ]);
    expect(() => lessonSound('C4:3')).toThrow();
  });

  it('opens drills, and finds a lesson by its id', () => {
    expect(lessonsOpening('orient.find').map((l) => l.id)).toEqual(['lesson.keys']);
    expect(lessonsOpening('scale.up')).toEqual([]);
    expect(lessonById('lesson.triads')?.title).toBe('Triads: root, third and fifth');
  });
});

describe('checkAnswer', () => {
  const q = (o: Partial<LessonQuestion>): LessonQuestion => ({ prompt: '', notes: ['D4', 'E4', 'G4'], hint: '', ...o });
  it('takes notes in order, in any octave unless exact', () => {
    expect(checkAnswer(q({}), [62, 76, 55])).toBe(true);
    expect(checkAnswer(q({}), [62, 67, 64])).toBe(false);                  // out of order
    expect(checkAnswer(q({}), [62, 64])).toBe(false);                      // too few
    expect(checkAnswer(q({ exact: true }), [62, 64, 67])).toBe(true);
    expect(checkAnswer(q({ exact: true }), [74, 64, 67])).toBe(false);
    expect(checkAnswer(q({ notes: ['C4', 'C4'] }), [48, 72])).toBe(true);  // C twice, any C
  });
  it('takes a chord held together: every note and no other, the right one lowest when it asks', () => {
    const c = q({ notes: ['E4', 'G4', 'C5'], together: true });
    expect(checkAnswer(c, [60, 64, 67])).toBe(true);                       // any order, any octave
    expect(checkAnswer(c, [60, 64, 67, 69])).toBe(false);                  // a key too many
    expect(checkAnswer(c, [60, 64])).toBe(false);
    expect(checkAnswer({ ...c, lowest: true }, [64, 67, 72])).toBe(true);
    expect(checkAnswer({ ...c, lowest: true }, [60, 64, 67])).toBe(false);  // root position, not the first inversion
    expect([answerLength(c), answerLength(q({ notes: ['C4', 'C4'] }))]).toEqual([3, 2]);
  });
  it('is ready to mark once enough is played: as many notes in order, or a chord\'s different notes in any order', () => {
    expect(answerReady(q({}), [62, 64])).toBe(false);
    expect(answerReady(q({}), [62, 62, 62])).toBe(true);                   // three notes, right or wrong
    const c = q({ notes: ['C4', 'E4', 'G4'], together: true });
    expect(answerReady(c, [60, 72, 64])).toBe(false);                      // two Cs are one note
    expect(answerReady(c, [60, 72, 64, 66])).toBe(true);
    expect(answerReady({ ...c, exact: true }, [60, 72, 64])).toBe(true);    // exact: three keys
  });
});
