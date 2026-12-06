/**
 * Sight-reading: a new short tune every time, read from the staff and played once. Modelled on the exam boards'
 * unseen tests at the first grades: a few bars in a five-finger position, one hand at a time, with simple
 * rhythms (see docs/07-gates.md). This file is content only: the tune's rhythm and its notes as scale degrees
 * of the five-finger position. `expand` turns them into steps in a key for a hand.
 */
import { pick } from './random';

export interface SightLevel {
  /** Beats in a bar: one is chosen for each tune. */
  meters: number[];
  bars: number;
  /** Rhythms a bar may have, by meter: lengths in beats that add up to the bar. */
  rhythms: Record<number, number[][]>;
  /** Rhythms the last bar may have: each ends on a long note. */
  endings: Record<number, number[][]>;
  /** Largest move from one note to the next, in scale steps (1 = a step, 2 = a third, 4 = a fifth). */
  leap: number;
  /** Degrees a tune may start on (0 = the key note, 4 = the fifth). */
  starts: number[];
  /** Whether a note may be played twice in a row. */
  repeats: boolean;
}

export type SightLevelId = 1 | 2;

/**
 * Level 1 (stage 1): four bars of 4/4 in quarter and half notes, by steps and thirds, from the key note back to it.
 * Level 2 (stage 2): 4/4 or 3/4, adding pairs of eighth notes and dotted half notes, moves up to a fifth, repeated
 * notes, and starting on any note of the key chord.
 */
export const SIGHT_LEVELS: Record<SightLevelId, SightLevel> = {
  1: {
    meters: [4], bars: 4,
    rhythms: { 4: [[1, 1, 1, 1], [1, 1, 2], [2, 1, 1], [2, 2]] },
    endings: { 4: [[1, 1, 2], [2, 2], [4]] },
    leap: 2, starts: [0], repeats: false,
  },
  2: {
    meters: [4, 3], bars: 4,
    rhythms: {
      4: [[1, 1, 1, 1], [1, 1, 2], [2, 1, 1], [2, 2], [3, 1], [0.5, 0.5, 1, 1, 1], [1, 0.5, 0.5, 1, 1], [1, 1, 0.5, 0.5, 1]],
      3: [[1, 1, 1], [2, 1], [1, 2], [0.5, 0.5, 1, 1], [1, 0.5, 0.5, 1]],
    },
    endings: { 4: [[1, 1, 2], [2, 2], [4]], 3: [[3], [1, 2]] },
    leap: 4, starts: [0, 2, 4], repeats: true,
  },
};

/** Most notes in a tune: one page of the staff. */
export const SIGHT_MAX_NOTES = 16;

/**
 * A rhythm at a level: the meter and each note's length in beats, bar after bar, the last bar ending on a long
 * note. Also used for clapping back, with fewer bars. `varied` asks for notes of more than one length.
 */
export function sightRhythm(level: SightLevel, rand: () => number, bars = level.bars, varied = false): { meter: number; durs: number[] } {
  const meter = pick(level.meters, rand);
  let durs: number[] = [];
  for (let tries = 0; tries < 30; tries++) {
    const body = Array.from({ length: bars - 1 }, () => pick(level.rhythms[meter], rand));
    durs = [...body, pick(level.endings[meter], rand)].flat();
    if (durs.length <= SIGHT_MAX_NOTES && (!varied || new Set(durs.slice(0, -1)).size > 1)) break;
  }
  return { meter, durs };
}

/** How likely each move is: steps most, then thirds, then wider moves and repeats. */
const moveWeight = (m: number): number => (m === 0 ? 1 : Math.abs(m) === 1 ? 4 : Math.abs(m) === 2 ? 2 : 1);

/**
 * Degrees (0 to 4) of a tune of `n` notes in the five-finger position: it starts on one of the level's starting
 * notes, moves no further than the level allows, and ends on the key note, reached by a step or a third.
 */
export function sightDegrees(n: number, level: SightLevel, rand: () => number): number[] {
  let d: number[] = [];
  for (let tries = 0; tries < 60; tries++) {
    d = [pick(level.starts, rand)];
    while (d.length < n - 1) {
      const prev = d[d.length - 1];
      const moves: number[] = [];
      for (let m = -level.leap; m <= level.leap; m++) {
        const to = prev + m;
        if ((m === 0 && !level.repeats) || to < 0 || to > 4) continue;
        for (let w = 0; w < moveWeight(m); w++) moves.push(to);
      }
      d.push(pick(moves, rand));
    }
    const before = d[d.length - 1];
    if (n < 2 || (before >= 1 && before <= 2)) break;
  }
  if (n > 1) d.push(0);
  return d;
}

export interface SightTune {
  meter: number;
  durs: number[];
  degrees: number[];
}

/** A whole tune: a rhythm, then a note for each beat of it. */
export function sightTune(level: SightLevel, rand: () => number): SightTune {
  const { meter, durs } = sightRhythm(level, rand);
  return { meter, durs, degrees: sightDegrees(durs.length, level, rand) };
}
