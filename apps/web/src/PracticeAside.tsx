import { type ReactElement, useEffect, useMemo, useRef, useState } from 'react';
import { DRILLS, type HandChoice, STAGES, drillById } from '@ppt/curriculum';
import { gateBefore, stageOpen } from '@ppt/gates';
import { Disclosure, LockMark, SessionList } from '@ppt/ui';
import { KeyPicker } from './KeyPicker';
import { useProgressVersion } from './hooks';
import { useGateBook } from './useStageTest';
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
  const book = useGateBook();
  const active = session.active;
  const currentStage = drillById(current)?.stage;
  // Stages fold, so the library is a screen long rather than the whole course; the open drill's stage opens.
  const [open, setOpen] = useState<number[]>(() => currentStage == null ? [0] : [currentStage]);
  useEffect(() => {
    if (currentStage != null) setOpen((o) => o.includes(currentStage) ? o : [...o, currentStage]);
  }, [currentStage]);
  const toggle = (n: number, isOpen: boolean): void => setOpen((o) => isOpen ? [...o, n] : o.filter((x) => x !== n));

  const library = useMemo(() => STAGES.map((stage) => {
    const drills = DRILLS.filter((d) => d.stage === stage.n).map((d) => {
      const h = d.hands.includes(handPref) ? handPref : d.hands[0];
      return { d, mastery: progress.mastery(`${d.id}.${keyName}.${h}`) };
    });
    if (!drills.length) return null;
    const solid = drills.filter((x) => x.mastery === 'solid' || x.mastery === 'stale').length;
    // A stage the tests have not opened yet stays playable, marked, so a curious player can try it.
    const opener = stageOpen(stage.n, book) ? null : gateBefore(stage.n)?.stage ?? null;
    const opens = opener == null ? '' : `Opens once the stage ${opener} test is passed.`;
    return (
      <Disclosure key={stage.n} className={`stage${opener == null ? '' : ' locked'}`} hint={opens ? `${opens} ${stage.blurb}` : stage.blurb}
        title={<>{opener == null ? null : <LockMark />}{stage.n} · {stage.title}{opener == null ? null : <span className="sr-only">, not open yet</span>}</>}
        note={<>{solid}/{drills.length}<span className="sr-only"> solid in {keyName}</span></>}
        open={open.includes(stage.n)} onToggle={(o) => toggle(stage.n, o)}>
        {opens ? <p className="stage-note">{opens} You can try these now; sessions bring them in once it opens.</p> : null}
        {drills.map(({ d, mastery }) => (
          <button key={d.id} className="drill" aria-pressed={d.id === current} onClick={() => onDrill(d.id)}>
            <span className={`mastery ${mastery}`} title={mastery} />{d.title}<span className="sr-only">, {mastery}</span>
          </button>
        ))}
      </Disclosure>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [handPref, keyName, current, version, onDrill, open, book]);

  // Keep the open drill in view when the list scrolls on its own (wide layouts, where the sticky list is the drills' offsetParent).
  const aside = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = aside.current, el = box?.querySelector<HTMLElement>('.drill[aria-pressed="true"]');
    if (!box || !el || box.scrollHeight <= box.clientHeight) return;
    const top = el.offsetTop, bottom = top + el.offsetHeight;
    if (top < box.scrollTop || bottom > box.scrollTop + box.clientHeight) box.scrollTop = top - box.clientHeight / 3;
  }, [current, active]);

  if (active) {
    return (
      <aside className="card library" ref={aside}>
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
    <aside className="card library" ref={aside}>
      <div className="eyebrow">Key</div>
      <KeyPicker value={keyName} onChange={onKey} />
      <h2 className="eyebrow">Drills</h2>
      {library}
      <div className="legend"><span className="mastery new" /> new <span className="mastery learning" /> learning <span className="mastery solid" /> solid <span className="mastery stale" /> stale</div>
    </aside>
  );
}
