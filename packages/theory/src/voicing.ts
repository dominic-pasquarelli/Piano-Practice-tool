import { mod } from './pitch';

export interface Voicing {
  /** Ascending MIDI notes in close position. */
  midis: number[];
  /** Which chord tone is in the bass: 0 = root position. */
  inversion: number;
}

/** Close-position voicing of chord-tone pitch classes with tone `inversion` in the bass, bass at or above `floor`. */
export function closeVoicing(pcs: number[], inversion: number, floor: number): Voicing {
  const order = pcs.map((_, i) => pcs[(i + inversion) % pcs.length]);
  let note = floor + mod(order[0] - floor, 12);
  const midis = [note];
  for (const pc of order.slice(1)) {
    note += mod(pc - note, 12) || 12;
    midis.push(note);
  }
  return { midis, inversion };
}

const centre = (ms: number[]): number => ms.reduce((a, b) => a + b, 0) / ms.length;

/** Every close-position voicing of the chord that fits between `lo` and `hi` (MIDI, inclusive). */
export function voicingsWithin(pcs: number[], lo: number, hi: number): Voicing[] {
  const out: Voicing[] = [];
  for (let inv = 0; inv < pcs.length; inv++) {
    for (let floor = lo; floor <= hi; floor += 12) {
      const v = closeVoicing(pcs, inv, floor);
      if (v.midis[v.midis.length - 1] <= hi) out.push(v);
    }
  }
  return out;
}

/**
 * Choose the inversion and octave that moves least from `near` (the previous voicing),
 * or sits closest to `near` as a single centre pitch for the first chord.
 * With `within`, only voicings inside that range are considered (if any fit).
 */
export function closestVoicing(pcs: number[], near: number[] | number, within?: { lo: number; hi: number }): Voicing {
  const target = typeof near === 'number' ? near : centre(near);
  const fitting = within ? voicingsWithin(pcs, within.lo, within.hi) : [];
  const candidates = fitting.length ? fitting
    : pcs.flatMap((_, inv) => [Math.round(target) - 18, Math.round(target) - 6].map((floor) => closeVoicing(pcs, inv, floor)));
  let best: Voicing | null = null;
  let bestCost = Infinity;
  for (const v of candidates) {
    const cost = Array.isArray(near) && near.length === v.midis.length
      ? v.midis.reduce((a, m, i) => a + Math.abs(m - near[i]), 0)
      : Math.abs(centre(v.midis) - target) + v.inversion * 0.01;
    if (cost < bestCost) { best = v; bestCost = cost; }
  }
  return best!;
}
