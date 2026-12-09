import { type ReactElement, useMemo } from 'react';
import { SKILL_ORDER, describeSkill, drillById, lessonById, skillOf } from '@ppt/curriculum';
import { isDue } from '@ppt/progress';
import { stageOpen } from '@ppt/gates';
import { type SessionItem, countOpenStages, planSession, readyLessons } from '@ppt/session';
import { SessionList, duration } from '@ppt/ui';
import { useProgressVersion } from './hooks';
import { PracticeCard } from './PracticeTime';
import { PracticeMix } from './PracticeMix';
import { type SetupCardProps, SetupCard } from './SetupCard';
import { StageTests } from './StageTests';
import { type StageTestControls, useGateBook } from './useStageTest';
import { progress } from './services';
import { doneIn, useLessonBook } from './useLessons';
import { useSkillTree } from './useSkillTree';
import { type SessionControls, type SessionSummary, listItems } from './useSession';

const plural = (n: number, word: string, many = `${word}s`): string => `${n} ${n === 1 ? word : many}`;
/** How long a finished session stays on the Home screen. */
const SUMMARY_FOR_MS = 12 * 3600 * 1000;

function headline(items: SessionItem[]): string {
  const n = (r: SessionItem['reason']): number => items.filter((i) => i.reason === r).length;
  return [
    n('review') && plural(n('review'), 'review'),
    n('new') && `${n('new')} new`,
    n('practice') && `${n('practice')} to practise`,
  ].filter(Boolean).join(' · ');
}

function Summary({ last, onExplore, onJam, onKeepGoing }: { last: SessionSummary; onExplore: () => void; onJam: () => void; onKeepGoing: () => void }): ReactElement {
  const played = last.results.filter((r) => r != null) as number[];
  const avg = played.length ? Math.round((played.reduce((a, b) => a + b, 0) / played.length) * 100) : 0;
  const moved = last.items.map((it, i) => ({ it, before: it.before, after: last.after[i] })).filter((m) => m.before !== m.after);
  const name = (it: SessionItem): string => {
    const d = drillById(it.drill);
    return d ? `${describeSkill(d, it.key, it.hand).title} (${it.hand === 'B' ? 'both hands' : it.hand === 'L' ? 'left' : 'right'})` : it.skill;
  };
  return (
    <section className="card session-done" aria-label="Session complete">
      <div className="eyebrow">Session complete</div>
      <h2>{plural(last.items.length, 'drill')}{last.ms != null ? ` · ${duration(last.ms)} played` : ''} · {avg}% clean</h2>
      {moved.length ? (
        <ul className="moved">
          {moved.map(({ it, before, after }) => <li key={it.skill}>{name(it)}: <span className={`mastery ${before}`} /> {before} → <span className={`mastery ${after}`} /> {after}</li>)}
        </ul>
      ) : <p className="muted">No skill changed level this time. Mastery needs three good runs in a row.</p>}
      <p className="muted">{last.dueSoon ? `${plural(last.dueSoon, 'skill')} due for review by this time tomorrow.` : 'Nothing due for review by tomorrow.'}</p>
      <div className="actions">
        <button className="btn primary" onClick={onKeepGoing} title="More drills: what you have not played yet in this session">Keep going</button>
        <button className="btn" onClick={onJam}>Jam over a progression</button>
        <button className="btn" onClick={onExplore}>Free play in Explore</button>
      </div>
    </section>
  );
}

/** Home: one click to start practising, the last session's result, and overall progress. */
export interface HomeProps {
  session: SessionControls;
  onPlay: () => void;
  onExplore: () => void;
  onJam: () => void;
  onMap: () => void;
  onStats: () => void;
  tests: StageTestControls;
  /** Open the test screen. */
  onTest: () => void;
  /** Daily goal in minutes; 0 for none. */
  goalMin: number;
  /** Add more drills to the session just finished, and play them. */
  onKeepGoing: () => void;
  /** Open a lesson. */
  onLesson: (id: string) => void;
  /** For the setup checklist: whether sound is off, the timing correction, and Settings opened at a card. */
  setup: SetupCardProps;
}

