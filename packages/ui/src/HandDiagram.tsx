import { type ReactElement, memo } from 'react';
import type { Finger, Hand, HandMotion } from '@ppt/fingering';

export interface HandDiagramProps {
  hand: Hand;
  /** Fingers pressing keys in the current step. */
  used: Finger[];
  /** How to get here from the previous step. */
  motion?: HandMotion;
  /** Dim the hand when it has nothing to do. */
  idle?: boolean;
}

/** Right hand seen from above: [baseX, baseY, length, width, angle]. The left hand is mirrored. */
const FINGERS = [[46, 116, 44, 22, -55], [60, 90, 60, 19, -9], [82, 86, 68, 19, -2], [103, 88, 62, 18, 6], [122, 96, 46, 16, 16]];
const PALM = [[50, 100], [50, 90, 56, 86, 64, 86], [118, 90], [130, 92, 134, 100, 132, 112], [126, 150], [125, 158, 118, 162, 110, 162], [74, 162], [66, 162, 60, 158, 57, 150]];
const arrow = (x: number, y: number, k: number): string => `M${x - 8 * k} ${y - 2}h${8 * k}v-5l${9 * k} 7l${-9 * k} 7v-5h${-8 * k}z`;

/** P2: a hand with numbered fingers and movement cues (ring = hold, arrow = move, dashed = lift, curve = thumb under / cross over). */
export const HandDiagram = memo(function HandDiagram({ hand, used, motion, idle }: HandDiagramProps): ReactElement {
  const sg = hand === 'R' ? 1 : -1;
  const mx = (x: number): number => (hand === 'R' ? x : 160 - x);
  const at = (f: number, r: number): [number, number] => {
    const [bx, by, , , a] = FINGERS[f - 1], rad = (a * Math.PI) / 180;
    return [mx(bx + Math.sin(rad) * r), by - Math.cos(rad) * r];
  };
  const moves = motion?.fingers ?? {};
  const els: ReactElement[] = [];

  FINGERS.forEach(([bx, by, len, w, a], i) => {
    const f = (i + 1) as Finger;
    const cls = used.includes(f) ? ' use' : moves[f] === 'lift' ? ' lift' : '';
    els.push(<rect key={`f${f}`} className={`f${cls}`} x={mx(bx) - w / 2} y={by - len} width={w} height={len + 12} rx={w / 2} transform={`rotate(${a * sg} ${mx(bx)} ${by})`} />);
  });
  els.push(<path key="palm" className="palm" d={PALM.map((p, i) => (i === 0 ? 'M' : p.length > 2 ? 'C' : 'L') + p.map((v, k) => (k % 2 === 0 ? mx(v) : v)).join(' ')).join(' ') + ' Z'} />);
  FINGERS.forEach(([, , len, w], i) => {
    const f = (i + 1) as Finger, [tx, ty] = at(f, len - w / 2 - 1), [qx, qy] = at(f, len + 10), m = moves[f];
    els.push(<text key={`t${f}`} className={used.includes(f) ? 'use' : ''} x={tx} y={ty}>{f}</text>);
    if (m === 'hold') els.push(<circle key={`m${f}`} className="mk-ring" cx={qx} cy={qy} r={5} />);
    if ((m === 'left' || m === 'right') && !motion?.gesture) els.push(<path key={`m${f}`} className="mk" d={arrow(qx, qy, m === 'left' ? -1 : 1)} />);
  });

  if (motion?.gesture === 'thumb-under') {
    const [tx, ty] = at(1, 30);
    els.push(
      <path key="g1" className="path" d={`M${tx} ${ty + 6} C${mx(34)} 150 ${mx(84)} 150 ${mx(100)} 118`} />,
      <path key="g2" className="mk" d={`M${mx(100)} 106l${8 * sg} 13l${-15 * sg} 1z`} />,
    );
  }
  if (motion?.gesture === 'cross-over') {
    const [fx, fy] = at(3, 70);
    els.push(
      <path key="g1" className="path" d={`M${fx} ${fy + 2} C${mx(60)} -6 ${mx(22)} 20 ${mx(12)} 70`} />,
      <path key="g2" className="mk" d={`M${mx(12)} 82l${-8 * sg} -13l${15 * sg} -1z`} />,
    );
  }
  if (motion?.gesture && motion.direction) els.push(<path key="shift" className="mk" d={arrow(80, 174, motion.direction === 'left' ? -1.6 : 1.6)} />);

  return (
    <div className={`hand ${hand}${idle ? ' idle' : ''}`}>
      <svg viewBox="-8 -8 176 196" aria-hidden="true">{els}</svg>
      <div className="cap">{hand === 'R' ? 'Right hand' : 'Left hand'}{idle ? ' · resting' : ''}</div>
    </div>
  );
});
