import { LETTERS, type Spelled, pcOf } from './pitch';

/** Where each key sits among the groups of two and three black keys, by pitch class. */
const LANDMARKS = [
  'just left of the two black keys',                 // C
  'the lower of the two black keys',                 // C♯ / D♭
  'between the two black keys',                      // D
  'the upper of the two black keys',                 // D♯ / E♭
  'just right of the two black keys',                // E
  'just left of the three black keys',               // F
  'the lowest of the three black keys',              // F♯ / G♭
  'in the first gap of the three black keys',        // G
  'the middle of the three black keys',              // G♯ / A♭
  'in the second gap of the three black keys',       // A
  'the highest of the three black keys',             // A♯ / B♭
  'just right of the three black keys',              // B
];
const WHITE_PC = [0, 2, 4, 5, 7, 9, 11];

/**
 * Where to find a note on the keyboard from the black-key groups, the way teachers describe it:
 * C is "just left of the two black keys". A spelling that lands on a different white key says which:
 * E♯ is "the white key F, just left of the three black keys".
 */
export function keyLandmark(note: Spelled): string {
  const pc = pcOf(note), white = WHITE_PC.indexOf(pc);
  return `${note.accidental !== 0 && white >= 0 ? `the white key ${LETTERS[white]}, ` : ''}${LANDMARKS[pc]}`;
}