/** Lessons that would open drills now: read one, answer its questions, and the drills it opens join the sessions. */
function LessonsReady({ onLesson }: { onLesson: (id: string) => void }): ReactElement | null {
  const model = useSkillTree(), book = useGateBook();
  const ready = useMemo(() => readyLessons(model, progress, Date.now(), (n) => stageOpen(n, book)), [model, book]);
  if (!ready.length) return null;
  return (
    <section className="card lessons-ready" aria-label="Lessons ready">
      <div className="eyebrow">{ready.length === 1 ? 'A lesson opens new drills' : 'Lessons open new drills'}</div>
      <ul>
        {ready.map((r) => (
          <li key={r.lesson}>
            <button className="btn" onClick={() => onLesson(r.lesson)}>Read: {lessonById(r.lesson)?.title}</button>
            <span className="muted"> opens {r.opens.map((d) => drillById(d)?.title ?? d).join(' and ')}</span>
          </li>
        ))}
      </ul>
      <p className="muted small">A short page to read, then a few questions to answer on the keys.</p>
    </section>
  );
}

/** "stage 0", "stages 0 and 1", "stages 0 to 3" (stage 7 has no drills, so 6 then 8 still reads as a run). */
function stagesText(stages: number[]): string {
  if (stages.length === 1) return `stage ${stages[0]}`;
  if (stages.length === 2) return `stages ${stages[0]} and ${stages[1]}`;
  return `stages ${stages[0]} to ${stages[stages.length - 1]}`;
}

export function Home({ session, onPlay, onExplore, onJam, onMap, onStats, goalMin, tests, onTest, onKeepGoing, onLesson, setup }: HomeProps): ReactElement {
  const version = useProgressVersion();
  const { active, last } = session;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const book = useGateBook(), read = useLessonBook();
  const plan = useMemo(() => planSession(progress, { now: Date.now(), stageOpen: (n) => stageOpen(n, book), lessonDone: doneIn(read), refresh: book.refresh }), [version, book, read]);
  // Counted over the stages open now, so a new player's count is out of stage 0 rather than the whole course.
  const counts = useMemo(() => {
    const now = Date.now(), c = countOpenStages(progress, now, (n) => stageOpen(n, book));
    const due = SKILL_ORDER.filter((ref) => { const r = progress.get(skillOf(ref)); return r && isDue(r, now); }).length;
    return { ...c.mastery, due, open: c.open, course: c.course, stages: c.stages };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, book]);
  const recent = last && Date.now() - last.finishedAt < SUMMARY_FOR_MS ? last : null;

  return (
    <main id="main" className="home">
      <div className="home-main">
      {active ? null : <SetupCard {...setup} />}
      <section className="card today">
        {active ? (
          <>
            <div className="eyebrow">Session in progress</div>
            <h2>Drill {active.index + 1} of {active.items.length}</h2>
            <SessionList items={listItems(active.items, active)} label="Session in progress" />
            <div className="actions">
              <button className="btn primary big" onClick={onPlay}>Resume session</button>
              <button className="btn" onClick={session.finish}>End session</button>
            </div>
          </>
        ) : (
          <>
            <div className="eyebrow">Today's session</div>
            <h2>{headline(plan) || 'Nothing to plan'}</h2>
            <SessionList items={listItems(plan)} label="Today's drills" />
            <div className="actions">
              <button className="btn primary big" disabled={!plan.length} onClick={() => { session.start(plan); onPlay(); }}>Start today's session</button>
            </div>
            <p className="muted small">Reviews come back after 1, 3, 7 and 16 days while they go well. One new drill unlocks when the one before it is solid: three good runs in a row, on at least two different days.</p>
          </>
        )}
      </section>
      {active ? null : <LessonsReady onLesson={onLesson} />}
      <PracticeMix session={session} onPlay={onPlay} />
      </div>
      <div className="home-side">
        <StageTests tests={tests} onOpen={onTest} />
        <PracticeCard goalMin={goalMin} onStats={onStats} />
        {recent && !active ? <Summary last={recent} onExplore={onExplore} onJam={onJam} onKeepGoing={onKeepGoing} /> : null}
        <section className="card" aria-label="Progress">
          <div className="eyebrow">Progress</div>
          <div className="counts">
            {(['solid', 'learning', 'stale'] as const).map((m) => (
              <div key={m}><span className={`mastery ${m}`} /> <b>{counts[m]}</b> {m}</div>
            ))}
            <div><span className="mastery new" /> <b>{counts.open - counts.new}</b> of {counts.open} started</div>
          </div>
          <p className="muted small">In {stagesText(counts.stages)}, open to you now. The whole course has {counts.course.toLocaleString()} skills: each drill in each key and hand.</p>
          <p className="muted">{counts.due ? `${plural(counts.due, 'skill')} due for review now.` : 'Nothing due for review right now.'}</p>
          <div className="actions"><button className="btn" onClick={onMap}>Open the skill map</button></div>
        </section>
      </div>
    </main>
  );
}
