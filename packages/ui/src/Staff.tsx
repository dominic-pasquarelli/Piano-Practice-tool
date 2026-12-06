import { type ReactElement, memo } from 'react';
import type { ExpectedNote, Step, StepStatus } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';
import { type KeySignature, accidentalSign, signatureLetters, staffStep, writtenAccidental } from '@ppt/theory';
import { describeStaff } from './staffText';

export interface StaffProps {
  steps: Step[];
  status: (StepStatus | undefined)[];
  current: number | null;
  /** Text above each step: finger numbers (as printed music does for lines), the step label (chord symbols), or none (reading practice). */
  labels: 'fingers' | 'names' | 'none';
  /** Key signature after the clef. Without one, every accidental is written on its note. */
  signature?: KeySignature;
  /** Most steps on one line. Longer drills are shown a page at a time, turning as the current step moves on. */
  pageSize?: number;
}

/** First step shown and how many pages there are, for a drill of `n` steps with the current step at `current`. */
export function staffPage(n: number, current: number | null, pageSize: number): { first: number; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(n / pageSize));
  const page = Math.min(pages - 1, Math.floor(Math.max(0, current ?? 0) / pageSize));
  return { first: page * pageSize, page, pages };
}

const GAP = 10;                       // distance between staff lines
const CLEF = {
  R: { glyph: '\u{1D11E}', bottomStep: 30, dy: 1 },   // treble: bottom line is E4
  L: { glyph: '\u{1D122}', bottomStep: 18, dy: -9 },  // bass: bottom line is G2
} as const;

/** Staff positions (0 = bottom line, 1 = first space) of the signature's sharps or flats on the treble staff; bass is two lower. */
const SIG_POS = { sharp: [8, 5, 9, 6, 3, 7, 4], flat: [4, 7, 3, 6, 2, 5, 1] } as const;
const NO_SIGNATURE: KeySignature = { accidental: 0, count: 0 };

/** Where the key signature starts (clear of the treble clef's bulge, which the first flat, B♭, would touch) and its spacing. */
const SIG_X = 56, SIG_DX = 8;

