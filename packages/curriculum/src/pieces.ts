import { type Clef, type ClefChange, type Dynamic, type Expression, type Ornament, type PedalMark, type Step, type TimeSignature, type Voice, type VoiceNote, barBeats, beatStarts, isTriplet, parseTime, stepsFromVoices } from '@ppt/exercise-engine';
import type { Finger, Hand } from '@ppt/fingering';
import { type SpelledPitch, midiOf, noteName, parseNote, pitchName, staffStep } from '@ppt/theory';

/**
 * Pieces: real music to learn, opened as a reward when a stage's test is passed. Each hand's part is written in a
 * small text notation (`parsePart`), read into notes with their fingers, then into an exercise like any drill's, so
 * Practice plays it with the staff, the waterfall, tempo, part loops and progress as they are.
 */

/** Where a piece's notes come from, and on what terms. */
export interface PieceSource {
  /** The edition the notes were taken from, or how the tune was set. */
  from: string;
  url?: string;
  /**
   * Public domain, or Creative Commons Attribution (the credit is shown with the piece). One piece, the Moonlight
   * Sonata's first movement, is CC BY-SA, by the owner's leave: it is kept in a file of its own, under that licence.
   */
  licence: 'Public domain' | 'CC BY 3.0' | 'CC BY 4.0' | 'CC BY-SA 2.5';
  /** Who to credit, for a Creative Commons edition. */
  credit?: string;
}

/** Where a Creative Commons licence's terms are, to link with its credit; none for the public domain. */
export const LICENCE_URLS: Partial<Record<PieceSource['licence'], string>> = {
  'CC BY 3.0': 'https://creativecommons.org/licenses/by/3.0/',
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 2.5': 'https://creativecommons.org/licenses/by-sa/2.5/',
};

/** One hand's part, in `parsePart`'s notation, and the note under its thumb at the start. */
export interface PiecePart {
  thumb: string;
  notes: string;
}

export interface Piece {
  id: string;
  title: string;
  /** Who wrote it: a composer, or "Traditional". */
  composer: string;
  /** How it was set for the app, when it was: "theme, with a left hand added". Said beside the composer. */
  arranged?: string;
  /** The stage whose test opens it. */
  stage: number;
  /** Its key note, as drills name keys ("A" with `mode: 'minor'` is A minor). */
  key: string;
  mode: 'major' | 'minor';
  /** Its time signature: "4/4", "3/4", "6/8". */
  time: string;
  /** An upbeat before the first bar line, its length as LilyPond's `\partial` writes it: "4" a quarter, "8" an eighth. */
  pickup?: string;
  /** The tempo to work up to, in quarter beats a minute. */
  bpm: number;
  parts: Partial<Record<Hand, PiecePart>>;
  /** A hand's clef when its edition does not write it in the usual one: a left hand written high, in the treble clef. */
  clefs?: Partial<Record<Hand, Clef>>;
  /** Offered hands together too. False for a tune written out for each hand alone. */
  together: boolean;
  /** Drills whose skills it puts to use. */
  uses: string[];
  source: PieceSource;
  /** What to listen for, or how to go about it. */
  about?: string;
  /** How a real piece is played here differently from its edition, each said plainly: "the ornaments are left out". */
  changes?: string[];
  /**
   * For a piece wider than the smallest keyboard the app is made for (49 keys): bars of a hand played otherwise, in
   * its notation, so it fits. Played only on a keyboard with fewer keys than the piece spans as written; said with
   * the piece (`smallerText`).
   */
  smaller?: Partial<Record<Hand, Record<number, string>>>;
}

/** How one written note or chord is to be played. */
export interface NoteMarks {
  dynamic?: Dynamic;
  slurStart?: boolean;
  slurEnd?: boolean;
  staccato?: boolean;
  accent?: boolean;
  hairpinStart?: 'cresc' | 'dim';
  hairpinEnd?: boolean;
  /** An ornament on it: shown, never judged. */
  ornament?: Ornament;
  /** Grace notes before it, quick (an acciaccatura, `slash`, crushed in): shown, never judged. */
  grace?: { notes: SpelledPitch[]; slash?: boolean };
  /** The sustain pedal as it sounds: pressed (Ped.), let up (✱), or let up and pressed again (✱ Ped.). */
  pedal?: PedalMark;
}

/** A note or chord of one hand's part, as written. */
export interface WrittenNote {
  /** When it starts and how long it is written, in quarter beats from the start (a tied note as one). */
  at: number;
  beats: number;
  /** A tied note's written notes, their lengths in order: `E4:8.~ E4:4` is [0.75, 1]. */
  tied?: number[];
  /** Its bar as printed: 1 for the first whole bar, 0 for an upbeat before it. */
  bar: number;
  /** Low to high. */
  notes: { pitch: SpelledPitch; midi: number; finger: Finger }[];
  marks: NoteMarks;
  /** Which voice it is in, where the hand plays two at once: 1 the upper, 2 the lower. */
  voice?: Voice;
}

export interface WrittenPart {
  notes: WrittenNote[];
  /** Where its staff changes clef, in order: from the note at `at` (or the first after it) on. */
  clefs?: { at: number; clef: Clef }[];
  /** Its length in quarter beats. */
  beats: number;
}

const EPS = 1e-9;
/**
 * Positions in beats are kept on a grid of 1/192 beat, which every length the notation writes falls on (a sixth of a
 * beat in a triplet, a dotted eighth), so thirds added up over a long piece land exactly where whole beats do.
 */
