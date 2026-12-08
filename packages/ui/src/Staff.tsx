import { type ReactElement, memo } from 'react';
import { type Clef, type ClefChange, type ExpectedNote, type Expression, type Ornament, type Step, type StepStatus, type TimeSignature, type Voice, clefAt } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';
import { type KeySignature, accidentalSign, signatureLetters, staffStep, writtenAccidental } from '@ppt/theory';
import { type NoteValue, noteValue, restValue } from './rhythm';
import { pedalSpans } from './pedal';
import { type StaffLayout, staffLayout } from './staffLayout';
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
   * The time signature: draws it, bar lines, note values (whole to sixteenth, dotted, beamed by the beat), rests and
   * ties over bar lines (`staffLayout`). Without it every note is drawn with a stem, open from two beats.
   */
  time?: TimeSignature;
  /** Beats before the first bar line, when the music starts with an upbeat (a pickup). */
  pickup?: number;
  /** A hand's clef when it is not its usual one (`clefOf`): a left hand written high, on a second treble staff. */
  clefs?: Partial<Record<Hand, Clef>>;
  /** Where a hand's staff changes clef part way through: a small clef before the step it changes at. */
  clefChanges?: ClefChange[];
  /**
   * How to play it: dynamics and hairpins between the staves, slurs over a hand's notes, staccato dots and accents;
   * ornaments over a note and grace notes before it, small, with room made for them; the sustain pedal under the
   * bottom staff (`pedalSpans`).
   */
  expression?: Expression;
}

/** First step shown and how many pages there are, for a drill of `n` steps with the current step at `current`. */
export function staffPage(n: number, current: number | null, pageSize: number): { first: number; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(n / pageSize));
  const page = Math.min(pages - 1, Math.floor(Math.max(0, current ?? 0) / pageSize));
  return { first: page * pageSize, page, pages };
}

const GAP = 10;                       // distance between staff lines
const LAB_DY = 10;                    // line height of a chord's stacked finger numbers
const STEM = 29;                      // a stem's length past the farthest notehead
/** Each clef's glyph, the step of its bottom line, how far its baseline sits below the bottom line, and the line it marks (G or F). */
const CLEF: Record<Clef, { glyph: string; bottomStep: number; dy: number; line: number }> = {
  treble: { glyph: '\u{1D11E}', bottomStep: 30, dy: 1, line: 2 },   // bottom line is E4; it curls round G4
  bass: { glyph: '\u{1D122}', bottomStep: 18, dy: -9, line: 6 },    // bottom line is G2; its dots are either side of F3
};
/** A clef change part way along: drawn this much smaller, in room of its own this wide before its step. */
const CLEF_SMALL = 0.62, CLEF_ROOM = 26;

/** Staff positions (0 = bottom line, 1 = first space) of the signature's sharps or flats on the treble staff; bass is two lower. */
const SIG_POS = { sharp: [8, 5, 9, 6, 3, 7, 4], flat: [4, 7, 3, 6, 2, 5, 1] } as const;
const NO_SIGNATURE: KeySignature = { accidental: 0, count: 0 };

/** Where the key signature starts (clear of the treble clef's bulge, which the first flat, B♭, would touch) and its spacing. */
const SIG_X = 56, SIG_DX = 8;

/** Where each sharp or flat of a key signature sits on a staff in `clef`, in writing order. */
export function signaturePositions(sig: KeySignature, clef: Clef): number[] {
  const n = signatureLetters(sig).length;
  return (sig.accidental > 0 ? SIG_POS.sharp : SIG_POS.flat).slice(0, n).map((p) => (clef === 'bass' ? p - 2 : p));
}

const HEAD_W = 11;

/** How far a dynamic reaches above its baseline (y grows down the staff), and below it. */
const DYN_UP = 15, DYN_DOWN = 6;
/**
 * Where a dynamic's baseline goes: at `preferred` when it fits between the notes above, which reach down to `above`,
 * and the notes below, which reach up to `below`; else as near it as fits; and halfway when nothing fits.
 */
export function fitMark(preferred: number, above: number, below: number): number {
  const lo = above + DYN_UP, hi = below - DYN_DOWN;
  return lo <= hi ? Math.min(hi, Math.max(lo, preferred)) : (lo + hi) / 2;
}
/** The pedal line: room for it under the bottom staff, how far "Ped." runs past its note, a notch's half width, a tick's height. */
const PEDAL_ROOM = 26, PEDAL_TEXT = 23, PEDAL_NOTCH = 5, PEDAL_TICK = 9;
/** Half a crescendo or diminuendo wedge's height at its open end. */
const WEDGE_OPEN = 5;
/**
 * How far open a wedge is (half its height) at each end of the part drawn on this page: `start` and `end` are where
 * that part begins and ends along the whole wedge, which is `length` long (in columns). A wedge running on from the
 * page before, or onto the next, is drawn partly open at the page's edge, as engraved, not closed up within the page.
 */
export function wedgeOpen(kind: 'cresc' | 'dim', start: number, end: number, length: number): [number, number] {
  const at = (p: number): number => WEDGE_OPEN * (kind === 'cresc' ? p / length : 1 - p / length);
  return [at(start), at(end)];
}
/**
 * The part of a triplet group (`steps`) on the page that shows steps `first` to `first + count`, or null if none:
 * its steps, and whether the page break cuts it before or after them. A cut group's part is bracketed open to the
 * page's edge, its 3 on each part, as engraved across a line break.
 */
export function tupletPart(steps: number[], first: number, count: number): { on: number[]; openStart: boolean; openEnd: boolean } | null {
  const on = steps.filter((i) => i >= first && i < first + count);
  return on.length ? { on, openStart: steps[0] < first, openEnd: steps[steps.length - 1] >= first + count } : null;
}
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
    // An eighth rest: a dot with a hook, its stem slanting down. A sixteenth has a second hook a space lower.
    const hooks = kind === 'sixteenth' ? [0, GAP] : [0];
    hooks.forEach((dy, k) => out.push(
      <circle key={`r${k}`} className="dot" cx={x - 2 - dy * 0.2} cy={t + 11 + dy} r={2.6} />,
      <path key={`h${k}`} className="restp thin" d={`M${x - 3 - dy * 0.2},${t + 12 + dy} Q${x + 1 - dy * 0.2},${t + 15 + dy} ${x + 4 - dy * 0.2},${t + 9 + dy}`} />,
    ));
    out.push(<line key="s" className="restp thin" x1={x + 4} y1={t + 9} x2={x - 1 - (hooks.length - 1) * 2} y2={t + 25 + (hooks.length - 1) * GAP} />);
  }
  if (dotted) out.push(<circle key="d" className="dot" cx={x + 9} cy={bottom - 2.5 * GAP} r={1.8} />);
  return out;
}

