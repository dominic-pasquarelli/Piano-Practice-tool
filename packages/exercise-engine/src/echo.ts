/** How well a played-back phrase matches the call it echoes. */
export interface EchoScore {
  /** Call notes found in the answer, in order (octave ignored). */
  matched: number;
  total: number;
  /** True when the answer is exactly the call's notes, in order, octave ignored, with nothing extra. */
  exact: boolean;
}

const pc = (m: number): number => ((m % 12) + 12) % 12;

/**
 * Score an echo by the longest run of the call's notes that the answer plays in order (a longest common
 * subsequence of pitch classes), so one wrong or extra note costs one note, not the rest of the phrase.
 */
export function echoScore(call: number[], answer: number[]): EchoScore {
  const a = call.map(pc), b = answer.map(pc);
  let prev = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const row = new Array<number>(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j++) row[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], row[j - 1]);
    prev = row;
  }
  const matched = prev[b.length];
  return { matched, total: a.length, exact: matched === a.length && b.length === a.length };
}
