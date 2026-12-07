import { type ReactElement, type Ref, memo, useImperativeHandle, useMemo, useRef } from 'react';
import type { Step, StepStatus } from '@ppt/exercise-engine';
import { type KeyRange, RANGE_49, layoutKeys } from './geometry';

export interface WaterfallHandle {
  /** Move the lane so that `beats` sits on the play line. Call from the app's animation frame. */
  setPlayhead(beats: number): void;
}

export interface WaterfallProps {
  ref?: Ref<WaterfallHandle>;
  range?: KeyRange;
  steps: Step[];
  /** Start beat of each step within the exercise. */
  starts: number[];
  /** Beats in one pass (the whole exercise or the looped range). */
  total: number;
  /** First and last step of a pass; default the whole exercise. */
  first?: number;
  last?: number;
  /** Beat at which the current pass starts. */
  base: number;
  /** Also draw the next pass so the loop point is visible. */
  loop: boolean;
  countIn: number;
  /** Beats in a bar, for the stronger line at each bar (default 4), and where the first bar line falls (an upbeat's length). */
  meter?: number;
  pickup?: number;
  status: (StepStatus | undefined)[];
  /** Index of the step to play now, or null when finished. */
  current: number | null;
  /** Large text over the lane (count-in numbers, "Press Start"). */
  overlay?: string;
  pixelsPerBeat?: number;
}

/** P12: falling-note lane. A pure function of its props plus the playhead; it has no clock of its own. Each block is as long as its note is written (`beats`), which can be shorter or longer than its step. */
export const Waterfall = memo(function Waterfall(props: WaterfallProps): ReactElement {
  const { range = RANGE_49, steps, starts, total, base, loop, countIn, meter = 4, pickup = 0, status, current, overlay, pixelsPerBeat: ppb = 46, ref } = props;
  const first = props.first ?? 0, last = props.last ?? steps.length - 1;
  const layout = useMemo(() => layoutKeys(range), [range]);
  const fall = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({
    setPlayhead(beats) { if (fall.current) fall.current.style.transform = `translateY(${beats * ppb}px)`; },
  }), [ppb]);

  const copies = loop ? 2 : 1;
  const beats: ReactElement[] = [];
  const from = base + starts[first];
  for (let b = from - countIn; b <= from + total * copies + 4; b++) {
    beats.push(<div key={b} className={`beat${(((b - pickup) % meter) + meter) % meter === 0 ? ' bar' : ''}`} style={{ bottom: b * ppb }} />);
  }
  const blocks: ReactElement[] = [];
  for (let k = 0; k < copies; k++) {
    steps.forEach((s, i) => s.expect.forEach((n) => {
      if (i < first || i > last || n.midi < range.lo || n.midi > range.hi) return;
      const col = layout.column(n.midi);
      const state = k > 0 ? '' : status[i] ?? (i === current ? 'now' : '');
      blocks.push(
        <div
          key={`${k}-${i}-${n.midi}`}
          className={`blk h-${n.hand} ${state}`}
          style={{ left: `${col.left}%`, width: `calc(${col.width}% - 2px)`, bottom: (base + k * total + starts[i]) * ppb, height: (n.beats ?? s.dur) * ppb - 4 }}
        >
          {n.finger}
        </div>,
      );
    }));
  }
  const octaves: ReactElement[] = [];
  for (let m = range.lo; m <= range.hi; m += 12) octaves.push(<div key={m} className="oct" style={{ left: `${layout.column(m).left}%` }} />);

  return (
    <div className="lane" aria-hidden="true">
      {octaves}
      <div className="fall" ref={fall}>{beats}{blocks}</div>
      {overlay ? <div className={`lane-overlay${overlay.length > 2 ? ' small' : ''}`}>{overlay}</div> : null}
    </div>
  );
});
