import type { Step } from '@ppt/exercise-engine';

/** The C (36 to 72) whose octave holds the most notes of these steps: where the computer keyboard's octave goes. */
export function keysBaseFor(steps: Step[]): number {
  const all = steps.flatMap((s) => s.expect.map((n) => n.midi));
  let best = 60, covered = -1;
  for (let c = 36; c <= 72; c += 12) {
    const n = all.filter((m) => m >= c && m <= c + 12).length;
    if (n > covered) { best = c; covered = n; }
  }
  return best;
}
