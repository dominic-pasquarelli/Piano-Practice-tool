/**
 * Text shown in small capitals is uppercased by CSS, which would turn a minor chord's numeral (iv) into a major
 * one (IV). These helpers find the lowercase chord numerals in a text so they can be kept as written.
 */

/** A lowercase Roman numeral standing alone, with an optional chord mark: i, iv, vii°, iiø7, im6. */
const LOWER_NUMERAL = /(?<![\p{L}\d])(?:vii|vi|iv|v|iii|ii|i)(?:ø7|°7|m6|7|°|ø)?(?![\p{L}\d])/gu;

export interface CaseRun {
  text: string;
  /** Keep this run's case when the text around it is uppercased. */
  keep: boolean;
}

/** The text in runs, the lowercase chord numerals in runs of their own to keep: "from i, iv and V". */
export function caseRuns(text: string): CaseRun[] {
  const runs: CaseRun[] = [];
  let at = 0;
  for (const m of text.matchAll(LOWER_NUMERAL)) {
    if (m.index > at) runs.push({ text: text.slice(at, m.index), keep: false });
    runs.push({ text: m[0], keep: true });
    at = m.index + m[0].length;
  }
  if (at < text.length) runs.push({ text: text.slice(at), keep: false });
  return runs;
}
