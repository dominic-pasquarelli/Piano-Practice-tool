import { type Spelled, transpose } from './pitch';

/** A simple interval, up to an octave: its size in semitones, its name, and how many letters it spans. */
export interface IntervalType {
  semitones: number;
  /** As the exam boards name it: "minor 3rd", "perfect 5th", "octave". */
  name: string;
  /** Its number alone, for grouping: "3rd", "octave". */
  number: string;
  /** Letter steps from the lower note to the upper: 2 for any 3rd. */
  steps: number;
}

/** Simple intervals by size. The tritone is spelled as an augmented 4th. */
export const INTERVALS: IntervalType[] = [
  { semitones: 1, name: 'minor 2nd', number: '2nd', steps: 1 },
  { semitones: 2, name: 'major 2nd', number: '2nd', steps: 1 },
  { semitones: 3, name: 'minor 3rd', number: '3rd', steps: 2 },
  { semitones: 4, name: 'major 3rd', number: '3rd', steps: 2 },
  { semitones: 5, name: 'perfect 4th', number: '4th', steps: 3 },
  { semitones: 6, name: 'tritone', number: 'tritone', steps: 3 },
  { semitones: 7, name: 'perfect 5th', number: '5th', steps: 4 },
  { semitones: 8, name: 'minor 6th', number: '6th', steps: 5 },
  { semitones: 9, name: 'major 6th', number: '6th', steps: 5 },
  { semitones: 10, name: 'minor 7th', number: '7th', steps: 6 },
  { semitones: 11, name: 'major 7th', number: '7th', steps: 6 },
  { semitones: 12, name: 'octave', number: 'octave', steps: 7 },
];

/** The interval of a size from 1 to 12 semitones. */
export function intervalOf(semitones: number): IntervalType {
  const found = INTERVALS.find((i) => i.semitones === semitones);
  if (!found) throw new Error(`No simple interval of ${semitones} semitones`);
  return found;
}

/** The note an interval above `note`, spelled as that interval: a major 3rd above E♭ is G, a minor 3rd above it G♭. */
export const intervalAbove = (note: Spelled, semitones: number): Spelled => transpose(note, intervalOf(semitones).steps, semitones);

/**
 * A set of intervals in words, grouped by number, smallest first: "3rds and 5th", "2nds, 3rds, 4th, 5th, 6ths and
 * octave". A number is plural when both its minor and major are in the set.
 */
export function intervalsText(semitones: number[]): string {
  const groups: { number: string; count: number }[] = [];
  for (const i of [...semitones].sort((a, b) => a - b).map(intervalOf)) {
    const last = groups[groups.length - 1];
    if (last && last.number === i.number) last.count++;
    else groups.push({ number: i.number, count: 1 });
  }
  const words = groups.map((g) => (g.count > 1 ? `${g.number}s` : g.number));
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words.join('');
}
