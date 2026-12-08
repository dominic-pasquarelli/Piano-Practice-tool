/**
 * Reading the LilyPond that public-domain editions are typeset in (the Mutopia Project's .ly files), as far as a
 * piece for this app needs: one staff's music, read into timed notes, chords and rests with their marks, ornaments
 * and grace notes. What it cannot keep (grace notes it cannot place, ornaments other than trills, mordents and turns,
 * a hand's third voice, repeats) is noted, with where, so a person can check the result against the printed page.
 *
 * Covered: `\relative` (with or without a start note) and absolute pitches; Dutch note names (`fis`, `bes`, `es`), and
 * English and German ones when the file says so; lengths with dots, carried on; chords `< >` and `q`; rests `r`, spacers `s`, bar rests `R`; ties, slurs,
 * staccato, accents, fingering, dynamics and hairpins; the sustain pedal, also from a line of marks only (`\new Dynamics`);
 * `\transpose`; `\partial`; `\repeat` (played through once, or unfolded); `\grace` and its kin, put before the note
 * after them; `\trill`, `\prall`, `\mordent` and `\turn`; `<< >>` voices; tuplets, scaled; `\clef` changes (treble and
 * bass), kept on the note after them; and commands that only change how the page looks.
 */

/** A note as written: its letter (0 is C), sharps (+) or flats (-), and octave (middle C is in octave 4). */
export interface LyPitch {
  letter: number;
  alter: number;
  octave: number;
  finger?: number;
}

export interface LyMarks {
  staccato?: boolean;
  accent?: boolean;
  slurStart?: boolean;
  slurEnd?: boolean;
  /** As written: p, mf, ff, sfz… */
  dynamic?: string;
  hairpinStart?: 'cresc' | 'dim';
  hairpinEnd?: boolean;
  finger?: number;
  /** A trill, a short trill (`\prall`), a mordent or a turn. */
  ornament?: LyOrnament;
  /** The sustain pedal: `\sustainOn` (down), `\sustainOff` (up), or both on one note (a change). */
  pedal?: 'down' | 'up' | 'change';
}

export type LyOrnament = 'trill' | 'prall' | 'mordent' | 'turn';

/** A note, chord or rest (no pitches), at a time in quarter beats. Grace notes take no time. */
export interface LyEvent {
  at: number;
  beats: number;
  pitches: LyPitch[];
  marks: LyMarks;
  tie?: boolean;
  spacer?: boolean;
  /** A grace note, as read; put before the note after it (`graces`) once the music is read. */
  grace?: boolean;
  /** A grace note written slashed (`\acciaccatura`, `\slashedGrace`). */
  slash?: boolean;
  /** Grace notes before it, one note each; `slash` when there is one and it is slashed. */
  graces?: { pitches: LyPitch[]; slash?: boolean };
  /** In two voices of one hand, each with its own rhythm: 1 the upper, 2 the lower. A passage's events are together, the upper voice's first. */
  voice?: 1 | 2;
  /** A rest no edition prints: one of two voices where it has nothing to play (a spacer, or no music at all). */
  unprinted?: boolean;
  /** The staff changes to this clef just before it (`\clef`, after the staff's first note). */
  clef?: LyClef;
}

/** The clefs the app draws. */
export type LyClef = 'treble' | 'bass';

/** Something not kept as written, and the beat where it happened. */
export interface LyNotice {
  kind: 'ornament' | 'grace note' | 'voices' | 'tuplet' | 'repeat' | 'bar check' | 'time change' | 'partial' | 'unknown command';
  at: number;
  what?: string;
}

export interface LyMusic {
  time: { top: number; bottom: number };
  /** Quarter beats before the first bar line. */
  pickup: number;
  /** "G major", from the first `\key`. */
  key?: string;
  events: LyEvent[];
  notices: LyNotice[];
}

const EPS = 1e-9;
const LETTERS = 'cdefgab';
/**
 * Note names, as a file's `\language` says: Dutch, LilyPond's default (`fis`, `bes`, `es`); English (`fs`, `bf`); or German,
 * Dutch but with `h` for B and `b` for B flat.
 */
