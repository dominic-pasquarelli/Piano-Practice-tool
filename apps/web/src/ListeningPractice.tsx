import { type ReactElement, useCallback, useEffect, useState } from 'react';
import { DRILLS, type DrillTemplate, type HandChoice, describeSkill, handFree, keyFor, skillId } from '@ppt/curriculum';
import { solidAfterAnotherDay, solidCount } from '@ppt/progress';
import { KeepCase } from '@ppt/ui';
import { EarRound } from './Listening';
import { PracticeAside } from './PracticeAside';
import { SessionNext } from './SessionNext';
import type { PracticeProps } from './Practice';
import { gates, practiceLog, progress } from './services';
import { useActions } from './actions';
import { listItems } from './useSession';

const HAND_BUTTONS: [HandChoice, string][] = [['L', 'L'], ['R', 'R']];
const newSeed = (): number => Math.floor(Math.random() * 2 ** 31);

/** Practising a listening drill: rounds of questions, marked as you go, each round saved like a run of a drill. */
export function ListeningPractice(props: PracticeProps & { template: DrillTemplate }): ReactElement {
  const { keyName, onKey, session, onSessionNext, onSessionEnd, onKeepGoing, onDrill, handPref, onHand, template } = props;
  const active = session.active, item = active ? active.items[active.index] : null;
  const key = item?.key ?? keyFor(template, keyName);
  const hand = item ? item.hand : template.hands.includes(handPref) ? handPref : template.hands[0];
  const skill = skillId(template.id, key, hand);
  const [seed, setSeed] = useState(newSeed);
  const [result, setResult] = useState<number | null>(null);
  useEffect(() => { setResult(null); setSeed(newSeed()); }, [skill]);

  const { record } = session;
  const onDone = useCallback((accuracy: number) => {
    const now = Date.now();
    progress.record(skill, { accuracy, mode: 'wait', at: now });
    practiceLog.run(now, { skill, accuracy, timing: 'wait', see: 'listening', solid: solidCount(progress, now) });
    gates.practised(skill, 'listening', accuracy);
    if (item?.skill === skill) record(accuracy);
    setResult(accuracy);
  }, [skill, item, record]);
  const again = (): void => { setResult(null); setSeed(newSeed()); };
  const text = describeSkill(template, key, hand);
  const nextDrill = DRILLS[(DRILLS.indexOf(template) + 1) % DRILLS.length];
  useActions({ start: () => { if (result != null) again(); }, next: () => (active ? onSessionNext() : onDrill(nextDrill.id)) });
  const upNext = active && active.index + 1 < active.items.length ? listItems([active.items[active.index + 1]])[0] : null;

  return (
    <div className="layout">
      <PracticeAside session={session} onSessionNext={onSessionNext} onSessionEnd={onSessionEnd} keyName={keyName} onKey={onKey}
        handPref={handPref} current={template.id} onDrill={onDrill} />
      <main id="main" className="ear-practice">
        {result != null ? (
          <section className="summary card" aria-labelledby="ear-done">
            <h2 id="ear-done">Round complete</h2>
            <p>{Math.round(result * 100)}% right.</p>
            {solidAfterAnotherDay(progress.get(skill))
              ? <p className="another-day">Three good rounds in a row. One more good round on another day and it counts as solid.</p>
              : null}
            <div className="actions">
              <button className="btn" onClick={again}>Again, new questions</button>
              {active
                ? <SessionNext upNext={upNext ? `${upNext.title}, ${upNext.detail.toLowerCase()}` : null} onNext={onSessionNext} onKeepGoing={onKeepGoing} />
                : <button className="btn primary" onClick={() => onDrill(nextDrill.id)}>Next: {nextDrill.title}</button>}
            </div>
          </section>
        ) : null}
        <EarRound key={`${skill}|${seed}`} template={template} keyName={key} hand={hand} seed={seed} onDone={onDone}
          eyebrow={<><span className="as-written">{text.title}</span> · <KeepCase text={text.subtitle} /></>} />
        <section className="card transport">
          {!handFree(template) ? (
            <div className="seg" role="group" aria-label="Hand">
              {HAND_BUTTONS.map(([h, label]) => (
                <button key={h} aria-pressed={hand === h} disabled={!template.hands.includes(h) || (!!item && h !== hand)} onClick={() => onHand(h)}>{label}</button>
              ))}
            </div>
          ) : null}
          <span className="spacer" />
          <button className="btn" onClick={again}>New questions</button>
        </section>
      </main>
    </div>
  );
}
