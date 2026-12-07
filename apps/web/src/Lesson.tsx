import { type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type Lesson, type LessonBlock, SKILL_ORDER, TRACKS, answerLength, answerReady, checkAnswer, drillById, lessonById, lessonMidi, lessonSound, lessonStaff,
  playedCount, skillOf, skillTitle,
} from '@ppt/curriculum';
import { stageOpen } from '@ppt/gates';
import { isUnlocked } from '@ppt/session';
import { noteName, parseNote } from '@ppt/theory';
import { type KeyMark, Keyboard, type LessonBlockView, LessonPage, Staff } from '@ppt/ui';
import { useActions } from './actions';
import { type Playing, playHeard } from './earPlayer';
import { useNotes } from './hooks';
import { fitHint, spanOf, useKeyRange } from './keyRange';
import { keysBaseForNotes } from './keysBase';
import { keyboard, lessons, pointer, progress } from './services';
import { doneIn, useLessonBook } from './useLessons';
import { useGateBook } from './useStageTest';

/** How fast a lesson's sounds are played. */
const LESSON_BPM = 80;
const NO_FLASH = new Map<number, 'hit' | 'wrong'>();

/** 'Eb4' named as on the keys: E♭. */
const keyName = (note: string): string => noteName(parseNote(note.replace(/-?\d+$/, '')));

function blockView(b: LessonBlock): LessonBlockView {
  switch (b.kind) {
    case 'keys': return { kind: 'keys', keys: b.notes.map((n) => ({ midi: lessonMidi(n), name: keyName(n) })), caption: b.caption };
    case 'staff': return { kind: 'staff', ...lessonStaff(b), caption: b.caption };
    case 'listen': return { kind: 'listen', caption: b.caption };
    default: return b;
  }
}

export interface LessonScreenProps {
  id: string;
  /** Leave the lesson: back where it was opened from. */
  onLeave: () => void;
  /** Open a skill in Practice: a drill the lesson has opened. */
  onPractise: (skill: string) => void;
}

/** A lesson (docs/09-tracks.md): read a short page, then answer its questions on the keys. Done once each is answered right. */
export function LessonScreen({ id, onLeave, onPractise }: LessonScreenProps): ReactElement {
  const lesson = lessonById(id);
  if (!lesson) {
    return (
      <main id="main" className="lesson">
        <section className="card"><p>That lesson is not in the app.</p><button className="btn" onClick={onLeave}>Back</button></section>
      </main>
    );
  }
  return <LessonView key={id} lesson={lesson} onLeave={onLeave} onPractise={onPractise} />;
}

type Phase = 'read' | 'ask' | 'done';

function LessonView({ lesson, onLeave, onPractise }: { lesson: Lesson; onLeave: () => void; onPractise: (skill: string) => void }): ReactElement {
  const [phase, setPhase] = useState<Phase>('read');
  const track = TRACKS.find((t) => t.id === lesson.track)?.title ?? lesson.track;
  const done = useLessonBook()[lesson.id];
  return (
    <main id="main" className="lesson">
      <section className="card lesson-head">
        <div className="eyebrow">Lesson · {track} · stage {lesson.stage}{done ? ' · done' : ''}</div>
        <h2>{lesson.title}</h2>
      </section>
      {phase === 'read' ? <ReadPhase lesson={lesson} onAsk={() => setPhase('ask')} onLeave={onLeave} />
        : phase === 'ask' ? <AskPhase lesson={lesson} onDone={() => { lessons.done(lesson.id); setPhase('done'); }} onLeave={onLeave} />
        : <DonePhase lesson={lesson} onAgain={() => setPhase('read')} onLeave={onLeave} onPractise={onPractise} />}
    </main>
  );
}

function ReadPhase({ lesson, onAsk, onLeave }: { lesson: Lesson; onAsk: () => void; onLeave: () => void }): ReactElement {
  const blocks = useMemo(() => lesson.page.map(blockView), [lesson]);
  const [sounding, setSounding] = useState<number | null>(null);
  const sound = useRef<Playing | null>(null), timer = useRef<number | undefined>(undefined);
  const hush = useCallback(() => { sound.current?.stop(); sound.current = null; clearTimeout(timer.current); setSounding(null); }, []);
  useEffect(() => hush, [hush]);
  useNotes();                                          // the lit keys sound when pressed
  const listen = (i: number): void => {
    const b = lesson.page[i];
    if (b.kind !== 'listen') return;
    hush();
    const p = playHeard(lessonSound(b.notes), LESSON_BPM);
    sound.current = p;
    setSounding(i);
    timer.current = window.setTimeout(() => { sound.current = null; setSounding(null); }, p.ms);
  };
  return (
    <section className="card" aria-label="Read">
      <LessonPage blocks={blocks} onListen={listen} sounding={sounding} onPress={(m) => pointer.press(m)} onRelease={(m) => pointer.release(m)} />
      <div className="actions">
        <button className="btn primary" onClick={onAsk}>Now the questions ({lesson.questions.length})</button>
        <button className="btn" onClick={onLeave}>Back</button>
      </div>
    </section>
  );
}

/** Where a question is: waiting for the answer, answered wrong (the hint shown, try again), or answered right. */
type Mark = 'wait' | 'wrong' | 'right';

