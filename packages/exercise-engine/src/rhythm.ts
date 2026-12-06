/**
 * Rhythm of short phrases, for call and response. Onsets are in beats. Pure.
 */

export interface RhythmScore {
  /** Onsets of the call that the answer also has, once both start at their own first note. */
  matched: number;
  /** The longer of the two phrases, in notes: extra notes count against the match too. */
  total: number;
  /** Every note matches: the same rhythm. */
  same: boolean;
}

/**
 * Compare an answer's rhythm with a call's. Each phrase is measured from its own first note, so coming
 * in a little early or late does not matter; onsets within `tolerance` beats of each other match.
 */
export function rhythmScore(call: number[], answer: number[], tolerance = 0.25): RhythmScore {
  const rel = (xs: number[]): number[] => [...xs].sort((a, b) => a - b).map((x, _, s) => x - s[0]);
  const c = rel(call), a = rel(answer), used = new Set<number>();
  let matched = 0;
  for (const t of c) {
    let best = -1;
    a.forEach((u, j) => { if (!used.has(j) && Math.abs(u - t) <= tolerance && (best < 0 || Math.abs(u - t) < Math.abs(a[best] - t))) best = j; });
    if (best >= 0) { used.add(best); matched++; }
  }
  const total = Math.max(c.length, a.length);
  return { matched, total, same: total > 1 && matched === total };
}

/**
 * The rhythm as it is counted aloud: "1 & 2 3" for notes on beat 1, the half beat after it, beat 2 and
 * beat 3. An off-beat note whose beat was not played names its beat: "1 2& 3". Onsets are beats from the
 * start of the bar, rounded to the nearest half beat.
 */
export function countRhythm(onsets: number[], beatsPerBar = 4): string {
  const halves = [...onsets].sort((a, b) => a - b).map((t) => Math.round(t * 2));
  return halves.map((h, i) => {
    const beat = ((Math.floor(h / 2) % beatsPerBar) + beatsPerBar) % beatsPerBar + 1;
    if (h % 2 === 0) return String(beat);
    return i > 0 && halves[i - 1] === h - 1 ? '&' : `${beat}&`;
  }).join(' ');
}
