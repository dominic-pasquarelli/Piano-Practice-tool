/** Scales for the small charts: a round top for the value axis and the gridlines under it. Pure. */

/** Round tops for an axis, as multiples of a power of ten: close enough together that little of the plot is left empty. */
const NICE = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** The smallest round top (NICE times a power of ten) that is at least `max`. */
export function niceMax(max: number): number {
  if (!(max > 0)) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  for (const m of NICE) if (m * p >= max - 1e-9) return m * p;
  return 10 * p;
}

/** `count` + 1 evenly spaced values from 0 to `top`, both included. */
export const gridValues = (top: number, count = 2): number[] => Array.from({ length: count + 1 }, (_, i) => (top * i) / count);

/** A column's outline: square at the baseline `base`, rounded by up to `r` at its top `y`. */
export function columnPath(x: number, y: number, w: number, base: number, r = 4): string {
  const h = base - y;
  if (h <= 0 || w <= 0) return '';
  const k = Math.min(r, w / 2, h);
  return `M${x},${base}V${y + k}Q${x},${y} ${x + k},${y}H${x + w - k}Q${x + w},${y} ${x + w},${y + k}V${base}Z`;
}

/** A line through the points, broken where a value is missing. */
export function linePath(points: ({ x: number; y: number } | null)[]): string {
  let d = '', open = false;
  for (const p of points) {
    if (!p) { open = false; continue; }
    d += `${open ? 'L' : 'M'}${round(p.x)},${round(p.y)}`;
    open = true;
  }
  return d;
}

const round = (v: number): number => Math.round(v * 10) / 10;
