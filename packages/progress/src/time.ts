/** Days, kept apart so every module of the package can use them without importing the index. */

export const DAY_MS = 24 * 3600 * 1000;

/** The local calendar day of a time, as a day number: two times on the same date give the same number. */
export function localDay(ms: number): number {
  const d = new Date(ms);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
}

/** The date of a day number (from localDay): year, month (0 to 11), day of the month and weekday (0 = Sunday). */
export function dateOfDay(day: number): { year: number; month: number; date: number; weekday: number } {
  const d = new Date(day * DAY_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth(), date: d.getUTCDate(), weekday: d.getUTCDay() };
}

/** When a local day starts, in ms since epoch: the inverse of `localDay`. */
export function dayStart(day: number): number {
  const d = dateOfDay(day);
  return new Date(d.year, d.month, d.date).getTime();
}
