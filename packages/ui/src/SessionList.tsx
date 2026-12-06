import { type ReactElement, memo } from 'react';

export interface SessionListItem {
  title: string;
  detail: string;
  /** Short badge text, e.g. "New" or "Review". */
  tag: string;
  tagKind: 'new' | 'review' | 'practice' | 'refresh' | 'mix';
  /** Where this item stands in a session being played; omit for a plan not yet started. */
  state?: 'done' | 'now' | 'next';
  /** Result shown on done items, e.g. "100%". */
  score?: string;
}

export interface SessionListProps {
  items: SessionListItem[];
  label: string;
}

/** A session's drills in playing order, with why each one is there and, once started, how it went. */
export const SessionList = memo(function SessionList({ items, label }: SessionListProps): ReactElement {
  return (
    <ol className="session-list" aria-label={label}>
      {items.map((it, i) => (
        <li key={i} className={it.state ?? ''} aria-current={it.state === 'now' ? 'step' : undefined}>
          <span className="sl-mark" aria-hidden="true">{it.state === 'done' ? '✓' : i + 1}</span>
          <span className="sl-text"><b>{it.title}</b><small>{it.detail}</small></span>
          <span className={`sl-tag ${it.tagKind}`}>{it.tag}</span>
          {it.score ? <span className="sl-score">{it.score}</span> : null}
        </li>
      ))}
    </ol>
  );
});
