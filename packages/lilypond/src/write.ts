import type { LyEvent, LyMarks, LyMusic, LyNotice, LyPitch } from './read';

/**
 * Writing read LilyPond in the app's piece notation (`parsePart` in @ppt/curriculum): one hand's part, bar by bar.
 * Notes that cross a bar line are split and tied, slurs and ties that do not close are dropped, dynamics the app
 * does not judge are brought to the nearest it does, and everything changed is listed with its bar, for the piece's
 * notes on how it was set. Two voices in the hand are written `<< upper // lower >>`; ornaments after their note
 * (`\trill`), grace notes in braces before it (`{Bb4}A4:2`, `{/Bb4}` slashed), a clef change before it (`\clef treble E4`).
 */

export interface WrittenText {
  /** The part, bars separated by `|`. */
  notes: string;
  /** Its bars, each as text: for printing a few to a line. Two voices across a bar line stay in one. */
  bars: string[];
  /** What was left out or changed, by kind, with the bars: "ornaments left out: bars 3, 5". */
  changes: string[];
}

const EPS = 1e-9;
/** Lengths one note can be written as, longest first, and how the notation writes each. */
const WRITTEN: [number, string][] = [[4, '1'], [3, '2.'], [2, '2'], [1.5, '4.'], [1, '4'], [0.75, '8.'], [0.5, '8'], [0.25, '16']];
/** A triplet's notes (three in the time of two), and how the notation writes each. */
const TRIPLETS: [number, string][] = [[2 / 3, '4t'], [1 / 3, '8t'], [1 / 6, '16t']];
const tripletOf = (beats: number): [number, string] | undefined => TRIPLETS.find(([b]) => Math.abs(b - beats) < 1e-6);
const NEAREST: Record<string, string> = { ppppp: 'p', pppp: 'p', ppp: 'p', pp: 'p', ff: 'f', fff: 'f', ffff: 'f', fp: 'f', sfp: 'f', sp: 'p', spp: 'p' };
const SFORZANDO = new Set(['sf', 'sff', 'sfz', 'fz', 'rfz']);
const JUDGED = new Set(['p', 'mp', 'mf', 'f']);

