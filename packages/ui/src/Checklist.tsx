import { type ReactElement, type ReactNode, useId } from 'react';

export interface ChecklistStep {
  id: string;
  title: string;
  /** A line under the title: what to do, or how it went. */
  detail?: ReactNode;
  done: boolean;
  /** A control for the step, shown while it is not done. */
  action?: ReactNode;
}

export interface ChecklistProps {
  title: string;
  steps: ChecklistStep[];
  /** A line under the heading. */
  intro?: ReactNode;
  /** Shown with a button to hide the list, when given. */
  onHide?: () => void;
  hideLabel?: string;
}

/** A short list of steps, each ticked when done, with a control for each step left. Driven by props only. */
export function Checklist({ title, steps, intro, onHide, hideLabel = 'Hide this' }: ChecklistProps): ReactElement {
  const id = useId();
  const done = steps.filter((s) => s.done).length;
  return (
    <section className="card checklist" aria-labelledby={id}>
      <div className="checklist-head">
        <h2 id={id} className="eyebrow">{title}</h2>
        <span className="checklist-count">{done} of {steps.length} done</span>
      </div>
      {intro ? <p className="checklist-intro">{intro}</p> : null}
      <ol>
        {steps.map((s, i) => (
          <li key={s.id} className={`checklist-step${s.done ? ' done' : ''}`}>
            <span className="checklist-mark" aria-hidden="true">{s.done ? '✓' : i + 1}</span>
            <div className="checklist-text">
              <b>{s.title}</b><span className="sr-only">{s.done ? ': done' : ': to do'}</span>
              {s.detail ? <span className="checklist-detail">{s.detail}</span> : null}
            </div>
            {!s.done && s.action ? <div className="checklist-action">{s.action}</div> : null}
          </li>
        ))}
      </ol>
      {onHide ? <button className="linkbtn checklist-hide" onClick={onHide}>{hideLabel}</button> : null}
    </section>
  );
}
