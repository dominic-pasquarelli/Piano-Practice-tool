import { type Clef, type ClefChange, type Dynamic, type ExpectedNote, type Expression, type Ornament, type Step, type StepStatus, type TimeSignature, type Voice, clefAt, timeName } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';
import { type KeySignature, signatureLetters, spokenNoteName, spokenPitchName } from '@ppt/theory';
import { PEDAL_WORD } from './pedal';
import { staffLayout } from './staffLayout';

/** What the staff shows, in words, for screen readers. Pure, so it can be tested and reused. */
export interface StaffText {
  steps: Step[];
  status: (StepStatus | undefined)[];
  current: number | null;
  signature: KeySignature;
  /** The steps on the page being shown, as `staffPage` gives them. */
  first: number;
  count: number;
  /** The time signature, when the staff has one. */
  time?: TimeSignature;
  /** Beats before the first bar line (an upbeat). */
  pickup?: number;
  /** A hand's clef when it is not its usual one. */
  clefs?: Partial<Record<Hand, Clef>>;
  /** Where a hand's staff changes clef. */
  clefChanges?: ClefChange[];
  /** Marks for how to play: dynamics, crescendos and diminuendos, slurs, staccato and accents, ornaments and grace notes, the pedal. */
  expression?: Expression;
}

/** Dynamics and hairpins in words. */
export const DYNAMIC_WORD: Record<Dynamic, string> = { p: 'piano', mp: 'mezzo piano', mf: 'mezzo forte', f: 'forte' };
export const HAIRPIN_WORD = { cresc: 'crescendo', dim: 'diminuendo' } as const;
/** Ornaments in words. */
export const ORNAMENT_WORD: Record<Ornament, string> = { trill: 'trill', prall: 'short trill', mordent: 'mordent', turn: 'turn' };

