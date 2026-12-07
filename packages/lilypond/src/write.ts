import type { LyEvent, LyMarks, LyMusic, LyNotice, LyPitch } from './read';

/**
 * Writing read LilyPond in the app's piece notation (`parsePart` in @ppt/curriculum): one hand's part, bar by bar.
 * Notes that cross a bar line are split and tied, slurs and ties that do not close are dropped, dynamics the app
 * does not judge are brought to the nearest it does, and everything changed is listed with its bar, for the piece's
 * notes on how it was set.
 */

export interface WrittenText {
  /** The part, bars separated by `|`. */
  notes: string;
  /** Its bars, each as text: for printing a few to a line. */
  bars: string[];
  /** What was left out or changed, by kind, with the bars: "ornaments left out: bars 3, 5". */
  changes: string[];
}

const EPS = 1e-9;
/** Lengths one note can be written as, longest first, and how the notation writes each. */
const WRITTEN: [number, string][] = [[4, '1'], [3, '2.'], [2, '2'], [1.5, '4.'], [1, '4'], [0.75, '8.'], [0.5, '8'], [0.25, '16']];
const NEAREST: Record<string, string> = { ppppp: 'p', pppp: 'p', ppp: 'p', pp: 'p', ff: 'f', fff: 'f', ffff: 'f', fp: 'f', sfp: 'f', sp: 'p', spp: 'p' };
const SFORZANDO = new Set(['sf', 'sff', 'sfz', 'fz', 'rfz']);
const JUDGED = new Set(['p', 'mp', 'mf', 'f']);

/** A length as written notes, longest first: 2.5 beats is a half tied to an eighth. */
function asWritten(beats: number): [number, string][] {
  const out: [number, string][] = [];
  let left = beats;
  while (left > EPS) {
    const w = WRITTEN.find(([b]) => b <= left + EPS);
    if (!w) throw new Error(`${beats} beats cannot be written in sixteenths`);
    out.push(w);
    left -= w[0];
  }
  return out;
}

export const pitchText = (p: LyPitch): string => 'CDEFGAB'[p.letter] + (p.alter > 0 ? '#'.repeat(p.alter) : 'b'.repeat(-p.alter)) + p.octave;

const samePitches = (a: LyPitch[], b: LyPitch[]): boolean => a.map(pitchText).join() === b.map(pitchText).join();

/** The bar a beat falls in, numbered as printed: an upbeat is bar 0. */
export function barAt(music: LyMusic, at: number): number {
  const bar = (music.time.top * 4) / music.time.bottom;
  if (music.pickup > EPS) return at < music.pickup - EPS ? 0 : Math.floor((at - music.pickup) / bar + EPS) + 1;
  return Math.floor(at / bar + EPS) + 1;
}

type ChangeKind = LyNotice['kind'] | 'tie' | 'slur' | 'dynamic' | 'sforzando' | 'short';
const KIND_TEXT: Record<ChangeKind, string> = {
  ornament: 'ornaments left out', 'grace note': 'grace notes left out', 'two voices': 'two voices played as one line',
  tuplet: 'tuplets (not writable here)', repeat: 'repeats played once', 'bar check': 'bar checks that failed',
  'time change': 'time changes left out', partial: 'a mid-piece upbeat that does not fit', 'unknown command': 'commands not read',
  tie: 'ties to a different note dropped', slur: 'slurs that did not close dropped', dynamic: 'dynamics brought to p, mp, mf or f',
  sforzando: 'sforzandos played as accents', short: 'notes shorter than a sixteenth played as sixteenths',
};

