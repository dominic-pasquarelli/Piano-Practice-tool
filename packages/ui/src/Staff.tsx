import { type ReactElement, memo } from 'react';
import type { ExpectedNote, Step, StepStatus } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';
import { accidentalSign, staffStep } from '@ppt/theory';

export interface StaffProps {
  steps: Step[];
  status: (StepStatus | undefined)[];
  current: number | null;
  /** Text above each step: finger numbers (as printed music does for lines) or the step label (chord symbols). */
  labels: 'fingers' | 'names';
}

const GAP = 10;                       // distance between staff lines
const CLEF = {
  R: { glyph: '\u{1D11E}', bottomStep: 30, dy: 1 },   // treble: bottom line is E4
  L: { glyph: '\u{1D122}', bottomStep: 18, dy: -9 },  // bass: bottom line is G2
} as const;

const HEAD_W = 11;
/**
 * Horizontal offsets for the noteheads of one chord, as engraved: two notes a second apart cannot
 * share a column, so with the stem up the upper one moves right of the stem, with the stem down the
 * lower one moves left. `ps` are staff positions (any order); returns an offset per note.
 */
export function secondOffsets(ps: number[], stemUp: boolean): number[] {
  const order = ps.map((p, i) => ({ p, i })).sort((a, b) => a.p - b.p);
  const out = ps.map(() => 0);
  if (stemUp) {
    for (let k = 1; k < order.length; k++) {
      if (order[k].p - order[k - 1].p === 1 && out[order[k - 1].i] === 0) out[order[k].i] = HEAD_W;
    }
  } else {
    for (let k = order.length - 2; k >= 0; k--) {
      if (order[k + 1].p - order[k].p === 1 && out[order[k + 1].i] === 0) out[order[k].i] = -HEAD_W;
    }
  }
  return out;
}

/** P13: the drill in standard notation, current step highlighted. Right hand on a treble staff, left hand on a bass staff. */
export const Staff = memo(function Staff({ steps, status, current, labels }: StaffProps): ReactElement {
  const hands = (['R', 'L'] as Hand[]).filter((h) => steps.some((s) => s.expect.some((n) => n.hand === h)));
  const x0 = 62, width = Math.max(460, x0 + steps.length * 30 + 10), dx = (width - x0 - 10) / steps.length;
  const bottoms: Partial<Record<Hand, number>> = {};
  hands.forEach((h, i) => { bottoms[h] = 112 + i * 104; });
  const height = 112 + (hands.length - 1) * 104 + 36;
  const out: ReactElement[] = [];

  if (current != null) out.push(<rect key="cur" className="cur" x={x0 + dx * current + 2} y={4} width={dx - 4} height={height - 8} rx={8} />);
  for (const h of hands) {
    const bottom = bottoms[h]!;
    for (let l = 0; l < 5; l++) out.push(<line key={`${h}l${l}`} className="ln" x1={4} x2={width - 4} y1={bottom - l * GAP} y2={bottom - l * GAP} />);
    out.push(<text key={`${h}clef`} className="clef" x={10} y={bottom + CLEF[h].dy}>{CLEF[h].glyph}</text>);
  }
  const top = bottoms[hands[0]]! - 4 * GAP, bot = bottoms[hands[hands.length - 1]]!;
  out.push(<line key="b0" className="ln" x1={4} x2={4} y1={top} y2={bot} />, <line key="b1" className="ln end" x1={width - 4} x2={width - 4} y1={top} y2={bot} />);

  steps.forEach((s, i) => {
    const x = x0 + dx * (i + 0.5);
    const parts: ReactElement[] = [];
    for (const h of hands) {
      const notes = s.expect.filter((n) => n.hand === h);
      if (!notes.length) continue;
      const bottom = bottoms[h]!;
      const pos = (n: ExpectedNote): number => staffStep(n.spelling) - CLEF[h].bottomStep;      // 0 = bottom line
      const y = (p: number): number => bottom - (p * GAP) / 2;
      const ps = notes.map(pos), lo = Math.min(...ps), hi = Math.max(...ps);
      const up = (lo + hi) / 2 < 4;
      const shift = secondOffsets(ps, up);
      const anyLeft = shift.some((d) => d < 0);
      for (let q = -2; q >= lo; q -= 2) parts.push(<line key={`${h}a${q}`} className="ledger" x1={x - (anyLeft ? 21 : 10)} x2={x + 10 + Math.max(0, ...shift)} y1={y(q)} y2={y(q)} />);
      for (let q = 10; q <= hi; q += 2) parts.push(<line key={`${h}b${q}`} className="ledger" x1={x - (anyLeft ? 21 : 10)} x2={x + 10 + Math.max(0, ...shift)} y1={y(q)} y2={y(q)} />);
      notes.forEach((n, k) => {
        const yy = y(ps[k]), cx = x + shift[k];
        parts.push(<ellipse key={`${h}h${k}`} className={`head${s.dur >= 2 ? ' open' : ''}`} cx={cx} cy={yy} rx={5.6} ry={4.1} transform={`rotate(-20 ${cx} ${yy})`} />);
        if (n.spelling.accidental) parts.push(<text key={`${h}x${k}`} className="acc" x={x - (anyLeft ? 20 : 9)} y={yy + 4.5}>{accidentalSign(n.spelling.accidental)}</text>);
      });
      parts.push(up
        ? <line key={`${h}s`} className="stem" x1={x + 5.4} x2={x + 5.4} y1={y(lo) - 1} y2={y(hi) - 29} />
        : <line key={`${h}s`} className="stem" x1={x - 5.4} x2={x - 5.4} y1={y(hi) + 1} y2={y(lo) + 29} />);
    }
    const label = labels === 'names' ? s.label : (s.expect.find((n) => n.hand === 'R') ?? s.expect[0]).finger;
    parts.push(<text key="lab" className={`lab${labels === 'names' && dx < 60 ? ' sm' : ''}`} x={x} y={20}>{label}</text>);
    out.push(<g key={i} className={`n ${status[i] ?? (i === current ? 'now' : '')}`}>{parts}</g>);
  });

  return <svg className="staff" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Staff notation for this drill">{out}</svg>;
});
