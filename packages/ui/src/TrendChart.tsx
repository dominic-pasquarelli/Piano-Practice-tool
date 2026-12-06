import { type ReactElement, type RefObject, memo, useEffect, useRef, useState } from 'react';
import { columnPath, linePath } from './chartScale';

/** One step along the time axis. */
export interface TrendPoint {
  /** Null where there is nothing to show (the line breaks there). */
  value: number | null;
  /** Under the axis; '' for none. Keep them sparse: one per month suits weekly points. */
  label: string;
  /** The step in words, shown under the chart while it is pointed at, e.g. "Week of 4 Jan: 1 h 5 min". */
  readout: string;
}

export interface TrendChartProps {
  /** Columns for amounts that add up (time per week); a line for a level (accuracy, a running count). */
  kind: 'columns' | 'line';
  points: TrendPoint[];
  /** Gridlines, lowest first, each with its label. The last one is the top of the axis. */
  ticks: { value: number; label: string }[];
  /** The whole chart in words, for screen readers. Pair the chart with a table of the same numbers. */
  summary: string;
  /** Shown under the chart while nothing is pointed at. */
  hint: string;
  /** Drawing height in px. */
  height?: number;
}

const PAD = { left: 36, right: 8, top: 8, bottom: 20 };
const MAX_COLUMN = 24, GAP = 2, MARKER = 4;

/** Width of an element in px, kept up to date, so the drawing uses real pixels and its text stays one size. */
function useWidth(fallback: number): [RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(120, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

/**
 * A small chart of one measure over time: columns or a line, one colour, recessive gridlines, and a readout
 * under it for the step being pointed at. Driven by props only; one series, so it has no legend.
 */
export const TrendChart = memo(function TrendChart(props: TrendChartProps): ReactElement {
  const { kind, points, ticks, summary, hint, height = 150 } = props;
  const [box, width] = useWidth(320);
  const [pointed, setPointed] = useState<number | null>(null);
  const n = Math.max(1, points.length);
  const plotW = width - PAD.left - PAD.right, base = height - PAD.bottom;
  const lo = ticks[0]?.value ?? 0, hi = ticks[ticks.length - 1]?.value ?? 1;
  const yOf = (v: number): number => base - ((Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo || 1)) * (base - PAD.top);
  const band = plotW / n, xOf = (i: number): number => PAD.left + band * (i + 0.5);
  const colW = Math.max(1, Math.min(MAX_COLUMN, band - GAP));
  const at = points.map((p, i) => (p.value == null ? null : { x: xOf(i), y: yOf(p.value) }));
  const isolated = (i: number): boolean => !!at[i] && !at[i - 1] && !at[i + 1];
  const markers = n <= 16;

  return (
    <figure className="trend">
      <div ref={box} className="trend-box" onPointerLeave={() => setPointed(null)}>
        <svg role="img" aria-label={summary} width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          {ticks.map((t) => (
            <g key={t.value} className="trend-grid">
              <line x1={PAD.left} x2={width - PAD.right} y1={yOf(t.value)} y2={yOf(t.value)} />
              <text x={PAD.left - 6} y={yOf(t.value)} dy="0.32em" textAnchor="end">{t.label}</text>
            </g>
          ))}
          {pointed != null ? <rect className="trend-band" x={PAD.left + band * pointed} y={PAD.top} width={band} height={base - PAD.top} /> : null}
          {kind === 'columns'
            ? points.map((p, i) => (p.value ? <path key={i} className="trend-mark" d={columnPath(xOf(i) - colW / 2, yOf(p.value), colW, base)} /> : null))
            : <path className="trend-line" d={linePath(at)} />}
          {kind === 'line' ? at.map((p, i) => (p && (markers || isolated(i) || i === pointed)
            ? <circle key={i} className="trend-dot" cx={p.x} cy={p.y} r={MARKER} /> : null)) : null}
          <line className="trend-axis" x1={PAD.left} x2={width - PAD.right} y1={base} y2={base} />
          {points.map((p, i) => (p.label ? <text key={i} className="trend-label" x={xOf(i)} y={height - 5} textAnchor="middle">{p.label}</text> : null))}
          {points.map((_, i) => (
            <rect key={i} className="trend-hit" x={PAD.left + band * i} y={0} width={band} height={height} onPointerEnter={() => setPointed(i)} />
          ))}
        </svg>
      </div>
      <figcaption className="trend-readout" aria-hidden="true">{pointed != null ? points[pointed].readout : hint}</figcaption>
    </figure>
  );
});