/** A length as written notes, longest first: 2.5 beats is a half tied to an eighth. A triplet's note is one. */
function asWritten(beats: number): [number, string][] {
  const t = tripletOf(beats);
  if (t) return [t];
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
  ornament: 'ornaments other than trills, mordents and turns left out', 'grace note': 'grace notes with no note after them, or in chords, left out', voices: 'more than two voices played as one line',
  tuplet: 'tuplets other than triplets (not writable here)', repeat: 'repeats played once', 'bar check': 'bar checks that failed',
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
  const end = Math.max(0, ...events.map((e) => e.at + e.beats));
  for (let at = music.pickup > EPS ? music.pickup : barLen; at < end - EPS; at += barLen) lines.push(at);

  let length = 0;
  const token = (ev: LyEvent, beats: number, text: string, first: boolean, tie: boolean): string => {
    const graces = first && ev.graces ? `{${ev.graces.slash ? '/' : ''}${ev.graces.pitches.map(pitchText).join(' ')}}` : '';
    let out = (first && ev.clef ? `\\clef ${ev.clef} ` : '') + graces + (ev.pitches.length === 0 ? 'r' : ev.pitches.length === 1 ? pitchText(ev.pitches[0])
      : `<${[...ev.pitches].sort((a, b) => a.octave * 7 + a.letter - (b.octave * 7 + b.letter) || a.alter - b.alter).map((p) => pitchText(p) + (p.finger ? `-${p.finger}` : '')).join(' ')}>`);
    if (Math.abs(beats - length) > EPS) { out += `:${text}`; length = beats; }
    if (first && ev.pitches.length) out += marksText(ev.pitches.length === 1 ? { finger: ev.pitches[0].finger, ...ev.marks } : { ...ev.marks, finger: undefined });
    if (tie) out += '~';
    return out;
  };
  /**
   * One line of events (the hand's, or one of its voices') as tokens, with `|` at each bar line it passes from `line`,
   * the first bar line not yet written: each event cut at the bar lines it crosses, then into lengths that can be
   * written. Returns the next bar line not written.
   */
  const write = (evs: LyEvent[], out: string[], line: number): number => {
    for (const ev of evs) {
      let at = ev.at, first = true;
      const stop = ev.at + ev.beats;
      while (at < stop - EPS) {
        for (; line < lines.length && lines[line] <= at + EPS; line++) if (out.length && out[out.length - 1] !== '|') out.push('|');
        const cut = Math.min(stop, lines[line] ?? Infinity);
        const parts = asWritten(cut - at);
        for (const [k, [beats, text]] of parts.entries()) {
          const last = cut >= stop - EPS && k === parts.length - 1;
          out.push(token(ev, beats, text, first, ev.pitches.length > 0 && (!last || !!ev.tie)));
          first = false;
        }
        at = cut;
      }
    }
    return line;
  };
  const tokens: string[] = [];
  let line = 0;
  for (let k = 0; k < events.length;) {
    if (!events[k].voice) { line = write([events[k]], tokens, line); k++; continue; }
    // Two voices: written a stretch at a time, between bar lines nothing goes on over (`voiceStretches`).
    let j = k;
    while (j < events.length && events[j].voice) j++;
    for (const both of voiceStretches(events.slice(k, j), lines)) {
      const from = Math.min(...both.map((e) => e.at)), to = Math.max(...both.map((e) => e.at + e.beats));
      for (; line < lines.length && lines[line] <= from + EPS; line++) if (tokens.length && tokens[tokens.length - 1] !== '|') tokens.push('|');
      const [upper, lower] = ([1, 2] as const).map((v) => both.filter((e) => e.voice === v));
      // A voice with nothing to play in the stretch (only rests no edition prints) leaves the other written alone.
      const silent = (v: LyEvent[]): boolean => v.every((e) => e.unprinted);
      const alone = silent(upper) ? lower : silent(lower) ? upper : null;
      if (alone) { write(alone.map(({ voice: _, ...e }) => e), tokens, line); continue; }
      // Each voice, and what comes after them, starts with its length written, for whoever reads it.
      tokens.push('<<');
      length = 0;
      write(upper, tokens, line);
      tokens.push('//');
      length = 0;
      write(lower, tokens, line);
      tokens.push('>>');
      length = 0;
      while (line < lines.length && lines[line] < to - EPS) line++;
    }
    k = j;
  }
  // Bars: split at the bar lines outside two voices.
  const barTexts: string[] = [];
  let bar: string[] = [], depth = 0;
  for (const t of tokens) {
    depth += t === '<<' ? 1 : t === '>>' ? -1 : 0;
    if (t === '|' && !depth) { barTexts.push(bar.join(' ')); bar = []; } else bar.push(t);
  }
  if (bar.length) barTexts.push(bar.join(' '));
  return {
    notes: barTexts.map((b) => `${b} |`).join(' '),
    bars: barTexts,
    changes: [...changes].map(([kind, set]) => `${KIND_TEXT[kind as ChangeKind]}: ${[...set].sort((a, b) => a - b).map((b) => (b ? `bar ${b}` : 'the upbeat')).join(', ')}`),
  };
}

/**
 * Two voices' events (the upper's, then the lower's) cut at each bar line that no note, tie or slur of either goes on
 * over, so each stretch can be written on its own.
 */
export function voiceStretches(both: LyEvent[], lines: number[]): LyEvent[][] {
  const over = (line: number): boolean => ([1, 2] as const).some((v) => {
    let slur = false;
    for (const e of both.filter((x) => x.voice === v)) {
      if (e.at >= line - EPS) break;
      if (e.marks.slurEnd) slur = false;
      if (e.marks.slurStart) slur = true;
      if (e.at + e.beats > line + EPS || (e.tie && Math.abs(e.at + e.beats - line) < EPS)) return true;
    }
    return slur;
  });
  const from = Math.min(...both.map((e) => e.at)), to = Math.max(...both.map((e) => e.at + e.beats));
  const cuts = [...lines.filter((l) => l > from + EPS && l < to - EPS && !over(l)), Infinity];
  const out: LyEvent[][] = [];
  let start = -Infinity;
  for (const cut of cuts) {
    const part = both.filter((e) => e.at >= start - EPS && e.at < cut - EPS);
    if (part.length) out.push(part);
    start = cut;
  }
  return out;
}

