import type { ReactElement } from 'react';

/** A small padlock drawn in the text colour, for something not open yet. Decorative: say it in words beside it. */
export function LockMark(): ReactElement {
  return (
    <svg className="lock-mark" viewBox="0 0 12 14" aria-hidden="true">
      <path d="M3.5 6V4.25a2.5 2.5 0 0 1 5 0V6" />
      <rect x="1.5" y="6" width="9" height="7" rx="1.5" />
    </svg>
  );
}