/**
 * How far a rest of a hand's upper voice is raised (negative) or a lower voice's lowered, clear of the other voice's
 * notes: a space for a whole or half rest, which keep to a line; two for the others.
 */
export const restLift = (beats: number, voice?: Voice): number => (voice ? (voice === 1 ? -1 : 1) * (beats >= 2 ? GAP : 2 * GAP) : 0);

/** How far a rest reaches above (`top`) and below (`bottom`) its staff's bottom line, as `restMark` draws it (y grows down). */
export function restSpan(beats: number): { top: number; bottom: number } {
  const { kind } = restValue(beats);
  return kind === 'whole' ? { top: -3 * GAP, bottom: -2.5 * GAP } : kind === 'half' ? { top: -2.5 * GAP, bottom: -2 * GAP }
    : kind === 'quarter' ? { top: -3.5 * GAP, bottom: -0.5 * GAP } : kind === 'eighth' ? { top: -2.6 * GAP, bottom: -GAP } : { top: -2.6 * GAP, bottom: 0 };
}

/**
 * Where a voice's rest goes (the y of its staff's bottom line, moved): raised for an upper voice and lowered for a
 * lower one (`restLift`), and further until it clears the other voice's noteheads in its column (`others`, their y):
 * by whole spaces for a whole or half rest, which keep to a line, else by half spaces.
 */
export function voiceRestY(bottom: number, beats: number, voice: Voice | undefined, others: number[]): number {
  let lift = restLift(beats, voice);
  if (voice && others.length) {
    const span = restSpan(beats), unit = beats >= 2 ? GAP : GAP / 2, clear = 0.9 * GAP;
    if (voice === 1) lift = Math.min(lift, Math.floor((Math.min(...others) - clear - bottom - span.bottom) / unit) * unit);
    else lift = Math.max(lift, Math.ceil((Math.max(...others) + clear - bottom - span.top) / unit) * unit);
  }
  return bottom + lift;
}

/**
 * Where grace notes go, as distances left of their note's centre: the last a little clear of the note's left edge
 * (`mainLeft` from its centre: its notehead, or its accidental), each before it further left, with room for its
 * accidental (`accs`). `span`: how far left of the note's centre the first one's accidental, or head, reaches.
 */
export function graceOffsets(mainLeft: number, accs: boolean[]): { at: number[]; span: number } {
  const at: number[] = [];
  let cur = mainLeft + 6;
  for (let k = accs.length - 1; k >= 0; k--) {
    at[k] = cur;
    cur += GRACE_DX + (accs[k] ? GRACE_ACC : 0);
  }
  return { at, span: (at[0] ?? 0) + 4 + (accs[0] ? GRACE_ACC + 1 : 0) };
}
/** Grace notes' spacing, the room an accidental before one takes, and their stems' length. */
const GRACE_DX = 9, GRACE_ACC = 7, GRACE_STEM = 17;
type Grace = NonNullable<Expression['graces']>[number];

/**
 * An ornament's sign, centred at `x`, `y`: a trill's "tr" is text (see `Staff`); a short trill a zigzag, a mordent
 * the zigzag with a stroke through it, a turn an S on its side.
 */
export function ornamentPath(kind: Exclude<Ornament, 'trill'>, x: number, y: number): string {
  const zig = `M${x - 7},${y + 2} l2.8,-4 l2.8,4 l2.8,-4 l2.8,4 l2.8,-4`;
  if (kind === 'prall') return zig;
  if (kind === 'mordent') return `${zig} M${x},${y - 5} L${x},${y + 5}`;
  return `M${x - 8},${y + 1} C${x - 9},${y - 5} ${x - 3},${y - 5} ${x},${y} S${x + 9},${y + 5} ${x + 8},${y - 1}`;
}

/** Notes on different keys: a note both voices of a hand share (one notehead, two stems) once. */
const distinctKeys = (notes: ExpectedNote[]): ExpectedNote[] => notes.filter((n, k) => notes.findIndex((m) => m.midi === n.midi) === k);

/** How far apart the two staves' bottom lines are, at least, and how far a hand's notes keep from the other's. */
const STAFF_SPACING = 104, STAFF_CLEAR = 8;
/**
 * How far a hand's notes may reach over its staff's top line under the finger numbers (one number high; less by a
 * line for each more stacked there), and under its bottom line over those of the left hand below, before the staff
 * makes room.
 */
const FREE_OVER = 46, FREE_UNDER = 30;

/**
 * How far a staccato dot (`dot`) and an accent (`accent`) sit from the notehead at staff position `p`, on its side
 * away from the stem: the dot in the middle of the next space out (a space away from a head in a space, a space and
 * a half from one on a line), the accent in the space beyond the dot, or in the dot's place when there is none.
 * In one of a hand's two voices (`voiced`) they go past the stem's end instead, over the upper voice and under the
 * lower, clear of the other voice's notes, as printed music puts them: measured from the stem's end.
 */
export function markOffsets(p: number, staccato: boolean, voiced: boolean): { dot: number; accent: number } {
  const dot = voiced ? GAP : p % 2 === 0 ? 1.5 * GAP : GAP;
  return { dot, accent: staccato ? dot + GAP : dot };
}
/** How far past where they are measured from a note's marks reach: the far edge of its accent or staccato dot, or 0. */
const marksReach = (off: { dot: number; accent: number }, accent: boolean, staccato: boolean): number =>
  Math.max(0, accent ? off.accent + 4 : 0, staccato ? off.dot + 2 : 0);

/** How far a hand's notes reach past its staff in each column, in px: over its top line (`over`), under its bottom line (`under`). */
export interface HandReach {
  over: Map<number, number>;
  under: Map<number, number>;
}

/**
 * How far each hand's noteheads, stems, beams, staccato dots and accents reach past its staff, column by column, as
 * `Staff` draws them, so it can make room: between the staves where the hands would meet, over the top staff and
 * under the bottom one where they would meet the finger numbers. For the whole drill, so pages keep one height.
 * `posOf`: a note's staff position in its hand's staff (0 = bottom line); `marks`: the keys (`hand voice:step`) of
 * the notes with staccato dots and accents.
 */