function AskPhase({ lesson, onDone, onLeave }: { lesson: Lesson; onDone: () => void; onLeave: () => void }): ReactElement {
  const [index, setIndex] = useState(0);
  const [played, setPlayed] = useState<number[]>([]);
  const [mark, setMark] = useState<Mark>('wait');
  const [shown, setShown] = useState(false);
  const playedRef = useRef<number[]>([]), markRef = useRef<Mark>('wait');
  const q = lesson.questions[index], last = index + 1 >= lesson.questions.length;
  const answer = useMemo(() => q.notes.map(lessonMidi), [q]);
  useEffect(() => { keyboard.base = keysBaseForNotes(answer); }, [answer]);
  const show = useMemo(() => (q.show ? lessonStaff(q.show) : null), [q]);
  const { device, view } = useKeyRange();
  const rangeHint = fitHint(device, q.exact ? spanOf(answer) : null, false);

  const setBoth = (p: number[], m: Mark): void => { playedRef.current = p; markRef.current = m; setPlayed(p); setMark(m); };
  const down = useNotes((e) => {
    if (e.kind !== 'on' || markRef.current === 'right') return;
    const all = [...playedRef.current, e.midi];
    if (!answerReady(q, all)) setBoth(all, markRef.current);
    else if (checkAnswer(q, all)) setBoth(all, 'right');
    else setBoth([], 'wrong');
  });
  const next = (): void => {
    if (last) { onDone(); return; }
    setIndex(index + 1); setBoth([], 'wait'); setShown(false);
  };
  useActions({ start: () => { if (mark === 'right') next(); } });

  // The answer's keys, named, once it is right or the player asks to be shown.
  const marks = useMemo(() => new Map<number, KeyMark>(mark === 'right' || shown ? answer.map((m) => [m, { state: 'target', hand: 'R' }]) : []), [answer, mark, shown]);
  const names = useMemo(() => new Map(answer.map((m, i) => [m, keyName(q.notes[i])])), [answer, q]);
  const nameOf = useCallback((m: number) => (marks.has(m) ? names.get(m) ?? '' : ''), [marks, names]);
  const need = answerLength(q);
  const status = mark === 'right' ? `Right.${last ? '' : ' Next question: press Next, or Space.'}`
    : mark === 'wrong' ? `Not quite. ${q.hint}`
    : played.length ? `${playedCount(q, played)} of ${need} notes played.`
    : q.together ? 'Play the notes together, or one after another.' : need > 1 ? `Play ${need} notes.` : 'Play one note.';

  return (
    <>
      <section className="card lesson-ask" aria-labelledby="lesson-q">
        <ol className="ear-dots" aria-label={`Question ${index + 1} of ${lesson.questions.length}`}>
          {lesson.questions.map((_, i) => <li key={i} className={i < index || (i === index && mark === 'right') ? 'ok' : i === index ? 'now' : ''} />)}
        </ol>
        <h3 id="lesson-q" className="lesson-prompt">{q.prompt}</h3>
        {show ? <Staff steps={show.steps} status={[]} current={null} labels="none" signature={show.signature} time={show.time} /> : null}
        <p className={`ear-status${mark === 'right' ? ' ok' : mark === 'wrong' ? ' miss' : ''}`} aria-live="polite">{status}</p>
        <div className="actions">
          {mark === 'right'
            ? <button className="btn primary" onClick={next}>{last ? 'Finish the lesson' : 'Next'}</button>
            : <button className="btn" disabled={shown} onClick={() => setShown(true)}>Show me</button>}
          <button className="btn" onClick={onLeave}>Leave the lesson</button>
        </div>
      </section>
      <section className="card">
        {rangeHint ? <p className="kb-hint" role="status">{rangeHint}</p> : null}
        <Keyboard range={view} playable={device} marks={marks} pressed={down} flash={NO_FLASH} showNames showFingers={false} nameOf={nameOf}
          onPress={(m) => pointer.press(m)} onRelease={(m) => pointer.release(m)} />
      </section>
    </>
  );
}

function DonePhase({ lesson, onAgain, onLeave, onPractise }: { lesson: Lesson; onAgain: () => void; onLeave: () => void; onPractise: (skill: string) => void }): ReactElement {
  const book = useLessonBook(), gateBook = useGateBook();
  const opened = lesson.opens.map((drill) => {
    const first = SKILL_ORDER.find((r) => r.drill === drill);
    const open = !!first && isUnlocked(first, progress, Date.now(), (n) => stageOpen(n, gateBook), doneIn(book));
    return { drill, title: drillById(drill)?.title ?? drill, skill: open && first ? skillOf(first) : null };
  });
  return (
    <section className="card lesson-done" aria-label="Lesson done">
      <h3>Lesson done</h3>
      <p>It opens {opened.map((o) => o.title).join(' and ')}.</p>
      <ul className="lesson-opens">
        {opened.map((o) => (
          <li key={o.drill}>
            {o.skill ? <button className="btn primary" onClick={() => onPractise(o.skill!)}>Practise: {skillTitle(o.skill)}</button>
              : <span className="muted">{o.title}: not open yet. It opens once what it is built on is learned; the skill map shows what.</span>}
          </li>
        ))}
      </ul>
      <div className="actions">
        <button className="btn" onClick={onLeave}>Back</button>
        <button className="btn" onClick={onAgain}>Read it again</button>
      </div>
    </section>
  );
}