function marksText(m: LyMarks): string {
  let out = m.finger ? `-${m.finger}` : '';
  if (m.staccato) out += '-.';
  if (m.accent) out += '->';
  if (m.ornament) out += `\\${m.ornament}`;
  if (m.slurStart) out += '(';
  if (m.slurEnd) out += ')';
  if (m.dynamic) out += `\\${m.dynamic}`;
  if (m.hairpinStart) out += m.hairpinStart === 'cresc' ? '\\<' : '\\>';
  if (m.hairpinEnd) out += '\\!';
  if (m.pedal) out += { down: '\\sustainOn', up: '\\sustainOff', change: '\\sustainOff\\sustainOn' }[m.pedal];
  return out;
}

/**
 * Notes shorter than a sixteenth (a trill's written-out ending, `b8. a32 b`) played as sixteenths, the note before
 * them shortened to make room: `b8 a16 b`.
 */
function sixteenths(music: LyMusic, events: LyEvent[], change: (kind: ChangeKind, at: number) => void): LyEvent[] {
  for (let k = 0; k < events.length; k++) {
    const tooShort = (e: LyEvent): boolean => e.beats < 0.25 - EPS && !tripletOf(e.beats);
    if (!tooShort(events[k]) || k === 0) continue;
    let j = k;
    while (j < events.length && tooShort(events[j])) j++;
    const run = events.slice(k, j), short = 0.25 * run.length - run.reduce((a, e) => a + e.beats, 0), before = events[k - 1];
    if (before.voice !== events[k].voice || before.beats - short < 0.25 - EPS) throw new Error(`Bar ${barAt(music, before.at)}: notes shorter than a sixteenth, with no room before them`);
    before.beats -= short;
    for (const [i, e] of run.entries()) { e.at = before.at + before.beats + 0.25 * i; e.beats = 0.25; }
    change('short', before.at);
    k = j - 1;
  }
  return events;
}

/**
 * Ties to the same notes in the same voice only (never into or out of two voices), slurs that open and close in one
 * voice, hairpins closed, dynamics the app judges.
 */
function tidyMarks(events: LyEvent[], change: (kind: ChangeKind, at: number) => void): LyEvent[] {
  const slurs = new Map<number, LyEvent>();
  let pin = false;
  const notes = events.filter((e) => e.pitches.length);
  for (const [k, e] of events.entries()) {
    if (e.tie) {
      const next = events[k + 1];
      if (!next || !next.pitches.length || next.voice !== e.voice || !samePitches(next.pitches, e.pitches)) { delete e.tie; change('tie', e.at); }
    }
    const m = e.marks;
    if (m.dynamic && !JUDGED.has(m.dynamic)) {
      if (SFORZANDO.has(m.dynamic)) { m.accent = true; change('sforzando', e.at); delete m.dynamic; }
      else { m.dynamic = NEAREST[m.dynamic] ?? 'mf'; change('dynamic', e.at); }
    }
    const v = e.voice ?? 0, open = slurs.get(v);
    if (m.slurStart && m.slurEnd) { delete m.slurStart; delete m.slurEnd; change('slur', e.at); }
    if (m.slurEnd) {
      if (open) slurs.delete(v);
      else { delete m.slurEnd; change('slur', e.at); }
    }
    if (m.slurStart) {
      if (slurs.get(v)) { delete slurs.get(v)!.marks.slurStart; change('slur', slurs.get(v)!.at); }
      slurs.set(v, e);
    }
    if (m.hairpinEnd && !pin) delete m.hairpinEnd;
    if (m.hairpinEnd || m.dynamic) pin = false;
    if (m.hairpinStart) {
      if (pin) { const prev = notes[notes.indexOf(e) - 1]; if (prev) prev.marks.hairpinEnd = true; }
      pin = true;
    }
  }
  for (const s of slurs.values()) { delete s.marks.slurStart; change('slur', s.at); }
  if (pin && notes.length) notes[notes.length - 1].marks.hairpinEnd = true;
  return events;
}