export function staffReach(steps: Step[], layout: StaffLayout, posOf: (n: ExpectedNote, h: Hand, step: number) => number,
  marks: { staccato: Set<string>; accents: Set<string> }): Record<Hand, HandReach> {
  const reach: Record<Hand, HandReach> = { R: { over: new Map(), under: new Map() }, L: { over: new Map(), under: new Map() } };
  const add = (m: Map<number, number>, col: number, px: number): void => { m.set(col, Math.max(m.get(col) ?? -Infinity, px)); };
  const at = (step: number, h: Hand, v: 0 | Voice): number[] => steps[step].expect.filter((n) => n.hand === h && (n.voice ?? 0) === v).map((n) => posOf(n, h, step));
  const over = (p: number): number => (p * GAP) / 2 - 4 * GAP, under = (p: number): number => -(p * GAP) / 2;
  // A beamed group's stems: one direction, ending together, the beam over every column between.
  const beamed = new Map<string, { up: boolean; end: number }>();
  for (const b of layout.beams) {
    const v = b.voice ?? 0, ps = b.steps.map((i) => at(i, b.hand, v)), flat = ps.flat();
    const up = v ? v === 1 : (Math.min(...flat) + Math.max(...flat)) / 2 < 4;
    const end = Math.max(...ps.map((q) => (up ? over(Math.max(...q)) : under(Math.min(...q))))) + STEM;
    b.steps.forEach((i) => beamed.set(`${b.hand}${v}:${i}`, { up, end }));
    for (let c = layout.cols[b.steps[0]]; c <= layout.cols[b.steps[b.steps.length - 1]]; c++) add(up ? reach[b.hand].over : reach[b.hand].under, c, end);
  }
  for (const part of layout.parts) {
    const v = part.voice ?? 0, key = `${part.hand}${v}:${part.step}`, ps = at(part.step, part.hand, v), r = reach[part.hand];
    const lo = Math.min(...ps), hi = Math.max(...ps);
    add(r.over, part.col, over(hi) + GAP / 2);
    add(r.under, part.col, under(lo) + GAP / 2);
    const beam = part.tiedFrom == null ? beamed.get(key) : undefined;
    const up = beam ? beam.up : v ? v === 1 : (lo + hi) / 2 < 4;
    const end = beam ? beam.end : (up ? over(hi) : under(lo)) + STEM;
    if (!beam && noteValue(part.beats).stem) add(up ? r.over : r.under, part.col, end);
    const staccato = marks.staccato.has(key), accent = marks.accents.has(key);
    if (part.tiedFrom != null || !(staccato || accent)) continue;
    if (v) add(up ? r.over : r.under, part.col, end + marksReach(markOffsets(0, staccato, true), accent, staccato));
    else add(up ? r.under : r.over, part.col, (up ? under(lo) : over(hi)) + marksReach(markOffsets(up ? lo : hi, staccato, false), accent, staccato));
  }
  return reach;
}

/**
 * How far apart the two staves' bottom lines go: as far as usual, or further where in one column the right hand's
 * notes reach down towards the bass staff as far as the left hand's reach up, so that they would meet (a beam under
 * the treble over a stem up from above the bass).
 */
export function staffSpacing(reach: Record<Hand, HandReach>): number {
  const meet = Math.max(-Infinity, ...[...reach.R.under].map(([c, r]) => r + (reach.L.over.get(c) ?? -Infinity)));
  return Math.max(STAFF_SPACING, 4 * GAP + meet + STAFF_CLEAR);
}

/** A beamed note's stem: its direction and where it ends, and for the first of the group, the step whose stem the beam reaches. */
interface Beam {
  up: boolean;
  end: number;
  to?: number;
  /** A sixteenth's second beam: on to the next note's stem (a sixteenth too), or a stub this way (1 right, -1 left). */
  subTo?: number;
  stub?: 1 | -1;
}

/** How far a second beam (or flag) sits from the first, towards the notehead. */
const BEAM_GAP = 7;

/**
 * P13: the drill in standard notation, current step highlighted. Right hand on a treble staff, left hand on a bass
 * staff, unless `clefs` says otherwise.
 */