/** Where each sharp or flat of a key signature sits on a staff, in writing order. */
export function signaturePositions(sig: KeySignature, hand: Hand): number[] {
  const n = signatureLetters(sig).length;
  return (sig.accidental > 0 ? SIG_POS.sharp : SIG_POS.flat).slice(0, n).map((p) => (hand === 'L' ? p - 2 : p));
}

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
export const Staff = memo(function Staff({ steps: all, status: allStatus, current: allCurrent, labels, signature = NO_SIGNATURE, pageSize = 16 }: StaffProps): ReactElement {
  const hands = (['R', 'L'] as Hand[]).filter((h) => all.some((s) => s.expect.some((n) => n.hand === h)));
  const { first, page, pages } = staffPage(all.length, allCurrent, pageSize);
  const steps = all.slice(first, first + pageSize), slots = Math.min(all.length, pageSize);
  const status = allStatus.slice(first, first + pageSize), current = allCurrent == null ? null : allCurrent - first;
  const sigCount = signatureLetters(signature).length;
  const x0 = sigCount ? SIG_X + sigCount * SIG_DX + 6 : 62, width = Math.max(460, x0 + slots * 30 + 10), dx = (width - x0 - 10) / slots;
  const bottoms: Partial<Record<Hand, number>> = {};
  hands.forEach((h, i) => { bottoms[h] = 112 + i * 104; });
  // With both hands on a line, the left hand's fingers go under the bass staff, as printed music does.
  const lhBelow = labels === 'fingers' && hands.length === 2;
  const height = 112 + (hands.length - 1) * 104 + 36 + (lhBelow ? 14 : 0);
  const out: ReactElement[] = [];

  if (current != null) out.push(<rect key="cur" className="cur" x={x0 + dx * current + 2} y={4} width={dx - 4} height={height - 8} rx={8} />);
  for (const h of hands) {
    const bottom = bottoms[h]!;
    for (let l = 0; l < 5; l++) out.push(<line key={`${h}l${l}`} className="ln" x1={4} x2={width - 4} y1={bottom - l * GAP} y2={bottom - l * GAP} />);
    out.push(<text key={`${h}clef`} className="clef" x={10} y={bottom + CLEF[h].dy}>{CLEF[h].glyph}</text>);
    signaturePositions(signature, h).forEach((p, k) => out.push(
      <text key={`${h}sig${k}`} className="sig" x={SIG_X + k * SIG_DX} y={bottom - (p * GAP) / 2 + 4.5}>{accidentalSign(signature.accidental)}</text>,
    ));
  }
  if (pages > 1) out.push(<text key="page" className="page" x={8} y={20}>{`${page + 1} / ${pages}`}</text>);
  const top = bottoms[hands[0]]! - 4 * GAP, bot = bottoms[hands[hands.length - 1]]!;
  out.push(<line key="b0" className="ln" x1={4} x2={4} y1={top} y2={bot} />, <line key="b1" className="ln end" x1={width - 4} x2={width - 4} y1={top} y2={bot} />);

  steps.forEach((s, i) => {
    const x = x0 + dx * (i + 0.5);
    const parts: ReactElement[] = [];
    for (const h of hands) {
      const notes = s.expect.filter((n) => n.hand === h);
      if (!notes.length) continue;
      const hp: ReactElement[] = [];
      const bottom = bottoms[h]!;
      const pos = (n: ExpectedNote): number => staffStep(n.spelling) - CLEF[h].bottomStep;      // 0 = bottom line
      const y = (p: number): number => bottom - (p * GAP) / 2;
      const ps = notes.map(pos), lo = Math.min(...ps), hi = Math.max(...ps);
      const up = (lo + hi) / 2 < 4;
      const shift = secondOffsets(ps, up);
      const anyLeft = shift.some((d) => d < 0);
      for (let q = -2; q >= lo; q -= 2) hp.push(<line key={`${h}a${q}`} className="ledger" x1={x - (anyLeft ? 21 : 10)} x2={x + 10 + Math.max(0, ...shift)} y1={y(q)} y2={y(q)} />);
      for (let q = 10; q <= hi; q += 2) hp.push(<line key={`${h}b${q}`} className="ledger" x1={x - (anyLeft ? 21 : 10)} x2={x + 10 + Math.max(0, ...shift)} y1={y(q)} y2={y(q)} />);
      notes.forEach((n, k) => {
        const yy = y(ps[k]), cx = x + shift[k];
        hp.push(<ellipse key={`${h}h${k}`} className={`head${s.dur >= 2 ? ' open' : ''}`} cx={cx} cy={yy} rx={5.6} ry={4.1} transform={`rotate(-20 ${cx} ${yy})`} />);
        const acc = writtenAccidental(n.spelling, signature);
        if (acc !== null) hp.push(<text key={`${h}x${k}`} className="acc" x={x - (anyLeft ? 20 : 9)} y={yy + 4.5}>{acc === 0 ? '\u266E' : accidentalSign(acc)}</text>);
      });
      hp.push(up
        ? <line key={`${h}s`} className="stem" x1={x + 5.4} x2={x + 5.4} y1={y(lo) - 1} y2={y(hi) - 29} />
        : <line key={`${h}s`} className="stem" x1={x - 5.4} x2={x - 5.4} y1={y(hi) + 1} y2={y(lo) + 29} />);
      if (labels === 'fingers' && (h === 'R' || lhBelow || hands.length === 1)) {
        const f = notes.map((n) => n.finger).join(' ');
        hp.push(<text key={`${h}lab`} className="lab" x={x} y={h === 'L' && lhBelow ? height - 8 : 20}>{f}</text>);
      }
      parts.push(<g key={h} className={`hp h-${h}`}>{hp}</g>);
    }
    if (labels === 'names') parts.push(<text key="lab" className={`lab${dx < 60 ? ' sm' : ''}`} x={x} y={20}>{s.label}</text>);
    out.push(<g key={i} className={`n ${status[i] ?? (i === current ? 'now' : '')}`}>{parts}</g>);
  });

  return <svg className={`staff h-${hands.length === 1 ? hands[0] : 'R'}`} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={describeStaff({ steps: all, status: allStatus, current: allCurrent, signature, first, count: slots })}>{out}</svg>;
});
