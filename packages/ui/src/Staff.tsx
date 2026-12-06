import { type ReactElement, memo } from 'react';
import type { ExpectedNote, Step, StepStatus } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';
import { type KeySignature, accidentalSign, signatureLetters, staffStep, writtenAccidental } from '@ppt/theory';
import { barStarts, beamPairs, noteValue, restValue, silentBars, staffColumns, staffRests } from './rhythm';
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
  /**
   * Beats in a bar (quarter-note beats): draws the time signature, bar lines and note values (whole, dotted,
   * eighth notes, beamed in pairs). Without it every note is drawn with a stem, open from two beats.
   */
  meter?: number;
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
/** Room for the time signature, after the key signature. */
const TIME_W = 22;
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

/**
 * A rest centred at `x` on a staff whose bottom line is at `bottom`: a half rest sits on the middle line, a whole rest
 * hangs from the fourth. Quarter and eighth rests are drawn as paths, not font glyphs, which not every system has.
 */
function restMark(beats: number, x: number, bottom: number): ReactElement[] {
  const { kind, dotted } = restValue(beats);
  const out: ReactElement[] = [];
  const t = bottom - 3.5 * GAP;
  if (kind === 'whole' || kind === 'half') {
    out.push(<rect key="r" className="rest" x={x - 6} y={kind === 'half' ? bottom - 2.5 * GAP : bottom - 3 * GAP} width={12} height={GAP / 2} />);
  } else if (kind === 'quarter') {
    // A zigzag with its middle stroke thick, and a hook at the foot.
    out.push(<path key="r" className="restp" d={`M${x - 2},${t} L${x + 4},${t + 8} L${x - 2},${t + 15} L${x + 4},${t + 22} C${x - 3},${t + 19} ${x - 4},${t + 26} ${x + 1},${t + 30}`} />,
      <line key="m" className="restp thick" x1={x + 3} y1={t + 9} x2={x - 1} y2={t + 14} />);
  } else {
    out.push(<circle key="r" className="dot" cx={x - 2} cy={t + 11} r={2.6} />,
      <path key="h" className="restp thin" d={`M${x - 3},${t + 12} Q${x + 1},${t + 15} ${x + 4},${t + 9} L${x - 1},${t + 25}`} />);
  }
  if (dotted) out.push(<circle key="d" className="dot" cx={x + 9} cy={bottom - 2.5 * GAP} r={1.8} />);
  return out;
}