export const Staff = memo(function Staff({ steps: all, status: allStatus, current: allCurrent, labels, signature = NO_SIGNATURE, pageSize = 16, time, pickup = 0, clefs, clefChanges, expression }: StaffProps): ReactElement {
  const hands = (['R', 'L'] as Hand[]).filter((h) => all.some((s) => s.expect.some((n) => n.hand === h)));
  const { first, page, pages } = staffPage(all.length, allCurrent, pageSize);
  const steps = all.slice(first, first + pageSize), count = Math.min(all.length, pageSize);
  const status = allStatus.slice(first, first + pageSize), current = allCurrent == null ? null : allCurrent - first;
  // Where things go: a column for each step, bar line in a held note, rest and tied note (`staffLayout`).
  const layout = staffLayout(all, time, pickup);
  const colOf = (i: number): number => (i < all.length ? layout.cols[i] : layout.total);   // a step's first column, or the end
  const c0 = colOf(first), c1 = colOf(first + steps.length);
  const onPage = (c: number): boolean => c >= c0 && c < c1;
  const slots = Math.max(c1 - c0, count);
  const sigCount = signatureLetters(signature).length;
  const timeX = sigCount ? SIG_X + sigCount * SIG_DX + 8 : 62;
  const clefName = (h: Hand, step: number): Clef => clefAt(h, step, clefs, clefChanges);
  const clef = (h: Hand, step: number): (typeof CLEF)[Clef] => CLEF[clefName(h, step)];
  const posOf = (n: ExpectedNote, h: Hand, step: number): number => staffStep(n.spelling) - clef(h, step).bottomStep;   // 0 = bottom line
  const inLine = (s: Step, h: Hand, v: 0 | Voice): ExpectedNote[] => s.expect.filter((n) => n.hand === h && (n.voice ?? 0) === v);
  const inHand = (s: Step, h: Hand): ExpectedNote[] => s.expect.filter((n) => n.hand === h);
  const markKey = (m: { hand: Hand; voice?: Voice; step: number }): string => `${m.hand}${m.voice ?? 0}:${m.step}`;
  const staccato = new Set(expression?.staccato.map(markKey));
  const accents = new Set(expression?.accents.map(markKey));
  // Grace notes, before their note: how far left of its centre they go (clear of its accidental, or of the note's
  // second, moved left), and the room each column on the page needs for them, past the bar line before it.
  const graceAt = new Map((expression?.graces ?? []).map((g) => [markKey(g), g]));
  const graceSpot = (g: Grace): { at: number[]; span: number } => {
    const ns = inLine(all[g.step], g.hand, g.voice ?? 0), ps = ns.map((n) => posOf(n, g.hand, g.step));
    const acc = ns.some((n) => writtenAccidental(n.spelling, signature) !== null), second = ps.some((p) => ps.includes(p + 1));
    return graceOffsets((acc ? 18 : 6) + (second ? HEAD_W : 0), g.notes.map((n) => writtenAccidental(n, signature) !== null));
  };
  const pad = new Map<number, number>();
  for (const g of graceAt.values()) {
    if (g.step < first || g.step >= first + steps.length) continue;
    const c = colOf(g.step);
    pad.set(c, Math.max(pad.get(c) ?? 0, graceSpot(g).span - 12));
  }
  // A clef change on the page: a small clef before its step, in room of its own, left of any grace notes there.
  const changes = (clefChanges ?? []).filter((ch) => ch.step > first && ch.step < first + steps.length && hands.includes(ch.hand));
  for (const c of new Set(changes.map((ch) => colOf(ch.step)))) pad.set(c, (pad.get(c) ?? 0) + CLEF_ROOM);
  const padTotal = [...pad.values()].reduce((a, b) => a + b, 0);
  const x0 = timeX + (time ? TIME_W : 0) - (sigCount ? 2 : 0), width = Math.max(460, x0 + slots * 30 + padTotal + 10), dx = (width - x0 - padTotal - 10) / slots;
  /** The left edge and the centre of a column: each column as wide, and wider by the room its grace notes need. */
  const edge = (c: number): number => {
    let x = x0 + dx * (c - c0);
    for (const [k, w] of pad) if (k >= c0 && k < c) x += w;
    return x;
  };
  const mid = (c: number): number => edge(c) + (pad.get(c) ?? 0) + dx / 2;
  // A voice's rest, from its staff's bottom line: clear of the other voice's notes in its column.
  const restAt = new Map(layout.rests.map((r) => {
    const others = r.voice ? layout.parts.filter((q) => q.hand === r.hand && q.voice && q.voice !== r.voice && q.col === r.col)
      .flatMap((q) => inLine(all[q.step], q.hand, q.voice!).map((n) => -(posOf(n, q.hand, q.step) * GAP) / 2)) : [];
    return [r, voiceRestY(0, r.beats, r.voice, others)];
  }));
  // With both hands on a line, the left hand's fingers go under the bass staff, as printed music does.
  const lhBelow = labels === 'fingers' && hands.length === 2;
  // Room for the tallest left-hand chord's stacked fingers there (the whole drill's, so pages keep one height).
  const lhStack = lhBelow ? Math.max(...all.map((s) => distinctKeys(s.expect.filter((n) => n.hand === 'L')).length)) : 0;
  // Room over the top staff for a rest raised that far, or notes, stems and marks reaching that far, under the finger
  // numbers; under the bottom staff for those lowered, over the left hand's fingers there (the whole drill's, so pages
  // keep one height).
  const reach = staffReach(all, layout, posOf, { staccato, accents });
  const stackAt = new Map<number, Record<Hand, number>>(all.map((s, i) => [colOf(i), { R: distinctKeys(inHand(s, 'R')).length, L: distinctKeys(inHand(s, 'L')).length }]));
  const topHand = hands[0], bottomHand = hands[hands.length - 1];
  const above = Math.max(0,
    ...layout.rests.filter((r) => r.hand === topHand).map((r) => -(restAt.get(r)! + restSpan(r.beats).top) - 4 * GAP - FREE_OVER),
    ...[...reach[topHand].over].map(([c, px]) => px - FREE_OVER + Math.max(0, (stackAt.get(c)?.[topHand] ?? 1) - 1) * LAB_DY));
  const below = Math.max(0,
    ...layout.rests.filter((r) => r.hand === bottomHand).map((r) => restAt.get(r)! + restSpan(r.beats).bottom - 24),
    ...[...reach[bottomHand].under].map(([c, px]) => px - FREE_UNDER - (lhBelow ? lhStack - Math.max(1, stackAt.get(c)?.L ?? 1) : 0) * LAB_DY));
  const bottoms: Partial<Record<Hand, number>> = {};
  const spacing = hands.length > 1 ? staffSpacing(reach) : STAFF_SPACING;
  hands.forEach((h, i) => { bottoms[h] = 112 + above + i * spacing; });
  // Room for dynamics under a single staff, and for the pedal at the very bottom, under the left hand's fingers.
  const pedalRoom = expression?.pedal?.length ? PEDAL_ROOM : 0;
  const height = above + below + 112 + (hands.length - 1) * spacing + 36 + (lhBelow ? 14 + (lhStack - 1) * LAB_DY : 0) + (hands.length === 1 && expression?.dynamics.length ? 18 : 0)
    + pedalRoom;
  const out: ReactElement[] = [];

  if (current != null && current < steps.length) {
    const a = colOf(first + current), b = colOf(first + current + 1);
    out.push(<rect key="cur" className="cur" x={edge(a) + 2} y={4} width={edge(b) - edge(a) - 4} height={height - 8} rx={8} />);
  }
  for (const h of hands) {
    const bottom = bottoms[h]!;
    for (let l = 0; l < 5; l++) out.push(<line key={`${h}l${l}`} className="ln" x1={4} x2={width - 4} y1={bottom - l * GAP} y2={bottom - l * GAP} />);
    out.push(<text key={`${h}clef`} className="clef" x={10} y={bottom + clef(h, first).dy}>{clef(h, first).glyph}</text>);
    signaturePositions(signature, clefName(h, first)).forEach((p, k) => out.push(
      <text key={`${h}sig${k}`} className="sig" x={SIG_X + k * SIG_DX} y={bottom - (p * GAP) / 2 + 4.5}>{accidentalSign(signature.accidental)}</text>,
    ));
    if (time) {
      out.push(<text key={`${h}t1`} className="time" x={timeX + TIME_W / 2 - 4} y={bottom - 2 * GAP - 2}>{time.top}</text>,
        <text key={`${h}t2`} className="time" x={timeX + TIME_W / 2 - 4} y={bottom - 2}>{time.bottom}</text>);
    }
  }
  for (const ch of changes) {
    // Drawn smaller about the line it marks, so it still curls round G or sits either side of F.
    const c = CLEF[ch.clef], bottom = bottoms[ch.hand]!, lineY = bottom - (c.line * GAP) / 2;
    out.push(<g key={`${ch.hand}clef${ch.step}`} transform={`translate(${edge(colOf(ch.step)) + 3} ${lineY}) scale(${CLEF_SMALL})`}>
      <text className="clef" x={0} y={bottom + c.dy - lineY}>{c.glyph}</text>
    </g>);
  }
  if (pages > 1) out.push(<text key="page" className="page" x={8} y={20}>{`${page + 1} / ${pages}`}</text>);
  const top = bottoms[hands[0]]! - 4 * GAP, bot = bottoms[hands[hands.length - 1]]!;
  out.push(<line key="b0" className="ln" x1={4} x2={4} y1={top} y2={bot} />, <line key="b1" className="ln end" x1={width - 4} x2={width - 4} y1={top} y2={bot} />);

  // Bar lines, and a whole rest centred in each bar a hand plays nothing in (a tune passed between the hands).
  for (const c of layout.bars) if (c > c0 && c < c1) out.push(<line key={`bar${c}`} className="ln bar" x1={edge(c)} x2={edge(c)} y1={top} y2={bot} />);
  for (const w of layout.wholeRests) {
    const from = Math.max(w.from, c0), to = Math.min(w.to, c1);
    if (from < to) out.push(<rect key={`${w.hand}${w.voice ?? 0}whole${w.from}`} className="rest" x={(edge(from) + edge(to)) / 2 - 6} y={bottoms[w.hand]! - 3 * GAP + restLift(4, w.voice)} width={12} height={GAP / 2} />);
  }

  /** The voices a hand has notes in at a step. */
  const linesAt = (s: Step, h: Hand): (0 | Voice)[] => [...new Set(inHand(s, h).map((n) => n.voice ?? 0))];
  const yOf = (p: number, h: Hand): number => bottoms[h]! - (p * GAP) / 2;
  // Beamed notes, a group in one hand: one stem direction, and one end height for all their stems. Sixteenths have a
  // second beam between them; one alone has a stub, pointing into the beat (right if it comes first, else left).
  const beams = new Map<string, Beam>();
  for (const whole of layout.beams) {
    // A group the page break cuts: the part on this page, if two or more notes, beamed on its own.
    const on = whole.steps.map((i) => i >= first && i < first + steps.length);
    const g = { ...whole, steps: whole.steps.filter((_, k) => on[k]), beats: whole.beats.filter((_, k) => on[k]) };
    if (g.steps.length < 2) continue;
    const v = g.voice ?? 0, ps = g.steps.map((i) => inLine(all[i], g.hand, v).map((n) => posOf(n, g.hand, i))), flat = ps.flat();
    const up = v ? v === 1 : (Math.min(...flat) + Math.max(...flat)) / 2 < 4;
    const end = up ? Math.min(...ps.map((q) => yOf(Math.max(...q), g.hand))) - STEM : Math.max(...ps.map((q) => yOf(Math.min(...q), g.hand))) + STEM;
    const two = g.beats.map((b) => noteValue(b).flags === 2);
    g.steps.forEach((i, k) => beams.set(`${g.hand}${v}:${i}`, {
      up, end,
      ...(k === 0 ? { to: g.steps[g.steps.length - 1] } : {}),
      ...(two[k] && two[k + 1] ? { subTo: g.steps[k + 1] } : two[k] && !two[k - 1] && !two[k + 1] ? { stub: k === 0 ? 1 : -1 } : {}),
    }));
  }

  /** Whether a line's stem at a step goes up: an upper voice's up, a lower's down; else as its beam goes, or away from the middle line. */
  const stemUp = (h: Hand, v: 0 | Voice, step: number, ps: number[]): boolean => {
    const beam = beams.get(`${h}${v}:${step}`);
    return v ? v === 1 : beam ? beam.up : (Math.min(...ps) + Math.max(...ps)) / 2 < 4;
  };
  /** Where a line's stem at a step ends: at its beam, or a stem's length past the notehead farthest along it. */
  const stemEnd = (h: Hand, v: 0 | Voice, step: number, ps: number[], up: boolean): number =>
    beams.get(`${h}${v}:${step}`)?.end ?? (up ? yOf(Math.max(...ps), h) - STEM : yOf(Math.min(...ps), h) + STEM);
  // Triplets: a 3 on the stems' side of each group, past its beam, or in a bracket from stem to stem when it has none
  // or the page break cuts it (then open to the page's edge). How far it reaches is kept by line and step, so slurs
  // and dynamics keep clear of it.
  const tupletMarks: ReactElement[] = [];
  const tupletReach = new Map<string, { top: number; bottom: number }>();
  for (const t of layout.tuplets) {
    const part = tupletPart(t.steps, first, steps.length);
    if (!part) continue;
    const v = t.voice ?? 0, { on, openStart, openEnd } = part;
    const at = on.map((i) => {
      const ps = inLine(all[i], t.hand, v).map((n) => posOf(n, t.hand, i)), up = stemUp(t.hand, v, i, ps);
      return { i, up, end: stemEnd(t.hand, v, i, ps, up), x: mid(colOf(i)) + (up ? 5.4 : -5.4) };
    });
    const up = at[0].up, s = up ? -1 : 1, far = up ? Math.min(...at.map((a) => a.end)) : Math.max(...at.map((a) => a.end));
    const beamed = !openStart && !openEnd && on.length > 1 && on.every((i) => beams.has(`${t.hand}${v}:${i}`));
    const mid3 = far + s * (beamed ? 9 : 13);
    const x1 = openStart ? edge(c0) + 4 : at[0].x, x2 = openEnd ? edge(c1) - 4 : at[at.length - 1].x, x = (x1 + x2) / 2;
    tupletMarks.push(<text key={`tup${t.hand}${v}:${t.steps[0]}`} className="tuplet" x={x} y={mid3 + 4.5}>3</text>);
    if (!beamed) {
      const hook = (xh: number, open: boolean): string => (open ? `M${xh},${mid3}` : `M${xh},${mid3 - s * 4} L${xh},${mid3}`);
      tupletMarks.push(<path key={`tupb${t.hand}${v}:${t.steps[0]}`} className="tuplet-br"
        d={`${hook(x1, openStart)} L${x - 7},${mid3} ${hook(x2, openEnd)} L${x + 7},${mid3}`} />);
    }
    const reach = up ? { top: mid3 - 7, bottom: -Infinity } : { top: Infinity, bottom: mid3 + 7 };
    for (const a of at) tupletReach.set(`${t.hand}${v}:${a.i}`, reach);
  }
  /**
   * How far past the notehead (`ps` its staff positions, `up` its stem) a line's marks reach on the notehead's side,
   * or past the stem's end in one of two voices (`voiced`): to the far edge of its staccato dot or accent, or 0.
   */
  const markReach = (key: string, ps: number[], up: boolean, voiced = false): number =>
    marksReach(markOffsets(up ? Math.min(...ps) : Math.max(...ps), staccato.has(key), voiced), accents.has(key), staccato.has(key));
  /** Ornaments on this page, where each goes: over its note, or under a lower voice's, outside the staff. */
  const ornamentAt = new Map<string, { kind: Ornament; y: number }>();
  /**
   * How far a hand's notes at a step reach up (`top`) and down (`bottom`), in one voice (`v`) or all it has there:
   * the stem's end on its side, and on the notehead's side its staccato dot or accent, or at least `pad` past the head.
   */
  const extent = (h: Hand, step: number, pad = 5, only?: 0 | Voice): { top: number; bottom: number } | null => {
    const each = (only == null ? linesAt(all[step], h) : [only]).flatMap((v) => {
      const notes = inLine(all[step], h, v);
      if (!notes.length) return [];
      const ps = notes.map((n) => posOf(n, h, step)), up = stemUp(h, v, step, ps), end = stemEnd(h, v, step, ps, up);
      const marks = markReach(`${h}${v}:${step}`, ps, up, v !== 0), tup = tupletReach.get(`${h}${v}:${step}`);
      // The marks go on the notehead's side, or past the stem's end in one of two voices.
      const reach = v ? pad : Math.max(pad, marks), past = v ? marks : 0;
      const e = up ? { top: end - past, bottom: yOf(Math.min(...ps), h) + reach } : { top: yOf(Math.max(...ps), h) - reach, bottom: end + past };
      const orn = ornamentAt.get(`${h}${v}:${step}`);
      if (orn) { e.top = Math.min(e.top, orn.y - 8); e.bottom = Math.max(e.bottom, orn.y + 8); }
      return [tup ? { top: Math.min(e.top, tup.top), bottom: Math.max(e.bottom, tup.bottom) } : e];
    });
    return each.length ? { top: Math.min(...each.map((e) => e.top)), bottom: Math.max(...each.map((e) => e.bottom)) } : null;
  };

  for (const o of expression?.ornaments ?? []) {
    if (o.step < first || o.step >= first + steps.length) continue;
    const v = o.voice ?? 0, e = extent(o.hand, o.step, 5, v), bottom = bottoms[o.hand];
    if (!e || bottom == null) continue;
    ornamentAt.set(markKey(o), { kind: o.kind, y: v === 2 ? Math.max(e.bottom + 10, bottom + 10) : Math.min(e.top - 9, bottom - 4 * GAP - 9) });
  }
  /**
   * Grace notes before a note at `x`, small: stems up (down in a lower voice), one with a flag (and a stroke through
   * it, for an acciaccatura), more beamed as sixteenths.
   */
  const graceNotes = (h: Hand, v: 0 | Voice, g: Grace, x: number, k0: string): ReactElement[] => {
    const out: ReactElement[] = [], { at } = graceSpot(g), up = v !== 2, s = up ? -1 : 1;
    const ps = g.notes.map((n) => staffStep(n) - clef(h, g.step).bottomStep), xs = at.map((d) => x - d), ys = ps.map((p) => yOf(p, h));
    const one = g.notes.length === 1, end = up ? Math.min(...ys) - GRACE_STEM : Math.max(...ys) + GRACE_STEM;
    g.notes.forEach((n, k) => {
      const cx = xs[k], cy = ys[k], p = ps[k], sx = cx - s * 3.8;
      for (let q = -2; q >= p; q -= 2) out.push(<line key={`${k0}ga${k}${q}`} className="ledger grace" x1={cx - 6} x2={cx + 6} y1={yOf(q, h)} y2={yOf(q, h)} />);
      for (let q = 10; q <= p; q += 2) out.push(<line key={`${k0}gb${k}${q}`} className="ledger grace" x1={cx - 6} x2={cx + 6} y1={yOf(q, h)} y2={yOf(q, h)} />);
      out.push(<ellipse key={`${k0}gh${k}`} className="head grace" cx={cx} cy={cy} rx={3.9} ry={2.9} transform={`rotate(-20 ${cx} ${cy})`} />);
      const acc = writtenAccidental(n, signature);
      if (acc !== null) out.push(<text key={`${k0}gx${k}`} className="acc grace" x={cx - 5} y={cy + 3.5}>{acc === 0 ? '♮' : accidentalSign(acc)}</text>);
      const tip = one ? cy + s * GRACE_STEM : end;
      out.push(<line key={`${k0}gs${k}`} className="stem grace" x1={sx} x2={sx} y1={cy} y2={tip} />);
      if (one) {
        out.push(<path key={`${k0}gf`} className="flag" d={up ? `M${sx},${tip} c1,4 6,5 5,11 c0,-4 -2,-6 -5,-7 z` : `M${sx},${tip} c1,-4 6,-5 5,-11 c0,4 -2,6 -5,7 z`} />);
        if (g.slash) out.push(<line key={`${k0}gsl`} className="stem grace" x1={sx - 4} x2={sx + 6} y1={tip - s * 11} y2={tip - s * 3} />);
      }
    });
    if (!one) {
      const x1 = xs[0] - s * 3.8, x2 = xs[xs.length - 1] - s * 3.8;
      out.push(<line key={`${k0}gb1`} className="beam grace" x1={x1} x2={x2} y1={end} y2={end} />,
        <line key={`${k0}gb2`} className="beam grace" x1={x1} x2={x2} y1={end - s * 4} y2={end - s * 4} />);
    }
    return out;
  };
  /**
   * One line's notes at a column (a hand's, or one of its voices'), written `beats` long. The first part of a note has
   * its accidentals (and a staccato dot or an accent, on the notehead's side); a part tied from an earlier one
   * (`tiedFrom`) has a tie from it instead.
   */
  const drawPart = (h: Hand, v: 0 | Voice, step: number, notes: ExpectedNote[], c: number, beats: number, tiedFrom?: number): ReactElement[] => {
    const x = mid(c), hp: ReactElement[] = [], k0 = `${h}${v}:${c}`, key = `${h}${v}:${step}`;
    const value: NoteValue = time ? noteValue(beats) : { open: beats >= 2, stem: true, dotted: false, flags: 0 };
    const ps = notes.map((n) => posOf(n, h, step)), lo = Math.min(...ps), hi = Math.max(...ps);
    const y = (p: number): number => yOf(p, h);
    // A tied part continues a note written as a quarter or longer: never beamed.
    const beam = tiedFrom == null ? beams.get(key) : undefined, up = stemUp(h, v, step, ps);
    if (tiedFrom == null) {
      // On the notehead's side; past the stem's end in one of two voices.
      const p = up ? lo : hi, off = markOffsets(p, staccato.has(key), v !== 0), side = (up ? 1 : -1) * (v ? -1 : 1);
      const from = v ? stemEnd(h, v, step, ps, up) : y(p);
      if (staccato.has(key)) hp.push(<circle key={`${k0}st`} className="dot stacc" cx={x} cy={from + side * off.dot} r={1.9} />);
      if (accents.has(key)) {
        const cy = from + side * off.accent;
        hp.push(<path key={`${k0}acc`} className="accent" d={`M${x - 5},${cy - 3.5} L${x + 5},${cy} L${x - 5},${cy + 3.5}`} />);
      }
      const orn = ornamentAt.get(key), grace = graceAt.get(key);
      if (orn) {
        hp.push(orn.kind === 'trill'
          ? <text key={`${k0}orn`} className="orn" x={x} y={orn.y + 4.5}>tr</text>
          : <path key={`${k0}orn`} className="orn" d={ornamentPath(orn.kind, x, orn.y)} />);
      }
      if (grace) hp.push(...graceNotes(h, v, grace, x, k0));
    }
    const shift = secondOffsets(ps, up);
    const anyLeft = shift.some((d) => d < 0);
    for (let q = -2; q >= lo; q -= 2) hp.push(<line key={`${k0}a${q}`} className="ledger" x1={x - (anyLeft ? 21 : 10)} x2={x + 10 + Math.max(0, ...shift)} y1={y(q)} y2={y(q)} />);
    for (let q = 10; q <= hi; q += 2) hp.push(<line key={`${k0}b${q}`} className="ledger" x1={x - (anyLeft ? 21 : 10)} x2={x + 10 + Math.max(0, ...shift)} y1={y(q)} y2={y(q)} />);
    notes.forEach((n, k) => {
      const yy = y(ps[k]), cx = x + shift[k];
      hp.push(<ellipse key={`${k0}h${k}`} className={`head${value.open ? ' open' : ''}`} cx={cx} cy={yy} rx={5.6} ry={4.1} transform={`rotate(-20 ${cx} ${yy})`} />);
      // A dot sits in a space: on a line, it moves up into the space above.
      if (value.dotted) hp.push(<circle key={`${k0}d${k}`} className="dot" cx={cx + 10} cy={ps[k] % 2 === 0 ? yy - GAP / 2 : yy} r={1.8} />);
      if (tiedFrom != null) {
        // A tie curves from the note before to this one, on the side away from the stem; in one of two voices, on its
        // voice's side (over the upper, under the lower), clear of the other's ties.
        const fx = mid(tiedFrom), s = v ? (v === 1 ? -1 : 1) : up ? 1 : -1;
        hp.push(<path key={`${k0}t${k}`} className="tie" d={`M${fx + 7},${yy + s * 5} Q${(fx + cx) / 2},${yy + s * 13} ${cx - 7},${yy + s * 5}`} />);
        return;
      }
      const acc = writtenAccidental(n.spelling, signature);
      if (acc !== null) hp.push(<text key={`${k0}x${k}`} className="acc" x={x - (anyLeft ? 20 : 9)} y={yy + 4.5}>{acc === 0 ? '♮' : accidentalSign(acc)}</text>);
    });
    if (value.stem) {
      const sx = up ? x + 5.4 : x - 5.4, end = stemEnd(h, v, step, ps, up);
      hp.push(<line key={`${k0}s`} className="stem" x1={sx} x2={sx} y1={up ? y(lo) - 1 : y(hi) + 1} y2={end} />);
      for (let f = 0; f < (beam ? 0 : value.flags); f++) {
        const fy = end + (up ? f : -f) * BEAM_GAP;
        hp.push(<path key={`${k0}f${f}`} className="flag" d={up
          ? `M${sx},${fy} c1,6 9,8 7,17 c0,-6 -3,-9 -7,-11 z`
          : `M${sx},${fy} c1,-6 9,-8 7,-17 c0,6 -3,9 -7,11 z`} />);
      }
      const sub = end + (up ? BEAM_GAP : -BEAM_GAP);
      if (beam?.to != null) hp.push(<line key={`${k0}beam`} className="beam" x1={sx} x2={mid(colOf(beam.to)) + (up ? 5.4 : -5.4)} y1={end} y2={end} />);
      if (beam?.subTo != null) hp.push(<line key={`${k0}beam2`} className="beam" x1={sx} x2={mid(colOf(beam.subTo)) + (up ? 5.4 : -5.4)} y1={sub} y2={sub} />);
      if (beam?.stub) hp.push(<line key={`${k0}stub`} className="beam" x1={sx} x2={sx + beam.stub * 9} y1={sub} y2={sub} />);
    }
    return hp;
  };
  /**
   * A hand's fingers for the notes it starts at a step, over the treble staff (under the bass staff with both hands):
   * a chord's, or two voices', stacked as printed music writes them, the top note's on top.
   */
  const fingerLabel = (h: Hand, step: number): ReactElement | null => {
    const notes = distinctKeys(inHand(all[step], h));
    if (!notes.length || labels !== 'fingers' || !(h === 'R' || lhBelow || hands.length === 1)) return null;
    const x = mid(colOf(step));
    const fingers = notes.map((n) => ({ p: posOf(n, h, step), f: n.finger })).sort((a, b) => b.p - a.p).map((n) => n.f);
    const ly = h === 'L' && lhBelow ? height - 8 - pedalRoom - (fingers.length - 1) * LAB_DY : 20;
    return (
      <text key={`${h}lab`} className={`lab${fingers.length > 1 ? ' sm' : ''}`} x={x} y={ly}>
        {fingers.length === 1 ? fingers[0] : fingers.map((f, k) => <tspan key={k} x={x} dy={k ? LAB_DY : 0}>{f}</tspan>)}
      </text>
    );
  };

  /**
   * Dynamics between the staves (under a single one), at the step they start from, with crescendo and diminuendo
   * wedges beside them; and slurs, over the right hand's notes and under the left hand's, clear of their stems, from
   * the first note on this page to the last.
   */
  function expressionMarks(): ReactElement[] {
    if (!expression) return [];
    const marks: ReactElement[] = [];
    const dynY = hands.length === 2 ? (bottoms.R! + bottoms.L! - 4 * GAP) / 2 + 5 : bottoms[hands[0]]! + 30;
    /** Where a dynamic (or a wedge) over steps `a` to `b` goes: between the staves, clear of both hands' notes. */
    const markY = (a: number, b: number): number => {
      let above = -Infinity, below = Infinity;
      for (let i = a; i <= b; i++) {
        above = Math.max(above, extent(hands[0], i)?.bottom ?? -Infinity);
        if (hands.length === 2) below = Math.min(below, extent(hands[1], i)?.top ?? Infinity);
      }
      return fitMark(dynY, above, below);
    };
    for (const d of expression.dynamics) {
      if (d.step < first || d.step >= first + steps.length) continue;
      const y = markY(d.step, d.step);
      marks.push(<text key={`dyn${d.step}`} className="dyn" x={mid(colOf(d.step)) - 6} y={y}>{d.mark}</text>);
    }
    for (const hp of expression.hairpins) {
      const a = Math.max(hp.from, first), b = Math.min(hp.to, first + steps.length - 1);
      if (a > b) continue;
      // From its first note to just short of the next column (where the dynamic it leads to stands), at the dynamics'
      // height, clear of the notes around it; open at the louder end.
      const x1 = mid(colOf(a)) - 6, x2 = mid(colOf(b)) + dx / 2 - 6, cy = markY(a, b) - 6;
      const c = colOf(hp.from), [g1, g2] = wedgeOpen(hp.kind, colOf(a) - c, colOf(b) - c + 0.5, colOf(hp.to) - c + 0.5);
      const d = g1 === 0 ? `M${x2},${cy - g2} L${x1},${cy} L${x2},${cy + g2}`
        : g2 === 0 ? `M${x1},${cy - g1} L${x2},${cy} L${x1},${cy + g1}`
        : `M${x1},${cy - g1} L${x2},${cy - g2} M${x1},${cy + g1} L${x2},${cy + g2}`;
      marks.push(<path key={`hairpin${hp.from}`} className="hairpin" d={d} />);
    }
    for (const sl of expression.slurs) {
      // Over the right hand's notes and under the left's; over an upper voice's and under a lower's.
      const h = sl.hand, above = sl.voice ? sl.voice === 1 : h === 'R';
      const at: { x: number; edge: number }[] = [];
      for (let i = Math.max(sl.from, first); i <= Math.min(sl.to, first + steps.length - 1); i++) {
        // The note's outside edge on the slur's side: its stem's end, or its head (or an accent beyond it).
        const e = extent(h, i, 6, sl.voice ?? 0);
        if (e) at.push({ x: mid(colOf(i)), edge: above ? e.top : e.bottom });
      }
      if (at.length < 2) continue;
      const s = above ? -1 : 1, ends = at.map((a) => a.edge + s * 5);
      const peak = (above ? Math.min(...at.map((a) => a.edge)) : Math.max(...at.map((a) => a.edge))) + s * 14;
      const clamp = (v: number): number => Math.min(height - 4, Math.max(6, v));
      const [x1, x2] = [at[0].x, at[at.length - 1].x], w = x2 - x1;
      marks.push(<path key={`slur${h}${sl.voice ?? 0}:${sl.from}`} className="slur"
        d={`M${x1},${clamp(ends[0])} C${x1 + w * 0.2},${clamp(peak)} ${x2 - w * 0.2},${clamp(peak)} ${x2},${clamp(ends[ends.length - 1])}`} />);
    }
    marks.push(...pedalLine());
    return [<g key="marks" className="marks">{marks}</g>];
  }

  /** The sustain pedal under the bottom staff: "Ped.", a line while it is held, a notch at a change, a tick where it lifts. */
  function pedalLine(): ReactElement[] {
    if (!expression?.pedal?.length) return [];
    const y = height - 14, out: ReactElement[] = [];
    for (const sp of pedalSpans(expression.pedal, first, steps.length, all.length)) {
      const a = sp.from == null ? null : mid(colOf(sp.from)), key = `ped${sp.from ?? 'on'}`;
      let d: string, from: number;
      if (a == null) { from = x0 - 6; d = `M${from},${y}`; }
      else if (sp.start === 'notch') { from = a + PEDAL_NOTCH; d = `M${a},${y - PEDAL_TICK} L${from},${y}`; }
      else {
        out.push(<text key={`${key}t`} className="ped" x={a - 7} y={y}>Ped.</text>);
        from = a + PEDAL_TEXT;
        d = `M${from},${y}`;
      }
      if (sp.to == null) d += ` L${width - 6},${y}`;
      else {
        const b = sp.to === 'end' ? edge(colOf(all.length)) - 6 : mid(colOf(sp.to));
        if (sp.stop === 'notch') d += ` L${Math.max(from, b - PEDAL_NOTCH)},${y} L${b},${y - PEDAL_TICK}`;
        else d += ` L${Math.max(from, b)},${y} L${Math.max(from, b)},${y - PEDAL_TICK}`;
      }
      out.push(<path key={key} className="pedal" d={d} />);
    }
    return out;
  }

  steps.forEach((s, i) => {
    const step = first + i, parts: ReactElement[] = [];
    for (const r of layout.rests) {
      if (r.step === step && onPage(r.col)) {
        const y = bottoms[r.hand]! + restAt.get(r)!;
        parts.push(<g key={`rest${r.hand}${r.voice ?? 0}:${r.col}`} className={`hp h-${r.hand}${r.voice ? ` v${r.voice}` : ''}`}>{restMark(r.beats, mid(r.col), y)}</g>);
      }
    }
    for (const p of layout.parts) {
      if (p.step !== step) continue;
      const v = p.voice ?? 0;
      parts.push(<g key={`${p.hand}${v}:${p.col}`} className={`hp h-${p.hand}${v ? ` v${v}` : ''}`}>{drawPart(p.hand, v, step, inLine(s, p.hand, v), p.col, p.beats, p.tiedFrom)}</g>);
    }
    for (const h of hands) {
      const label = fingerLabel(h, step);
      if (label) parts.push(<g key={`lab${h}`} className={`hp h-${h}`}>{label}</g>);
    }
    if (labels === 'names') parts.push(<text key="lab" className={`lab${dx < 60 ? ' sm' : ''}`} x={mid(colOf(step))} y={20}>{s.label}</text>);
    out.push(<g key={i} className={`n ${status[i] ?? (i === current ? 'now' : '')}`}>{parts}</g>);
  });
  if (tupletMarks.length) out.push(<g key="tuplets" className="marks">{tupletMarks}</g>);
  out.push(...expressionMarks());

  return <svg className={`staff h-${hands.length === 1 ? hands[0] : 'R'}`} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={describeStaff({ steps: all, status: allStatus, current: allCurrent, signature, first, count, time, pickup, clefs, clefChanges, expression })}>{out}</svg>;
});
