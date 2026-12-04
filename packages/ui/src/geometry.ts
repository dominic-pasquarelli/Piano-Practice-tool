import { isBlackKey } from '@ppt/theory';

export interface KeyRange { lo: number; hi: number }
export const RANGE_49: KeyRange = { lo: 36, hi: 84 };

export interface KeyLayout {
  whites: number[];
  blacks: number[];
  /** Width of one white key in percent of the keyboard. */
  unit: number;
  /** Left edge and width of a key's column in percent; shared by the keyboard and the waterfall. */
  column(midi: number): { left: number; width: number };
}

export function layoutKeys({ lo, hi }: KeyRange): KeyLayout {
  const whites: number[] = [], blacks: number[] = [];
  for (let m = lo; m <= hi; m++) (isBlackKey(m) ? blacks : whites).push(m);
  const unit = 100 / whites.length;
  return {
    whites, blacks, unit,
    column(midi) {
      if (isBlackKey(midi)) return { left: whites.filter((w) => w < midi).length * unit - unit * 0.31, width: unit * 0.62 };
      return { left: whites.indexOf(midi) * unit, width: unit };
    },
  };
}
