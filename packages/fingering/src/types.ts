export type Hand = 'L' | 'R';
/** 1 = thumb on both hands. */
export type Finger = 1 | 2 | 3 | 4 | 5;

export interface FingeredNote {
  midi: number;
  hand: Hand;
  finger: Finger;
}