export type LyLanguage = 'nederlands' | 'english' | 'deutsch';
interface Names { re: RegExp; spell: (m: RegExpMatchArray) => { letter: number; alter: number } }
/** Names that are a letter and a suffix that sharpens or flattens it. */
const suffixed = (re: RegExp, alter: Record<string, number>): Names => ({ re, spell: (m) => ({ letter: LETTERS.indexOf(m[1]), alter: alter[m[2] ?? ''] ?? 0 }) });
const DUTCH: Record<string, number> = { isis: 2, is: 1, es: -1, s: -1, eses: -2, ases: -2 };
const NAMES: Record<LyLanguage, Names> = {
  nederlands: suffixed(/^([a-g])(isis|eses|ases|is|es|s)?(?![a-zA-Z])([',]*)[!?]?/, DUTCH),
  english: suffixed(
    /^([a-g])(-sharpsharp|-flatflat|-sharp|-flat|sharpsharp|flatflat|ss|x|ff|s|f)?(?![a-zA-Z])([',]*)[!?]?/,
    { '-sharpsharp': 2, '-flatflat': -2, '-sharp': 1, '-flat': -1, sharpsharp: 2, flatflat: -2, ss: 2, x: 2, ff: -2, s: 1, f: -1 },
  ),
  deutsch: {
    re: /^([a-h])(isis|eses|ases|is|es|s)?(?![a-zA-Z])([',]*)[!?]?/,
    spell: (m) => m[1] === 'h' || m[1] === 'b'
      ? { letter: 6, alter: (m[1] === 'b' ? -1 : 0) + (DUTCH[m[2] ?? ''] ?? 0) }
      : { letter: LETTERS.indexOf(m[1]), alter: DUTCH[m[2] ?? ''] ?? 0 },
  },
};
const DURATION = /^(\d+)(\.*)(?:\*(\d+)(?:\/(\d+))?)?/;
const DYNAMICS = new Set(['ppppp', 'pppp', 'ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'ffff', 'fp', 'sf', 'sff', 'sfz', 'sfp', 'fz', 'rfz', 'sp', 'spp']);
/** Ornaments kept, as the app writes them: a trill with a wavy line is a trill. */
const SHOWN: Record<string, LyOrnament> = { trill: 'trill', startTrillSpan: 'trill', prall: 'prall', mordent: 'mordent', turn: 'turn' };
/** Ornaments left out, and noted. */
const ORNAMENTS = new Set(['reverseturn', 'prallprall', 'prallmordent', 'upprall', 'downprall', 'upmordent',
  'downmordent', 'lineprall', 'pralldown', 'prallup', 'arpeggio']);
/** Clefs by their LilyPond names, an octave mark (`treble_8`) set aside: it changes the page, not the notes. */
const CLEFS: Record<string, LyClef> = { treble: 'treble', violin: 'treble', G: 'treble', G2: 'treble', bass: 'bass', F: 'bass' };
const ARTICULATIONS: Record<string, keyof LyMarks | null> = {
  staccato: 'staccato', staccatissimo: 'staccato', accent: 'accent', marcato: 'accent', tenuto: null, portato: null, fermata: null,
};
/** Commands that change how the page looks, not what is played: no argument, nothing to do. */
const QUIET = /^(?:stem|tie|slur|dynamic|phrasingSlur|tuplet|dots|voice)(?:Up|Down|Neutral)$|^(?:voice(?:One|Two|Three|Four)|oneVoice|break|pageBreak|noBreak|noPageBreak|noBeam|autoBeamOff|autoBeamOn|default|startGroup|stopGroup|cadenzaOff|bar|sostenutoOn|sostenutoOff|unaCorda|treCorde|shiftOn|shiftOff|showStaffSwitch|hideStaffSwitch|harmonic|laissezVibrer|repeatTie|pointAndClickOff|compressFullBarRests|expandFullBarRests|mergeDifferentlyHeadedOn|mergeDifferentlyDottedOn|clefPosition|major|minor|ionian|dorian|phrygian|lydian|mixolydian|aeolian|locrian)$/;

class Scanner {
  i = 0;
  constructor(readonly s: string) {}

  /** Skips spaces and comments; true while there is more to read. */
  space(): boolean {
    for (;;) {
      const m = /^(?:\s+|%\{[\s\S]*?%\}|%[^\n]*)/.exec(this.s.slice(this.i));
      if (!m) return this.i < this.s.length;
      this.i += m[0].length;
    }
  }

  take(re: RegExp): RegExpExecArray | null {
    this.space();
    const m = re.exec(this.s.slice(this.i));
    if (m) this.i += m[0].length;
    return m;
  }

  at(text: string): boolean {
    this.space();
    return this.s.startsWith(text, this.i);
  }

  here(): string {
    const line = this.s.slice(0, this.i).split('\n').length;
    return `line ${line}, at "${this.s.slice(this.i, this.i + 24).replace(/\s+/g, ' ')}"`;
  }

  /** A balanced group from an opening bracket, strings inside kept whole. */
  group(open: string, close: string): void {
    let depth = 0;
    do {
      const c = this.s[this.i++];
      if (c === undefined) throw new Error(`An unclosed ${open}`);
      if (c === '"') this.string(true);
      else if (c === open) depth++;
      else if (c === close) depth--;
    } while (depth > 0);
  }

  string(opened = false): void {
    if (!opened) { this.space(); this.i++; }
    while (this.i < this.s.length && this.s[this.i] !== '"') this.i += this.s[this.i] === '\\' ? 2 : 1;
    this.i++;
  }

  /** A Scheme value after `#`: a list, a string, or a word. */
  scheme(): void {
    this.space();
    this.i++;
    while ('\'`#$'.includes(this.s[this.i])) this.i++;
    if (this.s[this.i] === '(') this.group('(', ')');
    else if (this.s[this.i] === '"') { this.i++; this.string(true); }
    else this.i += /^[^\s{}()<>]*/.exec(this.s.slice(this.i))![0].length;
  }

  /** What a command takes: a markup, a string, a Scheme value, or a word or number. */
  value(): void {
    if (this.take(/^\\markup/)) this.markup();
    else if (this.at('"')) this.string();
    else if (this.at('#')) this.scheme();
    else this.take(/^[A-Za-z0-9.'-]+/);
  }

  /** A markup: commands and their Scheme values, then one braced group, string or word. */
  markup(): void {
    for (;;) {
      this.space();
      const c = this.s[this.i];
      if (c === '\\') this.take(/^\\[a-zA-Z-]+/);
      else if (c === '#') { const text = this.s[this.i + 1] === '"'; this.scheme(); if (text) return; }    // #"…" is the text itself
      else if (c === '{') return this.group('{', '}');
      else if (c === '"') return this.string();
      else { this.take(/^[^\s{}]+/); return; }
    }
  }
}

interface State {
  names: Names;
  /** The reference note in `\relative`, as a staff step (octave × 7 + letter); null when pitches are absolute. */
  ref: number | null;
  /** The length a note takes when none is written. */
  length: number;
  pos: number;
  /** Tuplets scale the lengths written inside them. */
  scale: number;
  /** Reading grace notes: `slash` for slashed ones. */
  grace: false | 'plain' | 'slash';
  events: LyEvent[];
  last?: LyEvent;
  lastNote?: LyEvent;
  lastChord?: LyPitch[];
  /** Marks written on a rest, for the note after it. */
  pending: LyMarks;
  music: LyMusic;
  /** Inside `\transpose`: how far every pitch moves, in letters and in half steps. */
  shift?: { letters: number; semitones: number };
  /** Each `\clef` read, where it comes: a staff's, whichever of its voices writes it (`placeClefs`). */
  clefs: { at: number; clef: LyClef }[];
}

const stepOf = (p: LyPitch): number => p.octave * 7 + p.letter;

/** A note's pitch: in `\relative`, the octave nearest the reference note (within a fourth), moved by `'` and `,`. */
function pitch(st: State, letter: number, alter: number, marks: string): LyPitch {
  const up = marks.split("'").length - 1, down = marks.split(',').length - 1;
  let step: number;
  if (st.ref === null) step = (3 + up - down) * 7 + letter;
  else {
    step = Math.round((st.ref - letter) / 7) * 7 + letter;
    if (step - st.ref > 3) step -= 7;
    if (st.ref - step > 3) step += 7;
    step += (up - down) * 7;
  }
  return { letter, alter, octave: Math.floor(step / 7) };
}

function readNote(sc: Scanner, st: State): LyPitch | null {
  const m = sc.take(st.names.re);
  if (!m) return null;
  const { letter, alter } = st.names.spell(m);
  const p = pitch(st, letter, alter, m[3]);
  if (st.ref !== null) st.ref = stepOf(p);
  return p;
}

function readLength(sc: Scanner, st: State): number {
  const m = sc.take(DURATION);
  if (!m) return st.length;
  const dots = m[2].length;
  const base = (4 / Number(m[1])) * (2 - 0.5 ** dots);
  st.length = base;
  return base * (m[3] ? Number(m[3]) / Number(m[4] ?? 1) : 1);
}

const notice = (st: State, kind: LyNotice['kind'], what?: string, at = st.pos): void => {
  st.music.notices.push({ kind, at, ...(what ? { what } : {}) });
};

/** Half steps above C of each letter, C to B. */
const NATURAL = [0, 2, 4, 5, 7, 9, 11];
const semitoneOf = (p: LyPitch): number => p.octave * 12 + NATURAL[p.letter] + p.alter;

/** A pitch moved by an interval, spelled by its letters: C moved up a major third is E, not F flat. */
function shifted(p: LyPitch, by: { letters: number; semitones: number }): LyPitch {
  const step = stepOf(p) + by.letters, letter = ((step % 7) + 7) % 7, octave = Math.floor(step / 7);
  const plain = { letter, alter: 0, octave };
  return { ...p, letter, octave, alter: semitoneOf(p) + by.semitones - semitoneOf(plain) };
}

function emit(st: State, written: LyPitch[], beats: number, spacer = false): void {
  const pitches = st.shift ? written.map((p) => shifted(p, st.shift!)) : written;
  if (st.grace) {
    st.last = { at: st.pos, beats: 0, pitches, marks: {}, grace: true, ...(st.grace === 'slash' ? { slash: true } : {}) };
    st.events.push(st.last);
    return;
  }
  const ev: LyEvent = { at: st.pos, beats: beats * st.scale, pitches, marks: {}, ...(spacer ? { spacer } : {}) };
  if (pitches.length) {
    Object.assign(ev.marks, st.pending);
    st.pending = {};
    st.lastNote = ev;
  }
  st.events.push(ev);
  st.last = ev;
  st.pos += ev.beats;
}

/**
 * A mark written after a note: on a rest, a dynamic or the pedal waits for the next note and a hairpin's end goes back
 * to the last; on a spacer it is kept there, at its time, for the note it comes to (`spacerMarks`), as a line of marks
 * only (`\new Dynamics`) writes them. Two pedal marks on one note (up, then down again) are a change.
 */
function mark<K extends keyof LyMarks>(st: State, key: K, value: LyMarks[K]): void {
  const ev = st.last;
  if (!ev || ev.grace) return;
  if (ev.spacer) { addMark(ev.marks, key, value); return; }
  if (key === 'pedal') {
    const on = ev.pitches.length ? ev.marks : st.pending, was = on.pedal;
    on.pedal = was && was !== value ? 'change' : (value as LyMarks['pedal']);
    return;
  }
  if (!ev.pitches.length) {
    if (key === 'dynamic' || key === 'hairpinStart') st.pending[key] = value;
    else if (key === 'hairpinEnd' && st.lastNote) st.lastNote.marks.hairpinEnd = true;
    return;
  }
  ev.marks[key] = value;
}

/** A mark added to a note's: a second pedal mark, up after down or down after up, makes a change. */
function addMark<K extends keyof LyMarks>(marks: LyMarks, key: K, value: LyMarks[K]): void {
  if (key === 'pedal' && marks.pedal && marks.pedal !== value) marks.pedal = 'change';
  else marks[key] = value;
}

/**
 * Marks written on spacers moved to the first note at or after them: in `events`, a voice's own; or, for `others`,
 * the notes of the voices beside a line of marks only. Marks with no note after them stay where they are.
 */
function spacerMarks(events: LyEvent[], others: LyEvent[] = events): void {
  const notes = others.filter((e) => e.pitches.length && !e.grace).sort((a, b) => a.at - b.at);
  for (const s of events) {
    if (!s.spacer || !Object.keys(s.marks).length) continue;
    const to = notes.find((n) => n.at > s.at - EPS);
    if (!to) continue;
    for (const [k, v] of Object.entries(s.marks) as [keyof LyMarks, never][]) addMark(to.marks, k, v);
    s.marks = {};
  }
}

function command(sc: Scanner, st: State, name: string): void {
  if (DYNAMICS.has(name)) return mark(st, 'dynamic', name);
  if (name in ARTICULATIONS) {
    const key = ARTICULATIONS[name];
    if (key) mark(st, key, true as never);
    return;
  }
  if (name in SHOWN) {
    if (st.grace || !st.last?.pitches.length) notice(st, 'ornament', name, st.last?.at ?? st.pos);
    else mark(st, 'ornament', SHOWN[name]);
    return;
  }
  if (ORNAMENTS.has(name)) { if (!st.grace) notice(st, 'ornament', name, st.last?.at ?? st.pos); return; }    // on the note before it
  if (name === 'stopTrillSpan') return;
  if (name === 'sustainOn' || name === 'sustainOff') return mark(st, 'pedal', name === 'sustainOn' ? 'down' : 'up');
  switch (name) {
    case '<': return mark(st, 'hairpinStart', 'cresc');
    case 'cresc': return mark(st, 'hairpinStart', 'cresc');
    case '>': case 'decresc': case 'dim': return mark(st, 'hairpinStart', 'dim');
    case '!': return mark(st, 'hairpinEnd', true);
    case '(': case ')': case '[': case ']': return;
    case 'relative': {
      st.ref = 3 * 7 + 3;                                                     // f: the first note is as written absolutely
      const p = sc.at('{') ? null : sc.take(st.names.re);
      if (p) {
        const up = p[3].split("'").length - 1, down = p[3].split(',').length - 1;
        st.ref = (3 + up - down) * 7 + st.names.spell(p).letter;
      }
      item(sc, st);
      return;
    }
    case 'absolute': st.ref = null; item(sc, st); return;
    case 'transpose': {
      // Two pitches, as written outside \relative: the music after them moves by the interval from the first to the second.
      const ref = st.ref;
      st.ref = null;
      const from = readNote(sc, st), to = readNote(sc, st);
      st.ref = ref;
      if (!from || !to) throw new Error(`\transpose without two pitches, ${sc.here()}`);
      const was = st.shift, by = { letters: stepOf(to) - stepOf(from), semitones: semitoneOf(to) - semitoneOf(from) };
      st.shift = was ? { letters: was.letters + by.letters, semitones: was.semitones + by.semitones } : by;
      item(sc, st);
      st.shift = was;
      return;
    }
    case 'clef': {
      const name = sc.take(/^"([^"]*)"/)?.[1] ?? sc.take(/^[a-zA-Z_^0-9-]+/)?.[0] ?? '';
      const clef = CLEFS[name.replace(/[_^]\d+$/, '')];
      if (!clef) notice(st, 'unknown command', `\\clef ${name}`);
      else if (!st.grace) st.clefs.push({ at: st.pos, clef });
      return;
    }
    case 'key': {
      const k = sc.take(st.names.re), mode = sc.take(/^\\([a-z]+)/);
      if (k && !st.music.key) {
        const { letter, alter } = st.names.spell(k);
        st.music.key = `${LETTERS[letter].toUpperCase()}${alter > 0 ? '♯' : alter < 0 ? '♭' : ''} ${mode?.[1] ?? 'major'}`;
      }
      return;
    }
    case 'time': {
      const t = sc.take(/^(\d+)\/(\d+)/);
      if (!t) throw new Error(`\\time without a fraction, ${sc.here()}`);
      const time = { top: Number(t[1]), bottom: Number(t[2]) };
      if (st.events.some((e) => !e.grace) && (time.top !== st.music.time.top || time.bottom !== st.music.time.bottom)) notice(st, 'time change', `${t[1]}/${t[2]}`);
      else st.music.time = time;
      return;
    }
    case 'partial': {
      const save = st.length, len = readLength(sc, st);
      st.length = save;
      if (st.pos < EPS) { st.music.pickup = len; return; }
      // An upbeat after a section that ends short, as a repeat's second half starts: the spacer that filled the
      // section's last bar out, if any, goes, and the bar lines carry on as before.
      const bar = (st.music.time.top * 4) / st.music.time.bottom, phase = st.music.pickup || bar;
      while (st.events.length && st.events[st.events.length - 1].spacer) st.pos -= st.events.pop()!.beats;
      const inBar = ((((st.pos - phase) % bar) + bar) % bar);
      if (Math.abs(inBar + len - bar) > EPS && !(Math.abs(inBar) < EPS && Math.abs(len - bar) < EPS)) notice(st, 'partial');
      return;
    }
    case 'repeat': {
      const kind = sc.at('"') ? (sc.string(), 'volta') : sc.take(/^[a-z]+/)?.[0] ?? 'volta';
      const times = Number(sc.take(/^\d+/)?.[0] ?? 2);
      if (kind === 'unfold') {
        const start = sc.i;
        for (let k = 0; k < times; k++) { sc.i = start; item(sc, st); }
        return;
      }
      item(sc, st);
      notice(st, 'repeat', undefined, Math.max(0, st.pos - 1e-6));              // at the repeat sign, in the section's last bar
      if (sc.at('\\alternative')) {
        sc.take(/^\\alternative/);
        if (!sc.at('{')) throw new Error(`\\alternative without a block, ${sc.here()}`);
        sc.i++;
        // Played once through, the last ending is the one that goes on; the others are read for their octaves.
        const keep = st.events, at = st.pos;
        let last: LyEvent[] = [];
        while (!sc.at('}')) {
          st.events = [];
          st.pos = at;
          item(sc, st);
          last = st.events;
        }
        sc.i++;
        st.events = keep;
        st.events.push(...last);
      }
      return;
    }
    case 'grace': case 'acciaccatura': case 'appoggiatura': case 'slashedGrace': {
      const was = st.grace;
      st.grace = name === 'acciaccatura' || name === 'slashedGrace' ? 'slash' : 'plain';
      item(sc, st);
      st.grace = was;
      return;
    }
    case 'afterGrace': {
      if (sc.at('#')) sc.scheme();
      sc.take(/^\d+\/\d+/);
      item(sc, st);
      const was = st.grace;
      st.grace = 'plain';
      item(sc, st);
      st.grace = was;
      return;
    }
    case 'times': case 'tuplet': {
      const f = sc.take(/^(\d+)\/(\d+)/);
      if (!f) throw new Error(`\\${name} without a fraction, ${sc.here()}`);
      if (name === 'tuplet') sc.take(DURATION);
      const was = st.scale, scale = name === 'times' ? Number(f[1]) / Number(f[2]) : Number(f[2]) / Number(f[1]);
      st.scale *= scale;
      if (Math.abs(scale - 2 / 3) > EPS) notice(st, 'tuplet', `${f[1]}/${f[2]}`);    // triplets are written as they are
      item(sc, st);
      st.scale = was;
      return;
    }
    case 'tupletSpan': if (!sc.take(/^\\default/)) sc.take(DURATION); return;
    case 'context': case 'new': {
      sc.take(/^[A-Za-z]+/);
      if (sc.take(/^=/)) { if (sc.at('"')) sc.string(); else sc.take(/^[A-Za-z]+/); }
      if (sc.take(/^\\with/)) { sc.space(); sc.group('{', '}'); }
      item(sc, st);
      return;
    }
    case 'override': case 'set': {
      sc.take(/^[^=]+=/);
      sc.space();
      if (sc.s[sc.i] === '#') sc.scheme();
      else if (sc.take(/^\\markup/)) sc.markup();
      else sc.take(/^\S+/);
      return;
    }
    case 'revert': case 'unset': sc.take(/^[A-Za-z.#'-]+/); return;
    case 'once': case 'temporary': return;
    case 'tempo': {
      if (sc.at('"')) sc.string();
      else if (sc.take(/^\\markup/)) sc.markup();
      sc.take(/^\d+\.*\s*=\s*\d+(?:\s*-\s*\d+)?/);
      return;
    }
    case 'mark': if (sc.take(/^\\markup/)) sc.markup(); else if (sc.at('"')) sc.string(); else if (sc.at('#')) sc.scheme(); else sc.take(/^\\default|^\d+/); return;
    case 'markup': sc.markup(); return;
    // A finger as a command: a number is a finger; a markup (a change of finger on a held key, "1~5") is only for the page.
    case 'finger': { const d = sc.take(/^#?(\d)(?![\d~])/); if (d) mark(st, 'finger', Number(d[1])); else sc.value(); return; }
    // How the next mark looks (`\tweak #'stencil ##f \mp`) or a slur's shape (`\shape #'(…) Slur`): only for the page.
    case 'tweak': if (sc.at('#')) sc.scheme(); else sc.take(/^[A-Za-z.-]+/); sc.value(); return;
    case 'shape': sc.value(); sc.take(/^[A-Z][A-Za-z.]*/); return;
    case 'barNumberCheck': if (sc.at('#')) sc.scheme(); return;
    // Notes written on the other staff, still played by this hand: only for the page.
    case 'change': sc.take(/^Staff\s*=\s*(?:"[^"]*"|[A-Za-z]+)/); return;
    case 'rest': {
      // A rest placed at a pitch: the note before it was a rest.
      const ev = st.last;
      if (ev && ev.pitches.length) ev.pitches = [];
      return;
    }
    default:
      if (name === 'bar') { if (sc.at('"')) sc.string(); return; }
      if (!QUIET.test(name)) notice(st, 'unknown command', `\\${name}`);
  }
}

/**
 * Grace notes put before the note after them, and taken out of the events: one note each (a grace chord is noted and
 * left out), and noted too when no note follows them (a rest, or the end).
 */
function placeGraces(st: State, events: LyEvent[]): LyEvent[] {
  spacerMarks(events);
  const out: LyEvent[] = [];
  let run: LyEvent[] = [];
  const drop = (): void => { if (run.length) notice(st, 'grace note', undefined, run[0].at); run = []; };
  for (const e of events) {
    if (e.grace) {
      if (e.pitches.length === 1) run.push(e);
      else if (e.pitches.length) notice(st, 'grace note', undefined, e.at);
      continue;
    }
    if (run.length && e.pitches.length && !e.spacer) {
      e.graces = { pitches: run.map((g) => g.pitches[0]), ...(run.length === 1 && run[0].slash ? { slash: true } : {}) };
      run = [];
    } else drop();
    out.push(e);
  }
  drop();
  return out;
}

/**
 * Two voices at once in one hand, each with its own rhythm: kept as two, the higher one the upper voice, each with
 * rests wherever it has no note from `start` to `end`.
 */
function twoVoices(voices: LyEvent[][], start: number, end: number): LyEvent[] {
  const height = (v: LyEvent[]): number => {
    const ps = v.flatMap((e) => e.pitches);
    return ps.reduce((sum, p) => sum + stepOf(p), 0) / Math.max(1, ps.length);
  };
  const [upper, lower] = height(voices[0]) >= height(voices[1]) ? voices : [voices[1], voices[0]];
  return [upper, lower].flatMap((v, k) => {
    const out: LyEvent[] = [];
    let t = start;
    const rest = (to: number): void => { if (to > t + EPS) out.push({ at: t, beats: to - t, pitches: [], marks: {}, voice: (k + 1) as 1 | 2, unprinted: true }); };
    for (const e of v.filter((x) => !x.grace).sort((a, b) => a.at - b.at)) {
      rest(e.at);
      const { spacer, ...kept } = e;
      out.push({ ...kept, voice: (k + 1) as 1 | 2, ...(spacer ? { unprinted: true } : {}) });
      t = Math.max(t, e.at + e.beats);
    }
    rest(end);
    return out;
  });
}

/**
 * Two or more voices at once in one hand. Of one rhythm, they are played as chords; two of different rhythms are
 * kept as two voices (`twoVoices`); more are played as one line of chords, each note until the next one starts. Where
 * one of two voices is itself two for a while (a third voice in the hand), it is played there as one line.
 */
function mergeVoices(st: State, voices: LyEvent[][], start: number, end: number): LyEvent[] {
  // A line of marks only (a `\new Dynamics`): its marks go to the music beside it, at their times.
  const playing = voices.filter((v) => v.some((e) => e.pitches.length));
  if (playing.length && playing.length < voices.length) {
    for (const v of voices) if (!playing.includes(v)) spacerMarks(v, playing.flat());
    voices = playing;
    if (voices.length === 1) return voices[0];
  }
  if (voices.length === 2) voices = voices.map((v) => innerAsOneLine(st, v));
  const pattern = (v: LyEvent[]): string => v.filter((e) => !e.grace && e.pitches.length).map((e) => `${e.at}+${e.beats}`).join();
  const same = voices.every((v) => pattern(v) === pattern(voices[0]));
  if (!same && voices.length === 2) return twoVoices(voices, start, end);
  if (!same) st.music.notices.push({ kind: 'voices', at: start });
  return oneLine(voices, start, end, same);
}

/** A voice's passages in two voices of their own (as `twoVoices` gives them) played as one line, and noted. */
function innerAsOneLine(st: State, v: LyEvent[]): LyEvent[] {
  const out: LyEvent[] = [];
  for (let k = 0; k < v.length;) {
    if (!v[k].voice) { out.push(v[k++]); continue; }
    let j = k;
    while (j < v.length && v[j].voice) j++;
    const run = v.slice(k, j), from = Math.min(...run.map((e) => e.at)), to = Math.max(...run.map((e) => e.at + e.beats));
    st.music.notices.push({ kind: 'voices', at: from });
    out.push(...oneLine([run.filter((e) => e.voice === 1), run.filter((e) => e.voice === 2)], from, to, false));
    k = j;
  }
  return out;
}

/** Voices as one line of chords from `start` to `end`: each note until the next one starts; ties kept only when the voices are `same`. */
function oneLine(voices: LyEvent[][], start: number, end: number, same: boolean): LyEvent[] {
  const notes = voices.flat().filter((e) => !e.grace && e.pitches.length);
  const onsets = [...new Set(notes.map((e) => e.at))].sort((a, b) => a - b);
  const out: LyEvent[] = [];
  const rest = (at: number, beats: number): void => { if (beats > EPS) out.push({ at, beats, pitches: [], marks: {} }); };
  rest(start, (onsets[0] ?? end) - start);
  for (const [k, t] of onsets.entries()) {
    const here = notes.filter((e) => Math.abs(e.at - t) < EPS);
    const next = onsets[k + 1] ?? end;
    const stop = Math.min(next, Math.max(...here.map((e) => e.at + e.beats)));
    const seen = new Set<number>(), pitches: LyPitch[] = [];
    for (const p of here.flatMap((e) => e.pitches)) {
      const key = stepOf(p) * 10 + p.alter;
      if (!seen.has(key)) { seen.add(key); pitches.push(p); }
    }
    pitches.sort((a, b) => stepOf(a) - stepOf(b) || a.alter - b.alter);
    const marks: LyMarks = Object.assign({}, ...here.map((e) => e.marks));
    delete marks.finger;
    const graces = here.find((e) => e.graces)?.graces, clef = here.find((e) => e.clef)?.clef;
    out.push({ at: t, beats: stop - t, pitches, marks, ...(graces ? { graces } : {}), ...(clef ? { clef } : {}), ...(same && here.every((e) => e.tie) ? { tie: true } : {}) });
    rest(stop, next - stop);
  }
  return out;
}

/**
 * Voices side by side from where the music is, as `<< a \\\\ b >>` writes them: `next` reads the next one, false when
 * there are no more. Merged into chords where they move together, or kept as a hand's two voices (`mergeVoices`).
 */
function together(st: State, next: () => boolean): void {
  const start = st.pos, outer = st.events, voices: LyEvent[][] = [];
  let end = start;
  for (;;) {
    st.events = [];
    st.pos = start;
    if (!next()) break;
    if (st.events.length) voices.push(placeGraces(st, st.events));
    end = Math.max(end, st.pos);
  }
  const merged = voices.length === 1 ? voices[0] : mergeVoices(st, voices, start, end);
  st.events = outer;
  st.events.push(...merged);
  st.pos = end;
  st.last = merged[merged.length - 1] ?? st.last;
  const notes = merged.filter((e) => e.pitches.length && !e.grace);
  if (notes.length) st.lastNote = notes[notes.length - 1];
}

function simultaneous(sc: Scanner, st: State): void {
  sc.i += 2;
  together(st, () => {
    for (;;) {
      if (!sc.space()) throw new Error('An unclosed <<');
      if (sc.at('>>')) { sc.i += 2; return false; }
      if (sc.at('\\\\')) { sc.i += 2; continue; }
      if (!item(sc, st)) throw new Error(`Cannot read inside << >>, ${sc.here()}`);
      return true;
    }
  });
}

function chord(sc: Scanner, st: State): void {
  sc.i++;
  const pitches: LyPitch[] = [];
  let first: number | null = null, tied = 0;
  while (!sc.at('>')) {
    if (!sc.space()) throw new Error('An unclosed <');
    const p = readNote(sc, st);
    if (!p) throw new Error(`Cannot read a chord note, ${sc.here()}`);
    if (first === null) first = st.ref;
    // What may follow a note inside a chord: a finger above, below or either side; articulations and other marks, as on
    // the whole chord (a fermata only changes the page); a tie, kept when every note of the chord has one.
    // A finger written out (`\finger "1~5"`, `-"5-4"`: a change of finger on a held key) and how a mark looks
    // (`-\tweak #'extra-offset #'(0 . -4) -5`) are only for the page.
    for (let m; (m = sc.take(/^[-^_](\d)|^[-^_][.>^!_+-]|^\\fermata|^[-^_]?~|^[-^_]?\\finger\b|^[-^_]?\\tweak\b|^[-^_](?=")/));) {
      if (m[1]) p.finger = Number(m[1]);
      else if (m[0].endsWith('~')) tied++;
      else if (m[0].endsWith('finger')) sc.value();
      else if (m[0].endsWith('tweak')) { if (sc.at('#')) sc.scheme(); else sc.take(/^[A-Za-z.-]+/); sc.value(); }
      else if (sc.at('"')) sc.string();
    }
    pitches.push(p);
  }
  sc.i++;
  if (st.ref !== null && first !== null) st.ref = first;                       // after a chord, its first note is the reference
  st.lastChord = pitches;
  emit(st, pitches, readLength(sc, st));
  if (tied && tied === pitches.length && st.last) st.last.tie = true;
}

/** One item of music: a block, a note, a command and what it takes, or a mark on the last note. False at a closing bracket. */
function item(sc: Scanner, st: State): boolean {
  if (!sc.space()) return false;
  const s = sc.s, c = s[sc.i];
  if (c === '}' || s.startsWith('>>', sc.i)) return false;
  if (c === '{') {
    sc.i++;
    while (item(sc, st));
    if (!sc.at('}')) throw new Error(`Expected }, ${sc.here()}`);
    sc.i++;
    return true;
  }
  if (s.startsWith('<<', sc.i)) { simultaneous(sc, st); return true; }
  if (c === '<') { chord(sc, st); return true; }
  if (c === '|') {
    sc.i++;
    const bar = (st.music.time.top * 4) / st.music.time.bottom, phase = st.music.pickup || bar;
    const inBar = ((((st.pos - phase) % bar) + bar) % bar);
    if (!st.grace && Math.min(inBar, bar - inBar) > EPS && st.pos > EPS) notice(st, 'bar check');
    return true;
  }
  if (c === '~') { sc.i++; if (st.last && st.last.pitches.length) st.last.tie = true; return true; }
  if (c === '(') { sc.i++; mark(st, 'slurStart', true); return true; }
  if (c === ')') { sc.i++; mark(st, 'slurEnd', true); return true; }
  if (c === '[' || c === ']') { sc.i++; return true; }
  if (c === '"') { sc.string(); return true; }
  if (c === '#') { sc.scheme(); return true; }
  if ((c === '-' || c === '^' || c === '_') && sc.i + 1 < s.length) {
    const d = s[sc.i + 1];
    sc.i += 2;
    if (d === '.' || d === '!') mark(st, 'staccato', true);
    else if (d === '>' || d === '^') mark(st, 'accent', true);
    else if (/\d/.test(d)) mark(st, 'finger', Number(d));
    else if (d === '"') sc.string(true);
    else if (d === '\\') { sc.i--; return item(sc, st); }
    return true;
  }
  if (c === '\\') {
    const m = /^\\([a-zA-Z]+|[<>!()[\]\\])/.exec(s.slice(sc.i));
    if (!m) throw new Error(`Cannot read the command, ${sc.here()}`);
    if (m[1] === '\\') return false;                                           // a voice separator, for << >> to see
    sc.i += m[0].length;
    command(sc, st, m[1]);
    return true;
  }
  if (c === 'r' || c === 's' || c === 'R') {
    const m = /^[rsR](?![a-zA-Z])/.exec(s.slice(sc.i));
    if (m) {
      sc.i++;
      emit(st, [], readLength(sc, st), c === 's');
      return true;
    }
  }
  if (c === 'q' && !/^q[a-zA-Z]/.test(s.slice(sc.i))) {
    sc.i++;
    emit(st, (st.lastChord ?? []).map((p) => ({ ...p })), readLength(sc, st));
    return true;
  }
  const p = readNote(sc, st);
  if (p) {
    sc.take(/^=[',]*/);
    emit(st, [p], readLength(sc, st));
    return true;
  }
  throw new Error(`Cannot read ${sc.here()}`);
}

/**
 * One staff's music: the expression after `name =` in a .ly file (see `lyVariable`), or any music expression; or
 * several, read side by side as one staff's voices (a file that writes a hand's melody and its accompaniment apart).
 * `settings`: music read first, each for its key, time and upbeat only, as a file's `global = { \key g \major \time 3/4 }`
 * is put before each staff. Throws, saying where, on what it cannot read.
 */
export function readLy(text: string | string[], language: LyLanguage = 'nederlands', settings: string[] = []): LyMusic {
  const music: LyMusic = { time: { top: 4, bottom: 4 }, pickup: 0, events: [], notices: [] };
  const st: State = { names: NAMES[language], ref: null, length: 1, pos: 0, scale: 1, grace: false, events: music.events, pending: {}, music, clefs: [] };
  for (const s of settings) item(new Scanner(s), st);
  Object.assign(st, { ref: null, length: 1, pos: 0, events: [], pending: {} });
  music.notices = [];
  music.events = st.events;
  if (typeof text === 'string') item(new Scanner(text), st);
  else {
    let k = 0;
    together(st, () => k < text.length && (item(new Scanner(text[k++]), st) || true));
  }
  music.events = placeGraces(st, st.events);
  while (music.events.length && music.events[music.events.length - 1].spacer) music.events.pop();
  placeClefs(music.events, st.clefs);
  return music;
}

/**
 * Clef changes onto the notes they come before: the staff's, whichever voice writes them, each on the first note
 * at or after it. A clef before the staff's first note is the one it starts in, and a change to the clef it is
 * already in is none.
 */
function placeClefs(events: LyEvent[], clefs: { at: number; clef: LyClef }[]): void {
  const notes = events.filter((e) => e.pitches.length && !e.grace).sort((a, b) => a.at - b.at);
  if (!notes.length) return;
  let now: LyClef | undefined;
  for (const { at, clef } of [...clefs].sort((a, b) => a.at - b.at)) {
    if (at < notes[0].at + EPS) { now = clef; continue; }
    const note = notes.find((n) => n.at > at - EPS);
    if (!note || clef === now) continue;
    note.clef = now = clef;
  }
}

/** The note names a .ly file is written in: `\language "english"`, or `\include "english.ly"` as older files have it. */
export function lyLanguage(file: string): LyLanguage {
  const m = /\\(?:language\s+"(english|deutsch)"|include\s+"(english|deutsch)\.ly")/.exec(file);
  return (m?.[1] ?? m?.[2] ?? 'nederlands') as LyLanguage;
}

/** The music a .ly file names `name` (`upper = \relative c'' { … }`), from just after its `=`. */
export function lyVariable(file: string, name: string): string {
  const quoted = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // `name = …`, or a staff (or a line of marks) written in place: `\new Staff = "name" \with { … } { … }`.
  const m = new RegExp(`^\\s*${quoted}\\s*=`, 'm').exec(file)
    ?? new RegExp(`\\\\(?:new|context)\\s+[A-Za-z]+\\s*=\\s*"${quoted}"(?:\\s*\\\\with\\s*\\{[^}]*\\})?`).exec(file);
  if (!m) throw new Error(`No music named ${name}`);
  return file.slice(m.index + m[0].length);
}
