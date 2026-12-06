/**
 * The player's own keyboard: how many keys it has and which notes they send right now. Pure. A keyboard's
 * octave buttons move its notes by whole octaves without changing its size, so the range follows the notes
 * it receives; "Find my keyboard" (lowest key, then highest) sets it outright.
 */

/** Lowest and highest MIDI note, both included. */
export interface DeviceRange {
  lo: number;
  hi: number;
}

/** Common sizes, at their usual notes with the octave buttons in the middle. */
export const KEYBOARD_SIZES: (DeviceRange & { keys: number })[] = [
  { keys: 25, lo: 48, hi: 72 },
  { keys: 37, lo: 48, hi: 84 },
  { keys: 49, lo: 36, hi: 84 },
  { keys: 61, lo: 36, hi: 96 },
  { keys: 76, lo: 28, hi: 103 },
  { keys: 88, lo: 21, hi: 108 },
];

/** What the drills are written for: 49 keys from C2. */
export const DRILL_RANGE: DeviceRange = { lo: 36, hi: 84 };
/** The fewest keys "Find my keyboard" accepts: an octave. */
export const MIN_KEYS = 13;
const MIDI_LO = 0, MIDI_HI = 127;

export const keysIn = (r: DeviceRange): number => r.hi - r.lo + 1;
export const sameRange = (a: DeviceRange, b: DeviceRange): boolean => a.lo === b.lo && a.hi === b.hi;
const BLACK = new Set([1, 3, 6, 8, 10]);
const isBlack = (midi: number): boolean => BLACK.has(((midi % 12) + 12) % 12);

/** The range after a note from the keyboard: unchanged if the note is on it, otherwise moved by whole octaves to take it in. */
export function followNote(r: DeviceRange, midi: number): DeviceRange {
  let shift = 0;
  if (midi > r.hi) shift = Math.ceil((midi - r.hi) / 12) * 12;
  else if (midi < r.lo) shift = -Math.ceil((r.lo - midi) / 12) * 12;
  if (!shift || r.lo + shift < MIDI_LO || r.hi + shift > MIDI_HI) return r;
  return { lo: r.lo + shift, hi: r.hi + shift };
}

/** The range from its two end keys, in either order; null if they are less than an octave apart. */
export function rangeFrom(a: number, b: number): DeviceRange | null {
  const r = { lo: Math.min(a, b), hi: Math.max(a, b) };
  return keysIn(r) >= MIN_KEYS ? r : null;
}

/** What it takes to play notes from `lo` to `hi`: nothing, the octave buttons, or more keys than there are. */
export type Fit = { kind: 'fits' } | { kind: 'shift'; octaves: number } | { kind: 'tooWide'; keys: number };

export function fitNotes(r: DeviceRange, lo: number, hi: number): Fit {
  if (lo >= r.lo && hi <= r.hi) return { kind: 'fits' };
  if (hi - lo > r.hi - r.lo) return { kind: 'tooWide', keys: hi - lo + 1 };
  // Shifts of s octaves that work: r.lo + 12s <= lo and hi <= r.hi + 12s. Take the smallest.
  const up = Math.ceil((hi - r.hi) / 12), down = Math.floor((lo - r.lo) / 12);
  if (up > down) return { kind: 'tooWide', keys: hi - lo + 1 };
  const octaves = up > 0 ? up : down < 0 ? down : 0;
  return octaves ? { kind: 'shift', octaves } : { kind: 'fits' };
}

/**
 * What the on-screen keyboard spans: the player's keys and the drills' keys together, starting and ending on
 * a white key, so a wide keyboard is shown whole and a small one still shows every key a drill uses.
 */
export function viewRange(r: DeviceRange, drills: DeviceRange = DRILL_RANGE): DeviceRange {
  let lo = Math.min(r.lo, drills.lo), hi = Math.max(r.hi, drills.hi);
  if (isBlack(lo)) lo--;
  if (isBlack(hi)) hi++;
  return { lo, hi };
}
