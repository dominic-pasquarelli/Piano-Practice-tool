import { type ReactElement, type ReactNode, useId } from 'react';

export interface DisclosureProps {
  /** The heading text, on the button that opens and closes the section. */
  title: ReactNode;
  /** A short note at the end of the heading, such as a count. */
  note?: ReactNode;
  /** A tooltip for the heading. */
  hint?: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  /** The heading's level in the page's outline. */
  level?: 2 | 3 | 4;
  className?: string;
  children: ReactNode;
}

/**
 * A heading that opens and closes the section under it: a button with `aria-expanded`, so screen readers
 * and the app's keyboard shortcuts treat it as a button. Driven by props only; the caller keeps the state.
 */
export function Disclosure({ title, note, hint, open, onToggle, level = 3, className, children }: DisclosureProps): ReactElement {
  const id = useId();
  const H = `h${level}` as const;
  return (
    <section className={`disclosure${open ? ' open' : ''}${className ? ` ${className}` : ''}`}>
      <H className="disclosure-head">
        <button type="button" aria-expanded={open} aria-controls={id} title={hint} onClick={() => onToggle(!open)}>
          <span className="disclosure-mark" aria-hidden="true" />
          <span className="disclosure-title">{title}</span>
          {note != null ? <span className="disclosure-note">{note}</span> : null}
        </button>
      </H>
      <div id={id} className="disclosure-body" hidden={!open}>{children}</div>
    </section>
  );
}
