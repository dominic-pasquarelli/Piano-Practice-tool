/** Practice time in words: what the calendar, the stat tiles and the header say. Pure. */

const MIN = 60_000;

/** A length of practice: "0 min", "under a minute", "12 min", "1 h 5 min", "2 h". */
export function duration(ms: number): string {
  if (ms <= 0) return '0 min';
  if (ms < MIN) return 'under a minute';
  const min = Math.round(ms / MIN);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** One amount against another: "6 min more than yesterday", "4 min less than yesterday", "the same as yesterday". */
export function versus(ms: number, other: number, than: string): string {
  const diff = Math.round((ms - other) / MIN);
  if (diff === 0) return `about the same as ${than}`;
  return `${duration(Math.abs(diff) * MIN)} ${diff > 0 ? 'more' : 'less'} than ${than}`;
}

/** Whether an amount is up on another, by at least a minute: for the arrow beside a comparison. */
export function trend(ms: number, other: number): 'up' | 'down' | 'same' {
  const diff = Math.round((ms - other) / MIN);
  return diff > 0 ? 'up' : diff < 0 ? 'down' : 'same';
}

/** Days in a row: "1 day", "5 days". */
export const days = (n: number): string => `${n} ${n === 1 ? 'day' : 'days'}`;

/** How far through a daily goal: "12 of 15 min", or "Goal reached: 18 min" once it is met. */
export function goalText(ms: number, goalMs: number): string {
  return ms >= goalMs ? `Goal reached: ${duration(ms)}` : `${Math.floor(ms / MIN)} of ${Math.round(goalMs / MIN)} min`;
}