/** P13: the drill in standard notation, current step highlighted. Right hand on a treble staff, left hand on a bass staff. */
export const Staff = memo(function Staff({ steps: all, status: allStatus, current: allCurrent, labels, signature = NO_SIGNATURE, pageSize = 16, meter }: StaffProps): ReactElement {
  const hands = (['R', 'L'] as Hand[]).filter((h) => all.some((s) => s.expect.some((n) => n.hand === h)));
  const { first, page, pages } = staffPage(all.length, allCurrent, pageSize);
  const steps = all.slice(first, first + pageSize), count = Math.min(all.length, pageSize);
  const status = allStatus.slice(first, first + pageSize), current = allCurrent == null ? null : allCurrent - first;
  const hasNotes = (s: Step, h: Hand): boolean => s.expect.some((n) => n.hand === h);
  /** How long a hand's notes in a step are written: their own length if held past or cut short of the step, else the step's. */
  const lengthOf = (s: Step, h: Hand): number => s.expect.find((n) => n.hand === h)?.beats ?? s.dur;
  // With a meter, rests within bars, hand by hand. One after a note cut short of its step takes a column of its own.
  const rests = meter ? staffRests(all, meter).filter((r) => r.step >= first && r.step < first + steps.length) : [];
  const { cols, total } = staffColumns(steps.map((_, i) => rests.some((r) => r.step === first + i && r.after)));
  const slots = Math.max(count, total);
  /** Column of the k-th step on the page (k may be one past the last, for a right edge). */
  const colOf = (k: number): number => (k < steps.length ? cols[k] : total);
  const sigCount = signatureLetters(signature).length;
  const timeX = sigCount ? SIG_X + sigCount * SIG_DX + 8 : 62;
  const x0 = timeX + (meter ? TIME_W : 0) - (sigCount ? 2 : 0), width = Math.max(460, x0 + slots * 30 + 10), dx = (width - x0 - 10) / slots;
  const bottoms: Partial<Record<Hand, number>> = {};
  hands.forEach((h, i) => { bottoms[h] = 112 + i * 104; });
  // With both hands on a line, the left hand's fingers go under the bass staff, as printed music does.
  const lhBelow = labels === 'fingers' && hands.length === 2;
  const height = 112 + (hands.length - 1) * 104 + 36 + (lhBelow ? 14 : 0);
  const out: ReactElement[] = [];

  if (current != null && current < steps.length) {
    out.push(<rect key="cur" className="cur" x={x0 + dx * cols[current] + 2} y={4} width={dx * (colOf(current + 1) - cols[current]) - 4} height={height - 8} rx={8} />);
  }
  for (const h of hands) {
    const bottom = bottoms[h]!;
    for (let l = 0; l < 5; l++) out.push(<line key={`${h}l${l}`} className="ln" x1={4} x2={width - 4} y1={bottom - l * GAP} y2={bottom - l * GAP} />);
    out.push(<text key={`${h}clef`} className="clef" x={10} y={bottom + CLEF[h].dy}>{CLEF[h].glyph}</text>);
    signaturePositions(signature, h).forEach((p, k) => out.push(
      <text key={`${h}sig${k}`} className="sig" x={SIG_X + k * SIG_DX} y={bottom - (p * GAP) / 2 + 4.5}>{accidentalSign(signature.accidental)}</text>,
    ));
    if (meter) {
      out.push(<text key={`${h}t1`} className="time" x={timeX + TIME_W / 2 - 4} y={bottom - 2 * GAP - 2}>{meter}</text>,
        <text key={`${h}t2`} className="time" x={timeX + TIME_W / 2 - 4} y={bottom - 2}>4</text>);
    }
  }
  if (pages > 1) out.push(<text key="page" className="page" x={8} y={20}>{`${page + 1} / ${pages}`}</text>);
  const top = bottoms[hands[0]]! - 4 * GAP, bot = bottoms[hands[hands.length - 1]]!;
  out.push(<line key="b0" className="ln" x1={4} x2={4} y1={top} y2={bot} />, <line key="b1" className="ln end" x1={width - 4} x2={width - 4} y1={top} y2={bot} />);

  // With a meter: bar lines; in each hand, pairs of eighth notes beamed, sharing a stem direction and end; and a
  // whole-bar rest where a hand has nothing to play (a tune passed between the hands).
  const durs = all.map((s) => s.dur);
  const bars = meter ? barStarts(durs, meter) : new Set<number>();
  const inHand = (s: Step, h: Hand): ExpectedNote[] => s.expect.filter((n) => n.hand === h);
  const beams = new Map<string, { up: boolean; end: number; with: number }>();
  if (meter) {
    for (const h of hands) {
      const bottom = bottoms[h]!;
      const posOf = (s: Step): number[] => inHand(s, h).map((n) => staffStep(n.spelling) - CLEF[h].bottomStep);
      const y = (p: number): number => bottom - (p * GAP) / 2;
      for (const a of beamPairs(durs)) {
        const j = a - first;
        if (j < 0 || j + 1 >= steps.length || ![all[a], all[a + 1]].every((s) => inHand(s, h).length && lengthOf(s, h) === 0.5)) continue;
        const pa = posOf(all[a]), pb = posOf(all[a + 1]), ps = [...pa, ...pb];
        const up = (Math.min(...ps) + Math.max(...ps)) / 2 < 4;
        const end = up ? Math.min(y(Math.max(...pa)), y(Math.max(...pb))) - 29 : Math.max(y(Math.min(...pa)), y(Math.min(...pb))) + 29;
        beams.set(`${h}${j}`, { up, end, with: j + 1 });
        beams.set(`${h}${j + 1}`, { up, end, with: -1 });
      }
    }
  }
  steps.forEach((_, i) => {
    const bx = x0 + dx * cols[i];
    if (i > 0 && bars.has(first + i)) out.push(<line key={`bar${i}`} className="ln bar" x1={bx} x2={bx} y1={top} y2={bot} />);
  });
  if (meter && hands.length > 1) {
    for (const h of hands) {
      for (const [a, b] of silentBars(all.map((s) => hasNotes(s, h)), durs, meter)) {
        const from = Math.max(a, first) - first, to = Math.min(b, first + steps.length) - first;
        if (from >= to) continue;
        // A whole rest hangs from the staff's fourth line, centred in the bar.
        out.push(<rect key={`${h}rest${a}`} className="rest" x={x0 + (dx * (colOf(from) + colOf(to))) / 2 - 6} y={bottoms[h]! - 3 * GAP} width={12} height={GAP / 2} />);
      }
    }
  }

  steps.forEach((s, i) => {
    const x = x0 + dx * (cols[i] + 0.5);
    const parts: ReactElement[] = [];
    for (const r of rests.filter((rr) => rr.step === first + i)) {
      parts.push(<g key={`rest${r.hand}`} className={`hp h-${r.hand}`}>{restMark(r.beats, r.after ? x + dx : x, bottoms[r.hand]!)}</g>);
    }
    for (const h of hands) {
      const notes = inHand(s, h);
      if (!notes.length) continue;
      const len = lengthOf(s, h), beam = beams.get(`${h}${i}`);
      const value = meter ? noteValue(len) : { open: len >= 2, stem: true, dotted: false, flag: false };
      const hp: ReactElement[] = [];
      const bottom = bottoms[h]!;
      const pos = (n: ExpectedNote): number => staffStep(n.spelling) - CLEF[h].bottomStep;      // 0 = bottom line
      const y = (p: number): number => bottom - (p * GAP) / 2;
      const ps = notes.map(pos), lo = Math.min(...ps), hi = Math.max(...ps);
      const up = beam ? beam.up : (lo + hi) / 2 < 4;
      const shift = secondOffsets(ps, up);
      const anyLeft = shift.some((d) => d < 0);
      for (let q = -2; q >= lo; q -= 2) hp.push(<line key={`${h}a${q}`} className="ledger" x1={x - (anyLeft ? 21 : 10)} x2={x + 10 + Math.max(0, ...shift)} y1={y(q)} y2={y(q)} />);
      for (let q = 10; q <= hi; q += 2) hp.push(<line key={`${h}b${q}`} className="ledger" x1={x - (anyLeft ? 21 : 10)} x2={x + 10 + Math.max(0, ...shift)} y1={y(q)} y2={y(q)} />);
      notes.forEach((n, k) => {
        const yy = y(ps[k]), cx = x + shift[k];
        hp.push(<ellipse key={`${h}h${k}`} className={`head${value.open ? ' open' : ''}`} cx={cx} cy={yy} rx={5.6} ry={4.1} transform={`rotate(-20 ${cx} ${yy})`} />);
        // A dot sits in a space: on a line, it moves up into the space above.
        if (value.dotted) hp.push(<circle key={`${h}d${k}`} className="dot" cx={cx + 10} cy={ps[k] % 2 === 0 ? yy - GAP / 2 : yy} r={1.8} />);
        const acc = writtenAccidental(n.spelling, signature);
        if (acc !== null) hp.push(<text key={`${h}x${k}`} className="acc" x={x - (anyLeft ? 20 : 9)} y={yy + 4.5}>{acc === 0 ? '\u266E' : accidentalSign(acc)}</text>);
      });
      if (value.stem) {
        const sx = up ? x + 5.4 : x - 5.4, end = beam ? beam.end : up ? y(hi) - 29 : y(lo) + 29;
        hp.push(<line key={`${h}s`} className="stem" x1={sx} x2={sx} y1={up ? y(lo) - 1 : y(hi) + 1} y2={end} />);
        if (value.flag && !beam) {
          hp.push(<path key={`${h}f`} className="flag" d={up
            ? `M${sx},${end} c1,6 9,8 7,17 c0,-6 -3,-9 -7,-11 z`
            : `M${sx},${end} c1,-6 9,-8 7,-17 c0,6 -3,9 -7,11 z`} />);
        }
        if (beam && beam.with >= 0) {
          const ex = x0 + dx * (cols[beam.with] + 0.5) + (up ? 5.4 : -5.4);
          hp.push(<line key={`${h}beam`} className="beam" x1={sx} x2={ex} y1={end} y2={end} />);
        }
      }
      if (labels === 'fingers' && (h === 'R' || lhBelow || hands.length === 1)) {
        const f = notes.map((n) => n.finger).join(' ');
        hp.push(<text key={`${h}lab`} className="lab" x={x} y={h === 'L' && lhBelow ? height - 8 : 20}>{f}</text>);
      }
      parts.push(<g key={h} className={`hp h-${h}`}>{hp}</g>);
    }
    if (labels === 'names') parts.push(<text key="lab" className={`lab${dx < 60 ? ' sm' : ''}`} x={x} y={20}>{s.label}</text>);
    out.push(<g key={i} className={`n ${status[i] ?? (i === current ? 'now' : '')}`}>{parts}</g>);
  });

  return <svg className={`staff h-${hands.length === 1 ? hands[0] : 'R'}`} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={describeStaff({ steps: all, status: allStatus, current: allCurrent, signature, first, count, meter })}>{out}</svg>;
});
