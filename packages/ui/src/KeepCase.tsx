import type { ReactElement } from 'react';
import { caseRuns } from './keepCase';

/**
 * Text for a place that is uppercased by CSS, with its lowercase chord numerals in spans of class `as-written`,
 * which the app styles with `text-transform: none`.
 */
export function KeepCase({ text }: { text: string }): ReactElement {
  return <>{caseRuns(text).map((r, i) => (r.keep ? <span key={i} className="as-written">{r.text}</span> : r.text))}</>;
}