/** One hand's part in the app's notation, from its read music. */
export function writePart(music: LyMusic): WrittenText {
  const barLen = (music.time.top * 4) / music.time.bottom;
  const changes = new Map<string, Set<number>>();
  const change = (kind: ChangeKind, at: number): void => {
    const set = changes.get(kind) ?? new Set<number>();
    set.add(barAt(music, at));
    changes.set(kind, set);
  };
  for (const n of music.notices) change(n.kind, n.at);

  const events = tidyMarks(sixteenths(music, music.events.map((e) => ({ ...e, marks: { ...e.marks } })), change), change);

  // Bar lines: after the upbeat, then every bar.
  const lines: number[] = [];
  const end = events.length ? events[events.length - 1].at + events[events.length - 1].beats : 0;
  for (let at = music.pickup > EPS ? music.pickup : barLen; at < end - EPS; at += barLen) lines.push(at);

  const bars: string[][] = [[]];
  let length = 0, line = 0;
  const token = (ev: LyEvent, beats: number, text: string, first: boolean, tie: boolean): string => {
    let out = ev.pitches.length === 0 ? 'r' : ev.pitches.length === 1 ? pitchText(ev.pitches[0])
      : `<${[...ev.pitches].sort((a, b) => a.octave * 7 + a.letter - (b.octave * 7 + b.letter) || a.alter - b.alter).map((p) => pitchText(p) + (p.finger ? `-${p.finger}` : '')).join(' ')}>`;
    if (Math.abs(beats - length) > EPS) { out += `:${text}`; length = beats; }
    if (first && ev.pitches.length) out += marksText(ev.pitches.length === 1 ? { finger: ev.pitches[0].finger, ...ev.marks } : { ...ev.marks, finger: undefined });
    if (tie) out += '~';
    return out;
  };
  for (const ev of events) {
    // Cut at each bar line it crosses, then into lengths that can be written.
    let at = ev.at, first = true;
    const stop = ev.at + ev.beats;
    while (at < stop - EPS) {
      while (line < lines.length && lines[line] <= at + EPS) { bars.push([]); line++; }
      const cut = Math.min(stop, lines[line] ?? Infinity);
      const parts = asWritten(cut - at);
      for (const [k, [beats, text]] of parts.entries()) {
        const last = cut >= stop - EPS && k === parts.length - 1;
        bars[bars.length - 1].push(token(ev, beats, text, first, ev.pitches.length > 0 && (!last || !!ev.tie)));
        first = false;
      }
      at = cut;
    }
  }
  const barTexts = bars.filter((b) => b.length).map((b) => b.join(' '));
  return {
    notes: barTexts.map((b) => `${b} |`).join(' '),
    bars: barTexts,
    changes: [...changes].map(([kind, set]) => `${KIND_TEXT[kind as ChangeKind]}: ${[...set].sort((a, b) => a - b).map((b) => (b ? `bar ${b}` : 'the upbeat')).join(', ')}`),
  };
}

function marksText(m: LyMarks): string {
  let out = m.finger ? `-${m.finger}` : '';
  if (m.staccato) out += '-.';
  if (m.accent) out += '->';
  if (m.slurStart) out += '(';
  if (m.slurEnd) out += ')';
  if (m.dynamic) out += `\\${m.dynamic}`;
  if (m.hairpinStart) out += m.hairpinStart === 'cresc' ? '\\<' : '\\>';
  if (m.hairpinEnd) out += '\\!';
  return out;
}

/**
 * Notes shorter than a sixteenth (a trill's written-out ending, `b8. a32 b`) played as sixteenths, the note before
 * them shortened to make room: `b8 a16 b`.
 */
function sixteenths(music: LyMusic, events: LyEvent[], change: (kind: ChangeKind, at: number) => void): LyEvent[] {
  for (let k = 0; k < events.length; k++) {
    if (events[k].beats >= 0.25 - EPS || k === 0) continue;
    let j = k;
    while (j < events.length && events[j].beats < 0.25 - EPS) j++;
    const run = events.slice(k, j), short = 0.25 * run.length - run.reduce((a, e) => a + e.beats, 0), before = events[k - 1];
    if (before.beats - short < 0.25 - EPS) throw new Error(`Bar ${barAt(music, before.at)}: notes shorter than a sixteenth, with no room before them`);
    before.beats -= short;
    for (const [i, e] of run.entries()) { e.at = before.at + before.beats + 0.25 * i; e.beats = 0.25; }
    change('short', before.at);
    k = j - 1;
  }
  return events;
}

/** Ties to the same notes only, slurs that open and close, hairpins closed, dynamics the app judges. */
function tidyMarks(events: LyEvent[], change: (kind: ChangeKind, at: number) => void): LyEvent[] {
  let slur: LyEvent | null = null, pin = false;
  const notes = events.filter((e) => e.pitches.length);
  for (const [k, e] of events.entries()) {
    if (e.tie) {
      const next = events[k + 1];
      if (!next || !next.pitches.length || !samePitches(next.pitches, e.pitches)) { delete e.tie; change('tie', e.at); }
    }
    const m = e.marks;
    if (m.dynamic && !JUDGED.has(m.dynamic)) {
      if (SFORZANDO.has(m.dynamic)) { m.accent = true; change('sforzando', e.at); delete m.dynamic; }
      else { m.dynamic = NEAREST[m.dynamic] ?? 'mf'; change('dynamic', e.at); }
    }
    if (m.slurStart && m.slurEnd) { delete m.slurStart; delete m.slurEnd; change('slur', e.at); }
    if (m.slurEnd) {
      if (slur) slur = null;
      else { delete m.slurEnd; change('slur', e.at); }
    }
    if (m.slurStart) {
      if (slur) { delete slur.marks.slurStart; change('slur', slur.at); }
      slur = e;
    }
    if (m.hairpinEnd && !pin) delete m.hairpinEnd;
    if (m.hairpinEnd || m.dynamic) pin = false;
    if (m.hairpinStart) {
      if (pin) { const prev = notes[notes.indexOf(e) - 1]; if (prev) prev.marks.hairpinEnd = true; }
      pin = true;
    }
  }
  if (slur) { delete slur.marks.slurStart; change('slur', slur.at); }
  if (pin && notes.length) notes[notes.length - 1].marks.hairpinEnd = true;
  return events;
}
