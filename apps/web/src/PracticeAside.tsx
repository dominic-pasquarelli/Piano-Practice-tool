import { type ReactElement, useMemo } from 'react';
import { DRILLS, type HandChoice, STAGES } from '@ppt/curriculum';
import { SessionList } from '@ppt/ui';
import { KeyPicker } from './KeyPicker';
import { useProgressVersion } from './hooks';
import { progress } from './services';
import { type SessionControls, listItems } from './useSession';

export interface PracticeAsideProps {
  session: SessionControls;
  onSessionNext: () => void;
  onSessionEnd: () => void;
  keyName: string;
  onKey: (k: string) => void;
  handPref: HandChoice;
  /** The drill open now. */
  current: string;
  onDrill: (id: string) => void;
}

/** Beside a drill: the session's list while one is running, otherwise the key and the drill library by stage. */
export function PracticeAside({ session, onSessionNext, onSessionEnd, keyName, onKey, handPref, current, onDrill }: PracticeAsideProps): ReactElement {
  const version = useProgressVersion();
  const active = session.active;
  const library = useMemo(() => STAGES.map((stage) => (
    <section key={stage.n}>
      <h3 title={stage.blurb}>{stage.n} · {stage.title}</h3>
      {DRILLS.filter((d) => d.stage === stage.n).map((d) => {
        const h = d.hands.includes(handPref) ? handPref : d.hands[0];
        const mastery = progress.mastery(`${d.id}.${keyName}.${h}`);
        return (
          <button key={d.id} className="drill" aria-pressed={d.id === current} onClick={() => onDrill(d.id)}>
            <span className={`mastery ${mastery}`} title={mastery} />{d.title}<span className="sr-only">, {mastery}</span>
          </button>
        );
      })}
    </section>
    // eslint-disable-next-line react-hooks/exhaustive-deps
  )), [handPref, keyName, current, version, onDrill]);

  if (active) {
    return (
      <aside className="card library">
        <div className="eyebrow">Today's session · drill {active.index + 1} of {active.items.length}</div>
        <SessionList items={listItems(active.items, active)} label="Today's session" />
        <div className="actions">
          <button className="btn" onClick={onSessionNext}>Skip drill</button>
          <button className="btn" onClick={onSessionEnd}>End session</button>
        </div>
      </aside>
    );
  }
  return (
    <aside className="card library">
      <div className="eyebrow">Key</div>
      <KeyPicker value={keyName} onChange={onKey} />
      <h2 className="eyebrow">Drills</h2>
      {library}
      <div className="legend"><span className="mastery new" /> new <span className="mastery learning" /> learning <span className="mastery solid" /> solid <span className="mastery stale" /> stale</div>
    </aside>
  );
}