/** "a", "a and b", "a, b and c". */
export function andList(words: string[]): string {
  return words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}` : words[0] ?? '';
}

const handWord = (h: Hand): string => (h === 'R' ? 'right' : 'left');
const VOICE_WORD: Record<Voice, string> = { 1: 'upper voice', 2: 'lower voice' };

/**
 * Notes in groups, each low to high: those of hands with one voice together, then each voice of a hand with two, the
 * right hand's first and the upper voice before the lower.
 */
function byVoice(notes: ExpectedNote[]): { hand?: Hand; voice?: Voice; notes: ExpectedNote[] }[] {
  const lines: { hand?: Hand; voice?: Voice }[] = [{}, ...(['R', 'L'] as Hand[]).flatMap((hand) => ([1, 2] as Voice[]).map((voice) => ({ hand, voice })))];
  return lines.flatMap((l) => {
    const these = notes.filter((n) => (l.voice ? n.hand === l.hand && n.voice === l.voice : !n.voice)).sort((a, b) => a.midi - b.midi);
    return these.length ? [{ ...l, notes: these }] : [];
  });
}

/** "Treble staff", "Treble and bass staves", "Two treble staves": the hands' staves, the right hand's first. */
export function stavesText(clefs: Clef[]): string {
  const [a, b] = clefs;
  const name = `${a[0].toUpperCase()}${a.slice(1)}`;
  return !b ? `${name} staff` : a === b ? `Two ${a} staves` : `${name} and ${b} staves`;
}

/** "no key signature", or "key signature of 3 flats: B flat, E flat, A flat". */
export function signatureText(sig: KeySignature): string {
  const letters = signatureLetters(sig);
  if (!letters.length) return 'no key signature';
  const kind = sig.accidental > 0 ? 'sharp' : 'flat';
  const names = letters.map((l) => spokenNoteName({ letter: l, accidental: sig.accidental }));
  return `key signature of ${letters.length} ${kind}${letters.length > 1 ? 's' : ''}: ${names.join(', ')}`;
}

/**
 * One step's notes, low to high, with fingers: "C 4, finger 1" or "C 4, E 4 and G 4, fingers 1 3 5"; in a hand of two
 * voices, each voice's: "D 3, finger 4 (upper voice) and B 2, finger 5 (lower voice)".
 */
export function stepText(step: Step): string {
  const hands = (['R', 'L'] as Hand[]).filter((h) => step.expect.some((n) => n.hand === h));
  return hands.map((h) => `${hands.length > 1 ? `${handWord(h)} hand ` : ''}${byVoice(step.expect.filter((n) => n.hand === h)).map(({ voice, notes }) => {
    const list = andList(notes.map((n) => spokenPitchName(n.spelling)));
    const fingers = `finger${notes.length > 1 ? 's' : ''} ${notes.map((n) => n.finger).join(' ')}`;
    return `${list}, ${fingers}${voice ? ` (${VOICE_WORD[voice]})` : ''}`;
  }).join(' and ')}`).join('; ');
}

/**
 * A step's marks in words: a dynamic before its notes ("forte "), and grace notes ("grace note B flat 4 before "); how
 * they are touched after them (" staccato", " accented", or with both hands playing " (right hand staccato)", " (both
 * hands accented)"), ornaments (" (trill)", " (left hand mordent)"), slurs and hairpins beginning or ending there, and
 * the pedal (" (pedal changed)").
 */
function markWords(e: Expression | undefined, step: Step, i: number): { dynamic: string; graces: string; touch: string; ornaments: string; spans: string } {
  if (!e) return { dynamic: '', graces: '', touch: '', ornaments: '', spans: '' };
  const pedal = e.pedal?.find((p) => p.step === i);
  const dyn = e.dynamics.find((d) => d.step === i), both = step.expect.some((n) => n.hand !== step.expect[0].hand);
  const onNote = (marks: { hand: Hand; step: number }[], word: string): string => {
    const hs = marks.filter((x) => x.step === i).map((x) => x.hand);
    if (!hs.length) return '';
    return !both ? ` ${word}` : hs.length > 1 ? ` (both hands ${word})` : ` (${handWord(hs[0])} hand ${word})`;
  };
  const span = (word: string, from: boolean, to: boolean): string => (from ? ` (${word} begins)` : '') + (to ? ` (${word} ends)` : '');
  const whose = (h: Hand): string => (both ? `${handWord(h)} hand ` : '');
  return {
    dynamic: dyn ? `${DYNAMIC_WORD[dyn.mark]} ` : '',
    graces: (e.graces ?? []).filter((g) => g.step === i)
      .map((g) => `${whose(g.hand)}grace note${g.notes.length > 1 ? 's' : ''} ${g.notes.map(spokenPitchName).join(' ')} before `).join(''),
    touch: onNote(e.staccato, 'staccato') + onNote(e.accents, 'accented'),
    ornaments: (e.ornaments ?? []).filter((o) => o.step === i).map((o) => ` (${whose(o.hand)}${ORNAMENT_WORD[o.kind]})`).join(''),
    spans: span('slur', e.slurs.some((x) => x.from === i), e.slurs.some((x) => x.to === i))
      + e.hairpins.map((h) => span(HAIRPIN_WORD[h.kind], h.from === i, h.to === i)).join('')
      + (pedal ? ` (${PEDAL_WORD[pedal.mark]})` : ''),
  };
}

/** The staff in words: which staves, the key signature, the notes on this page, the step being played and how many are done. */
export function describeStaff({ steps, status, current, signature, first, count, time, pickup = 0, clefs, clefChanges = [], expression }: StaffText): string {
  const hands = (['R', 'L'] as Hand[]).filter((h) => steps.some((s) => s.expect.some((n) => n.hand === h)));
  const shown = steps.slice(first, first + count);
  const played = status.filter(Boolean).length, missed = status.filter((s) => s === 'miss').length;
  const last = first + shown.length;
  const range = first === 0 && last === steps.length ? `${steps.length} step${steps.length === 1 ? '' : 's'}` : `steps ${first + 1} to ${last} of ${steps.length}`;
  const layout = time ? staffLayout(steps, time, pickup) : null;
  const notes = shown.map((s, k) => {
    const i = first + k;
    // "C 4", "chord C 4 E 4"; a hand's voices each named: "D 3 (upper voice) and B 2 (lower voice)".
    const groups = byVoice(s.expect).map(({ hand, voice, notes: ns }) => {
      const names = ns.map((n) => spokenPitchName(n.spelling));
      return (names.length > 1 ? `chord ${names.join(' ')}` : names[0]) + (voice ? ` (${hands.length > 1 ? `${handWord(hand!)} hand ` : ''}${VOICE_WORD[voice]})` : '');
    });
    const rests = layout?.rests.filter((r) => r.step === i) ?? [];
    // Held over a bar line: "G 4 tied over the bar line"; written as two notes within a bar: "G 4 tied". A hand
    // resting while the other plays: "C 3 (right hand rests)". A rest after a note: "C 4, rest".
    const ties = layout?.parts.filter((p) => p.step === i && p.tiedFrom != null) ?? [];
    const tied = !ties.length ? '' : ties.some((p) => layout!.bars.includes(p.col)) ? ' tied over the bar line' : ' tied';
    const resting = rests.filter((r) => r.col === layout!.cols[i])
      .map((r) => ` (${r.voice ? `${hands.length > 1 ? `${handWord(r.hand)} hand ` : ''}${VOICE_WORD[r.voice]}` : `${handWord(r.hand)} hand`} rests)`).join('');
    // Marks for how to play: "forte C 4 (slur begins)", "E 4 staccato", "G 4 accented (crescendo begins)".
    const m = markWords(expression, s, i);
    // A triplet's first and last notes: "A 4 (triplet begins)", "C 5 (triplet ends)".
    const triplet = (layout?.tuplets ?? []).flatMap((t) => {
      const where = t.steps[0] === i ? 'begins' : t.steps[t.steps.length - 1] === i ? 'ends' : null;
      return where ? [` (${hands.length > 1 ? `${handWord(t.hand)} hand ` : ''}triplet ${where})`] : [];
    }).join('');
    // A clef change after the page's first step: "(left hand changes to treble clef) E 4".
    const clef = clefChanges.filter((c) => c.step === i && i > first && hands.includes(c.hand))
      .map((c) => `(${hands.length > 1 ? `${handWord(c.hand)} hand ` : ''}changes to ${c.clef} clef) `).join('');
    const note = clef + m.dynamic + m.graces + (groups.join(' and ') || 'rest') + m.touch + m.ornaments + tied + triplet + m.spans + resting;
    return rests.some((r) => r.col > layout!.cols[i]) ? `${note}, rest` : note;
  });
  const timeText = time ? `, ${timeName(time)} time${pickup > 0 ? ', starting with an upbeat' : ''}` : '';
  const parts = [`${hands.length ? stavesText(hands.map((h) => clefAt(h, first, clefs, clefChanges))) : 'Staff'}, ${signatureText(signature)}${timeText}. ${range[0].toUpperCase()}${range.slice(1)}: ${notes.join(', ')}.`];
  if (current != null && steps[current]) parts.push(`Now step ${current + 1}: ${stepText(steps[current])}.`);
  if (played) parts.push(`${played} played${missed ? `, ${missed} missed` : ''}.`);
  return parts.join(' ');
}