const snap = (beats: number): number => Math.round(beats * 192) / 192;
/** LilyPond's lengths: 1 a whole note, 4 a quarter, 16 a sixteenth; a dot after it adds half. */
const LENGTH: Record<string, number> = { 1: 4, 2: 2, 4: 1, 8: 0.5, 16: 0.25 };
/**
 * A token: `<<` or `>>` (two voices); a chord in angle brackets with what follows it, or anything up to a space; either
 * after grace notes in braces.
 */
const TOKEN = /<<|>>|(?:\{[^{}]*\})?(?:<[^<>]*>\S*|\S+)/g;
/** Grace notes in braces before a note: `{Bb4}`, `{F4 G4}`, and `{/Bb4}` for an acciaccatura (a slashed grace note). */
const GRACE = /^\{(\/?)([^{}]*)\}/;
const GRACE_NOTE = /^([A-G](?:##|#|bb|b)?)(\d)$/;
const HEAD = /^(<[^>]*>|[A-G](?:##|#|bb|b)?\d|r)(?::(16|1|2|4|8)(\.|t)?)?(.*)$/;
const LENGTH_TEXT = /^(16|1|2|4|8)(\.?)$/;
const PITCH = /^([A-G](?:##|#|bb|b)?)(\d)(?:-([1-5]))?$/;
const SUFFIX = /^(?:-[1-5]|-\.|->|~|\(|\)|\\(?:sustainOn|sustainOff|trill|prall|mordent|turn|pp|ff|mp|mf|p|f|<|>|!))/;
const ORNAMENT_MARKS = new Set<string>(['trill', 'prall', 'mordent', 'turn']);
const DYNAMICS: Dynamic[] = ['p', 'mp', 'mf', 'f'];

/** A length in LilyPond's numbers ("4", "8.") in quarter beats. Sixteenths are the shortest; a dotted one is too short. */
export function lengthOf(text: string): number {
  const m = LENGTH_TEXT.exec(text);
  if (!m || (m[1] === '16' && m[2])) throw new Error(`Not a length the staff writes: ${text}`);
  return LENGTH[m[1]] * (m[2] ? 1.5 : 1);
}

/** A piece's upbeat in quarter beats, 0 if it starts on a bar line. */
export const pickupOf = (p: Piece): number => (p.pickup ? lengthOf(p.pickup) : 0);

function pitchOf(name: string, octave: string): SpelledPitch {
  return { ...parseNote(name), octave: Number(octave) };
}

/**
 * One hand's part from its notation: notes and chords in order, separated by spaces, with `|` at each bar line
 * (checked against `barLength`, in quarter beats). A note is its name and octave, `C4` (middle C), `F#3`, `Bb4`;
 * then, all optional, `:` and its length as LilyPond writes it (`:4` a quarter, `:8.` a dotted eighth, `:8t` an
 * eighth of a triplet, a third of a beat; kept until the next length is given), `-` and a finger (`-3`), and its
 * marks: `-.` staccato, `->` accented, `(` and `)` to start and end a slur, `~` tied to the next note, `\p` `\mp`
 * `\mf` `\f`, and `\<` `\>` to start a crescendo or diminuendo, which ends at `\!` or the next dynamic. A chord is its notes in angle brackets, each with its own
 * finger: `<C3-5 E3-3 G3-1>:2`. A rest is `r`, with its length.
 *
 * Ornaments, shown and never judged: `\trill`, `\prall` (a short trill), `\mordent` and `\turn` after a note, and
 * grace notes in braces before it, pitches only: `{Bb4}A4:2`, `{F4 G4}A4`, and `{/Bb4}` for an acciaccatura.
 *
 * The sustain pedal, as LilyPond writes it, on the note it moves with: `\sustainOn` pressed as the note sounds,
 * `\sustainOff` let up, and both (`\sustainOff\sustainOn`) let up and pressed again: a change, legato pedalling.
 *
 * A clef change, as LilyPond writes it, before the note it comes at: `\clef treble` or `\clef bass`. It changes only
 * how the hand's staff is drawn from that note on (`WrittenPart.clefs`).
 *
 * Two voices in one hand, each with its own rhythm, are written `<< upper // lower >>`, as LilyPond writes
 * `<< { } \\ { } >>`: the upper voice (stems up), then the lower (stems down), each with its own rests, the same
 * length and the same bar lines. A tie cannot cross into or out of them. Fingers follow one hand position: the lower
 * voice starts from the position the upper started from, and after them the position is the upper voice's.
 *
 * Triplets (`:4t`, `:8t`, `:16t`: three in the time of two) come in groups that fill a beat or half a beat:
 * `A4:8t B4 C5 D5:4`. A rest can take a note's place (`r:8t B4 C5`), and a note can be tied on to the next group
 * (`A4:8t B4 C5~ C5 B4 A4`).
 *
 * With an upbeat (`pickup` beats), the first bar line comes after it, and the last bar may be short by as much, as
 * printed music does.
 *
 * Fingers follow the hand's position, set by the note under its thumb (`thumb`, then each given finger): the
 * right hand's fingers count up from the thumb by letter names, the left hand's down. A note outside the position
 * must give its finger, which moves the position to it. Throws, naming the bar, on anything it cannot read.
 */
export function parsePart(text: string, hand: Hand, thumb: string, barLength: number, pickup = 0): WrittenPart {
  const t = PITCH.exec(thumb);
  if (!t) throw new Error(`Not a note for the thumb: ${thumb}`);
  let thumbStep = staffStep(pitchOf(t[1], t[2]));
  // `bar` is the bar's number as printed: an upbeat is bar 0.
  let at = 0, length = 1, bar = pickup > 0 ? 0 : 1, barStart = 0, tied = false;
  // Where an unfinished triplet started, if one has.
  let triplet: number | null = null;
  // Two voices: which one is being read (0 outside them), where they started, and where the upper one ended.
  let voice: 0 | Voice = 0;
  let started = { at, bar, barStart, thumbStep }, upperEnd = started;
  const out: WrittenNote[] = [];
  const clefs: { at: number; clef: Clef }[] = [];
  const where = (): string => `${hand === 'R' ? 'Right' : 'Left'} hand, ${bar ? `bar ${bar}` : 'the upbeat'}${voice ? `, ${voice === 1 ? 'upper' : 'lower'} voice` : ''}`;
  const barLong = (): number => (bar === 0 ? pickup : barLength);
  const fingerAt = (step: number): number => (hand === 'R' ? 1 + step - thumbStep : 1 + thumbStep - step);
  const moveTo = (step: number, finger: number): void => { thumbStep = hand === 'R' ? step - (finger - 1) : step + (finger - 1); };
  // On past a note or rest: a triplet starts at its first, and ends when its group fills a whole number of half beats.
  const advance = (inTriplet: boolean): void => {
    if (inTriplet) triplet ??= at;
    at = snap(at + length);
    if (triplet != null && Math.abs(2 * (at - triplet) - Math.round(2 * (at - triplet))) < EPS) triplet = null;
  };

  const tokens = text.match(TOKEN) ?? [];
  // The last bar: whole, or with an upbeat, short by the upbeat's length.
  const lastBarOk = (inBar: number): boolean =>
    Math.abs(inBar - barLong()) < EPS || (pickup > 0 && bar > 0 && Math.abs(inBar - (barLength - pickup)) < EPS);
  for (const [k, token] of tokens.entries()) {
    if (token === '\\clef') continue;
    if (tokens[k - 1] === '\\clef') {
      if (token !== 'treble' && token !== 'bass') throw new Error(`${where()}: "${token}" is not a clef the staff draws (treble or bass)`);
      if (tied) throw new Error(`${where()}: a clef change inside a tie`);
      clefs.push({ at, clef: token });
      continue;
    }
    if (triplet != null && (token === '<<' || token === '//' || token === '>>' || token === '|')) {
      throw new Error(`${where()}: a triplet that does not fill a beat or half a beat`);
    }
    if (token === '<<' || token === '//' || token === '>>') {
      if (tied) throw new Error(`${where()}: a tie cannot run into or out of two voices`);
      if (token === '<<') {
        if (voice) throw new Error(`${where()}: two voices inside two voices`);
        voice = 1;
        started = { at, bar, barStart, thumbStep };
      } else if (token === '//') {
        if (voice !== 1) throw new Error(`${where()}: "//" outside << >>`);
        upperEnd = { at, bar, barStart, thumbStep };
        ({ at, bar, barStart, thumbStep } = started);
        voice = 2;
      } else {
        if (voice !== 2) throw new Error(`${where()}: ">>" without "<<" and "//"`);
        if (Math.abs(at - upperEnd.at) > EPS || bar !== upperEnd.bar) {
          throw new Error(`${where()}: the voices are of different lengths (upper ${upperEnd.at - started.at} beats, lower ${at - started.at})`);
        }
        thumbStep = upperEnd.thumbStep;
        voice = 0;
      }
      continue;
    }
    if (token === '|') {
      const inBar = at - barStart;
      if (k === tokens.length - 1 ? !lastBarOk(inBar) : Math.abs(inBar - barLong()) > EPS) throw new Error(`${where()}: ${inBar} beats, not ${barLong()}`);
      bar++;
      barStart = at;
      continue;
    }
    // Grace notes before it, in braces: their pitches only (no fingers, lengths or marks), shown and never played.
    const g = GRACE.exec(token);
    let grace: NoteMarks['grace'];
    if (g) {
      const notes = g[2].trim().split(/\s+/).filter(Boolean).map((item) => {
        const p = GRACE_NOTE.exec(item);
        if (!p) throw new Error(`${where()}: cannot read the grace note "${item}"`);
        return pitchOf(p[1], p[2]);
      });
      if (!notes.length) throw new Error(`${where()}: grace-note braces with no notes`);
      grace = { notes, ...(g[1] ? { slash: true } : {}) };
    }
    const m = HEAD.exec(g ? token.slice(g[0].length) : token);
    if (!m) throw new Error(`${where()}: cannot read "${token}"`);
    const [, head, len, mod] = m;
    let rest = m[4];
    if (len) {
      if (len === '16' && mod === '.') throw new Error(`${where()}: a dotted sixteenth is shorter than the staff writes`);
      if (mod === 't' && LENGTH[len] > 1) throw new Error(`${where()}: only quarters, eighths and sixteenths are written as triplets`);
      length = LENGTH[len] * (mod === '.' ? 1.5 : mod === 't' ? 2 / 3 : 1);
    }
    const inTriplet = isTriplet(length);
    if (triplet != null && !inTriplet) throw new Error(`${where()}: a triplet that does not fill a beat or half a beat`);
    let finger: number | undefined, tie = false;
    const marks: NoteMarks = {};
    while (rest) {
      const s = SUFFIX.exec(rest);
      if (!s) throw new Error(`${where()}: cannot read "${rest}" in "${token}"`);
      const x = s[0];
      if (/^-[1-5]$/.test(x)) finger = Number(x[1]);
      else if (x === '-.') marks.staccato = true;
      else if (x === '->') marks.accent = true;
      else if (x === '~') tie = true;
      else if (x === '(') marks.slurStart = true;
      else if (x === ')') marks.slurEnd = true;
      else if (x === '\\<') marks.hairpinStart = 'cresc';
      else if (x === '\\>') marks.hairpinStart = 'dim';
      else if (x === '\\!') marks.hairpinEnd = true;
      else if (x === '\\sustainOn' || x === '\\sustainOff') {
        const mark: PedalMark = x === '\\sustainOn' ? 'down' : 'up';
        marks.pedal = marks.pedal && marks.pedal !== mark ? 'change' : mark;
      }
      else if (ORNAMENT_MARKS.has(x.slice(1))) marks.ornament = x.slice(1) as Ornament;
      else {
        const d = x.slice(1) as Dynamic;
        if (!DYNAMICS.includes(d)) throw new Error(`${where()}: ${x} is not a dynamic the app judges (p, mp, mf, f)`);
        marks.dynamic = d;
      }
      rest = rest.slice(x.length);
    }
    if (grace) {
      if (head === 'r') throw new Error(`${where()}: grace notes before a rest`);
      if (tied) throw new Error(`${where()}: grace notes before the second half of a tie`);
      marks.grace = grace;
    }
    if (marks.ornament && tied) throw new Error(`${where()}: an ornament on the second half of a tie`);
    if (marks.pedal && tied) throw new Error(`${where()}: the pedal on the second half of a tie`);
    if (head === 'r') {
      if (tied) throw new Error(`${where()}: a tie runs into a rest`);
      if (finger || tie || Object.keys(marks).length) throw new Error(`${where()}: a rest takes no finger or marks`);
      advance(inTriplet);
      continue;
    }

    const items = head.startsWith('<') ? head.slice(1, -1).trim().split(/\s+/) : [head + (finger ? `-${finger}` : '')];
    if (head.startsWith('<') && finger) throw new Error(`${where()}: give each note of a chord its own finger`);
    const read = items.map((item) => {
      const p = PITCH.exec(item);
      if (!p) throw new Error(`${where()}: cannot read the note "${item}"`);
      const pitch = pitchOf(p[1], p[2]);
      return { pitch, midi: midiOf(pitch, pitch.octave), step: staffStep(pitch), given: p[3] ? Number(p[3]) : undefined };
    }).sort((a, b) => a.midi - b.midi);
    // The position moves to a given finger: the thumb's, if one is given, else the first given.
    const anchor = read.find((r) => r.given === 1) ?? read.find((r) => r.given);
    if (anchor) moveTo(anchor.step, anchor.given!);
    const notes = read.map((r) => {
      const f = r.given ?? fingerAt(r.step);
      if (f < 1 || f > 5) throw new Error(`${where()}: ${pitchName(r.pitch)} is outside the hand's position; give it a finger`);
      return { pitch: r.pitch, midi: r.midi, finger: f as Finger };
    });
    const fingers = notes.map((n) => n.finger);
    if (fingers.some((f, i) => i > 0 && (hand === 'R' ? f <= fingers[i - 1] : f >= fingers[i - 1]))) {
      throw new Error(`${where()}: the fingers of ${items.join(' ')} do not run ${hand === 'R' ? 'up' : 'down'} with the notes`);
    }

    if (tied) {
      const prev = out[out.length - 1];
      if (prev.notes.map((n) => n.midi).join() !== notes.map((n) => n.midi).join()) throw new Error(`${where()}: a tie joins different notes`);
      prev.tied = [...(prev.tied ?? [prev.beats]), length];
      prev.beats = snap(prev.beats + length);
    } else {
      out.push({ at, beats: length, bar, notes, marks, ...(voice ? { voice } : {}) });
    }
    tied = tie;
    advance(inTriplet);
  }
  if (triplet != null) throw new Error(`${where()}: a triplet that does not fill a beat or half a beat`);
  if (tied) throw new Error(`${where()}: the last note is tied to nothing`);
  if (voice) throw new Error(`${where()}: two voices with no ">>"`);
  if (tokens[tokens.length - 1] === '\\clef') throw new Error(`${where()}: "\\clef" with no clef after it`);
  out.sort((a, b) => a.at - b.at);
  clefs.sort((a, b) => a.at - b.at);
  const inBar = at - barStart;
  if (inBar > EPS && !lastBarOk(inBar)) throw new Error(`${where()}: the last bar has ${inBar} beats, not ${barLong()}`);
  return { notes: out, beats: at, ...(clefs.length ? { clefs } : {}) };
}

/** The hands a piece is offered in: each part alone, then together. */
export const pieceHands = (p: Piece): ('L' | 'R' | 'B')[] =>
  [...(['R', 'L'] as const).filter((h) => p.parts[h]), ...(p.together ? ['B' as const] : [])];

/**
 * A part's text with some of its bars put in place of the bars of those numbers (bar 0 the upbeat, if it has one).
 * Bars inside two voices that cross a bar line cannot be put in one at a time.
 */
export function withBars(text: string, bars: Record<number, string>, pickup = 0): string {
  const tokens = text.match(TOKEN) ?? [];
  const out: string[] = [];
  let bar = pickup > 0 ? 0 : 1, depth = 0, inside = 0, seg: string[] = [];
  const done = new Set<number>();
  const close = (): void => {
    if (bars[bar] != null) {
      if (inside) throw new Error(`Bar ${bar} is inside two voices that cross a bar line`);
      out.push(bars[bar]);
      done.add(bar);
    } else out.push(seg.join(' '));
    bar += 1 + inside;
    seg = [];
    inside = 0;
  };
  for (const t of tokens) {
    if (t === '<<') depth++;
    if (t === '>>') depth--;
    if (t === '|' && !depth) { close(); out.push('|'); continue; }
    if (t === '|' && depth && !seg.includes('//')) inside++;      // a bar line inside the upper voice
    seg.push(t);
  }
  if (seg.length) close();
  const missing = Object.keys(bars).map(Number).filter((b) => !done.has(b));
  if (missing.length) throw new Error(`No bar ${missing.join(', ')} to put in`);
  return out.join(' ');
}

const read = new Map<Piece, Partial<Record<Hand, WrittenPart>>>(), fitted = new Map<Piece, Partial<Record<Hand, WrittenPart>>>();
/** A piece's parts, read once: as written, or with its bars for a smaller keyboard put in (`smaller`). */
export function writtenParts(p: Piece, small = false): Partial<Record<Hand, WrittenPart>> {
  const cache = small ? fitted : read;
  let parts = cache.get(p);
  if (!parts) {
    const bar = barBeats(parseTime(p.time));
    const pickup = pickupOf(p);
    parts = Object.fromEntries((Object.entries(p.parts) as [Hand, PiecePart][]).map(([h, part]) => {
      const text = small && p.smaller?.[h] ? withBars(part.notes, p.smaller[h]!, pickup) : part.notes;
      return [h, parsePart(text, h, part.thumb, bar, pickup)];
    }));
    cache.set(p, parts);
  }
  return parts;
}

/** Keys on the smallest keyboard the app is made for. */
export const SMALL_KEYS = 49;
/** Keys on the keyboard a piece's widest part as written may need: 61, five octaves. */
export const LARGE_KEYS = 61;

/**
 * The keys a keyboard needs to play these parts: from the C at or below the lowest note to the C at or above the
 * highest. Keyboards of 25, 37, 49 and 61 keys run from C to C and their octave buttons move them by octaves, so
 * A1 to A5, 49 keys apart, needs 61: no 49-key keyboard has both.
 */
const keysOf = (parts: Partial<Record<Hand, WrittenPart>>): number => {
  const midis = (Object.values(parts) as WrittenPart[]).flatMap((w) => w.notes.flatMap((n) => n.notes.map((x) => x.midi)));
  return midis.length ? Math.ceil(Math.max(...midis) / 12) * 12 - Math.floor(Math.min(...midis) / 12) * 12 + 1 : 0;
};
/** How many keys a piece needs as written, on a keyboard that runs from C to C (`keysOf`). */
export const pieceKeys = (p: Piece): number => keysOf(writtenParts(p));

/** Whether a piece is played with its bars for a smaller keyboard on a keyboard of `keys` keys: fewer than it spans. */
export const playedSmaller = (p: Piece, keys: number): boolean => !!p.smaller && pieceKeys(p) > keys;

/** Bars as a list, three or more in a row as a range: "bars 2–4, 7 and 9", "bar 12". */
function barList(bars: number[]): string {
  const runs: number[][] = [];
  for (const b of bars) {
    const run = runs[runs.length - 1];
    if (run && b === run[run.length - 1] + 1) run.push(b);
    else runs.push([b]);
  }
  const items = runs.flatMap((r) => (r.length >= 3 ? [`${r[0]}–${r[r.length - 1]}`] : r.map(String)));
  const word = bars.length > 1 ? 'bars' : 'bar';
  return `${word} ${items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0]}`;
}

/**
 * What a smaller keyboard changes, in words, or null: "On a keyboard of fewer than 61 keys, the left hand plays bars
 * 28 and 38 an octave higher." Each bar moved by whole octaves is said so, or its lowest or highest notes alone ("bars
 * 18 and 22 with their lowest notes an octave higher"), or played without its lowest notes, the rest as written;
 * any other change is "differently". A bar that changes only a note tied on from the bar before goes as that bar does.
 */
export function smallerText(p: Piece): string | null {
  if (!p.smaller) return null;
  const as = writtenParts(p), small = writtenParts(p, true);
  const said = (['R', 'L'] as Hand[]).flatMap((h) => {
    const bars = Object.keys(p.smaller?.[h] ?? {}).map(Number).sort((a, b) => a - b);
    if (!bars.length) return [];
    /**
     * How a bar is moved, if it is the same notes, of the same lengths, some or all moved by the same whole octaves:
     * all of them, or only its lowest or highest. As text, to compare bars by.
     */
    const shift = (b: number): string | null => {
      const notes = (w: WrittenPart) => w.notes.filter((n) => n.bar === b).flatMap((n) => n.notes.map((m) => ({ at: n.at, beats: n.beats, midi: m.midi })))
        .sort((p, q) => p.at - q.at || p.midi - q.midi);
      const x = notes(as[h]!), y = notes(small[h]!);
      // Some notes left out, each below every one kept, and the rest as written.
      const same = (n: typeof x[number], m: typeof x[number]): boolean => Math.abs(n.at - m.at) < EPS && Math.abs(n.beats - m.beats) < EPS && n.midi === m.midi;
      if (y.length && y.length < x.length && y.every((n) => x.some((m) => same(n, m)))) {
        const gone = x.filter((m) => !y.some((n) => same(n, m)));
        return gone.length === x.length - y.length && Math.max(...gone.map((n) => n.midi)) < Math.min(...y.map((n) => n.midi)) ? 'without their lowest notes' : null;
      }
      if (x.length !== y.length || x.some((n, k) => y[k].at !== n.at || y[k].beats !== n.beats || (y[k].midi - n.midi) % 12 !== 0)) return null;
      const moved = x.map((n, k) => y[k].midi - n.midi), d = moved.find((m) => m !== 0) ?? 0;
      // No note struck in it changed: only a note tied on from the bar before, said with that bar.
      if (!d) return '';
      if (moved.some((m) => m !== 0 && m !== d)) return null;
      const octaves = `${Math.abs(d) === 12 ? 'an octave' : `${Math.abs(d / 12)} octaves`} ${d > 0 ? 'higher' : 'lower'}`;
      if (moved.every((m) => m === d)) return octaves;
      const kept = x.filter((_, k) => !moved[k]).map((n) => n.midi), shifted = x.filter((_, k) => moved[k]).map((n) => n.midi);
      if (Math.max(...shifted) < Math.min(...kept)) return `with their lowest notes ${octaves}`;
      if (Math.min(...shifted) > Math.max(...kept)) return `with their highest notes ${octaves}`;
      return null;
    };
    const kinds = new Set(bars.map(shift).filter((k) => k !== ''));
    const how = kinds.size !== 1 || [...kinds][0] == null ? 'differently' : [...kinds][0]!.replace('their', bars.length > 1 ? 'their' : 'its');
    return [`the ${h === 'R' ? 'right' : 'left'} hand plays ${barList(bars)} ${how}`];
  });
  return `On a keyboard of fewer than ${pieceKeys(p)} keys, ${said.join(', and ')}.`;
}

/**
 * Keys an ornament or grace notes may add to a written note, never counted wrong (`Step.spare`): a trill's or short
 * trill's note above (a semitone or a tone), a mordent's below, a turn's both, with the written notes struck again;
 * grace notes as written.
 */
export function spareKeys(n: WrittenNote): number[] {
  const { ornament, grace } = n.marks, out = new Set<number>();
  if (ornament) {
    const up = ornament !== 'mordent', down = ornament === 'mordent' || ornament === 'turn';
    for (const x of n.notes) {
      out.add(x.midi);
      if (up) { out.add(x.midi + 1); out.add(x.midi + 2); }
      if (down) { out.add(x.midi - 1); out.add(x.midi - 2); }
    }
  }
  for (const p of grace?.notes ?? []) out.add(midiOf(p, p.octave));
  return [...out].sort((a, b) => a - b);
}

const ORNAMENT_NAMES: Record<Ornament | 'grace', [string, string]> = {
  trill: ['a trill', 'trills'], prall: ['a short trill', 'short trills'], mordent: ['a mordent', 'mordents'], turn: ['a turn', 'turns'],
  grace: ['a grace note', 'grace notes'],
};

/**
 * A piece's ornaments in words, or null if it has none: "Its ornaments (4 mordents, a short trill and a grace note) are
 * shown on the staff but not checked: play them, or only the notes they decorate."
 */
export function ornamentText(p: Piece): string | null {
  const count = new Map<Ornament | 'grace', number>();
  for (const w of Object.values(writtenParts(p)) as WrittenPart[]) {
    for (const n of w.notes) {
      if (n.marks.ornament) count.set(n.marks.ornament, (count.get(n.marks.ornament) ?? 0) + 1);
      if (n.marks.grace) count.set('grace', (count.get('grace') ?? 0) + n.marks.grace.notes.length);
    }
  }
  if (!count.size) return null;
  const kinds = (['trill', 'prall', 'mordent', 'turn', 'grace'] as const).filter((k) => count.has(k));
  const list = kinds.map((k) => (count.get(k) === 1 ? ORNAMENT_NAMES[k][0] : `${count.get(k)} ${ORNAMENT_NAMES[k][1]}`));
  const words = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}` : list[0];
  const one = list.length === 1 && count.get(kinds[0]) === 1;
  return `${one ? 'Its ornament' : 'Its ornaments'} (${words}) ${one ? 'is' : 'are'} shown on the staff but not checked: play ${one ? 'it' : 'them'}, or only the notes ${one ? 'it decorates' : 'they decorate'}.`;
}

/** One hand's part as a voice: each note or chord a step to play, labelled with its names and its bar. */
export function partVoice(part: WrittenPart, hand: Hand): VoiceNote[] {
  return part.notes.map((n) => {
    const spare = spareKeys(n);
    return {
      at: n.at,
      beats: n.beats,
      step: {
        expect: n.notes.map((x) => ({ midi: x.midi, hand, finger: x.finger, spelling: x.pitch, ...(n.voice ? { voice: n.voice } : {}), ...(n.tied ? { tied: n.tied } : {}) })),
        dur: n.beats,
        label: n.notes.map((x) => noteName(x.pitch)).join(' '),
        detail: n.bar ? `Bar ${n.bar}` : 'Upbeat',
        ...(spare.length ? { spare } : {}),
      },
    };
  });
}

/**
 * The marks of the hands played, by step: slurs, staccato, accents, hairpins, ornaments and grace notes of each hand as written. The
 * dynamics are the piece's, from whichever hand they are written in, each from the step sounding when it comes.
 * The pedal goes with the hand it is written in (the left, as a rule): it is played with that hand, alone or with the
 * other, and not with the other hand alone, as a teacher has the pedal added to the left hand first.
 * `from`: the beat the steps start at, when the hands played start after a rest.
 */
export function partsExpression(parts: Partial<Record<Hand, WrittenPart>>, played: Hand[], steps: Step[], from = 0): Expression | undefined {
  const stepAt = stepFinder(steps, from);
  const e: Expression = { dynamics: [], slurs: [], staccato: [], hairpins: [], accents: [] };
  const pedal = new Map<number, PedalMark>();
  for (const [hand, part] of Object.entries(parts) as [Hand, WrittenPart][]) {
    for (const n of part.notes) {
      const step = stepAt(n.at);
      if (n.marks.dynamic && !e.dynamics.some((d) => d.step === step)) e.dynamics.push({ step, mark: n.marks.dynamic });
    }
    if (!played.includes(hand)) continue;
    for (const n of part.notes) if (n.marks.pedal) pedal.set(stepAt(n.at), bothPedal(pedal.get(stepAt(n.at)), n.marks.pedal));
    // A slur is in one voice: each voice's own, opened and closed.
    const slurs = new Map<number, number>();
    let pin: { from: number; kind: 'cresc' | 'dim' } | null = null;
    for (const n of part.notes) {
      const step = stepAt(n.at), m = n.marks, line = { hand, ...(n.voice ? { voice: n.voice } : {}) };
      if (pin && (m.hairpinEnd || m.dynamic)) { e.hairpins.push({ hand, from: pin.from, to: step, kind: pin.kind }); pin = null; }
      if (m.hairpinStart) pin = { from: step, kind: m.hairpinStart };
      if (m.slurStart) slurs.set(n.voice ?? 0, step);
      const from = slurs.get(n.voice ?? 0);
      if (m.slurEnd && from != null) { e.slurs.push({ ...line, from, to: step }); slurs.delete(n.voice ?? 0); }
      if (m.staccato) e.staccato.push({ ...line, step });
      if (m.accent) e.accents.push({ ...line, step });
      if (m.ornament) (e.ornaments ??= []).push({ ...line, step, kind: m.ornament });
      if (m.grace) (e.graces ??= []).push({ ...line, step, notes: m.grace.notes, ...(m.grace.slash ? { slash: true } : {}) });
    }
  }
  e.dynamics.sort((a, b) => a.step - b.step);
  if (pedal.size) e.pedal = [...pedal].map(([step, mark]) => ({ step, mark })).sort((a, b) => a.step - b.step);
  return Object.values(e).some((list) => list?.length) ? e : undefined;
}

/** The step sounding at a beat of the piece, for steps that start at its beat `from`. */
function stepFinder(steps: Step[], from: number): (t: number) => number {
  const starts = beatStarts(steps.map((s) => s.dur));
  return (t) => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= t - from + EPS) i++; return i; };
}

/** Where the hands played change clef, by step: each change at the hand's first note at or after it. */
export function partsClefs(parts: Partial<Record<Hand, WrittenPart>>, played: Hand[], steps: Step[], from = 0): ClefChange[] {
  const stepAt = stepFinder(steps, from);
  return played.flatMap((hand) => (parts[hand]?.clefs ?? []).flatMap(({ at, clef }) => {
    const note = parts[hand]!.notes.find((n) => n.at > at - EPS);
    return note ? [{ hand, step: stepAt(note.at), clef }] : [];
  })).sort((a, b) => a.step - b.step);
}

/** Two pedal marks at one time, as one: the same mark, or a change. */
const bothPedal = (a: PedalMark | undefined, b: PedalMark): PedalMark => (!a || a === b ? b : 'change');

/** A piece played with one hand or both: the exercise's steps, marks, time signature and upbeat. */
export interface PieceMusic {
  steps: Step[];
  expression?: Expression;
  time: TimeSignature;
  /** Beats before the first bar line. */
  pickup: number;
  /** Where a hand's staff changes clef. */
  clefChanges?: ClefChange[];
}

/**
 * A piece's music for a hand, or both, on a keyboard of `keys` keys (its bars for a smaller keyboard on one too
 * small for it as written). A hand alone may come in after a rest (a left hand under an upbeat): its music starts
 * with its first note, and the upbeat is counted from there, so the bar lines stay where they are.
 */
export function pieceMusic(p: Piece, hand: 'R' | 'L' | 'B', keys = SMALL_KEYS): PieceMusic {
  const parts = writtenParts(p, playedSmaller(p, keys)), played: Hand[] = hand === 'B' ? ['R', 'L'] : [hand];
  const voices = played.flatMap((h) => (parts[h] ? [partVoice(parts[h], h)] : []));
  const from = Math.min(...voices.flat().map((n) => n.at));
  const steps = stepsFromVoices(voices.map((v) => v.map((n) => ({ ...n, at: n.at - from }))), Math.max(...played.map((h) => parts[h]?.beats ?? 0)) - from);
  const time = parseTime(p.time), meter = barBeats(time);
  const expression = partsExpression(parts, played, steps, from), clefChanges = partsClefs(parts, played, steps, from);
  return {
    steps, time, pickup: (((pickupOf(p) - from) % meter) + meter) % meter,
    ...(expression ? { expression } : {}), ...(clefChanges.length ? { clefChanges } : {}),
  };
}

/**
 * What is wrong with a piece, if anything: parts it cannot read, parts of different lengths or of part bars, hands
 * together with a part missing or both hands on one key at once, more keys than 49 (or than 61 as written, with bars
 * for a smaller keyboard to play instead), slurs or hairpins left open, the pedal pressed while down or let up while
 * up, and a Creative Commons source with no one to credit.
 * A piece with bars for a smaller keyboard is checked both ways.
 */
export function pieceProblems(p: Piece): string[] {
  const problems = partsProblems(p, false);
  if (p.smaller) problems.push(...partsProblems(p, true).map((x) => `for ${SMALL_KEYS} keys: ${x}`));
  if (p.source.licence !== 'Public domain' && !(p.source.credit && p.source.url)) problems.push('a Creative Commons source needs a credit and a link');
  return problems;
}

function partsProblems(p: Piece, small: boolean): string[] {
  const problems: string[] = [];
  let parts: Partial<Record<Hand, WrittenPart>>;
  try { parts = writtenParts(p, small); } catch (err) { return [(err as Error).message]; }
  const all = Object.values(parts) as WrittenPart[];
  if (!all.length) problems.push('no parts');
  if (all.some((w) => Math.abs(w.beats - all[0].beats) > EPS)) problems.push('the parts are of different lengths');
  if (p.together && !(parts.R && parts.L)) problems.push('hands together needs both parts');
  const most = p.smaller && !small ? LARGE_KEYS : SMALL_KEYS;
  if (keysOf(parts) > most) problems.push(`it needs ${keysOf(parts)} keys, more than ${most}`);
  if (p.together && parts.R && parts.L) {
    for (const r of parts.R.notes) for (const l of parts.L.notes) {
      const overlap = r.at < l.at + l.beats - EPS && l.at < r.at + r.beats - EPS;
      const shared = r.notes.find((x) => l.notes.some((y) => y.midi === x.midi));
      if (overlap && shared) problems.push(`both hands on ${pitchName(shared.pitch)} in ${r.bar ? `bar ${r.bar}` : 'the upbeat'}`);
    }
  }
  for (const [hand, w] of Object.entries(parts) as [Hand, WrittenPart][]) {
    const slurs = new Set<number>();
    let pin = false;
    for (const n of w.notes) {
      if (n.marks.slurStart && n.marks.slurEnd) problems.push(`${hand}: a slur starts and ends on one note in bar ${n.bar}`);
      if (n.marks.slurStart) slurs.add(n.voice ?? 0);
      if (n.marks.slurEnd) slurs.delete(n.voice ?? 0);
      if (n.marks.hairpinEnd || n.marks.dynamic) pin = false;
      if (n.marks.hairpinStart) pin = true;
    }
    if (slurs.size) problems.push(`${hand}: a slur is never closed`);
    if (pin) problems.push(`${hand}: a hairpin is never closed`);
    // A hand's two voices share a key only as printed music shares a notehead between them: struck together, by one
    // finger. One voice cannot strike a key the other holds.
    const voiced = w.notes.filter((n) => n.voice === 1);
    for (const a of voiced) for (const b of w.notes.filter((n) => n.voice === 2)) {
      if (!(a.at < b.at + b.beats - EPS && b.at < a.at + a.beats - EPS)) continue;
      for (const x of a.notes) {
        const y = b.notes.find((m) => m.midi === x.midi);
        if (!y) continue;
        if (Math.abs(a.at - b.at) > EPS) problems.push(`${hand}: one voice plays ${pitchName(x.pitch)} while the other holds it, in bar ${(a.at > b.at ? a : b).bar}`);
        else if (x.finger !== y.finger) problems.push(`${hand}: the voices share ${pitchName(x.pitch)} in bar ${a.bar} with different fingers`);
      }
    }
  }
  problems.push(...pedalProblems(all.flatMap((w) => w.notes)));
  return problems;
}

/**
 * The pedal marks in order, whichever hand has them: pressed only while up, let up or changed only while down. It may
 * be down at the end: held to the last note's end.
 */
function pedalProblems(notes: WrittenNote[]): string[] {
  const marks = new Map<number, { mark: PedalMark; bar: number }>();
  for (const n of notes) if (n.marks.pedal) marks.set(n.at, { mark: bothPedal(marks.get(n.at)?.mark, n.marks.pedal), bar: n.bar });
  const problems: string[] = [];
  let down = false;
  for (const [, { mark, bar }] of [...marks].sort((a, b) => a[0] - b[0])) {
    const where = bar ? `bar ${bar}` : 'the upbeat';
    if (mark === 'down' && down) problems.push(`the pedal is pressed in ${where} while it is down`);
    if (mark !== 'down' && !down) problems.push(`the pedal is ${mark === 'up' ? 'let up' : 'changed'} in ${where} while it is up`);
    down = mark !== 'up';
  }
  return problems;
}
