import { type Expression, type Step, type StepStatus, type TimeSignature, timeName } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';
import { type KeySignature, signatureLetters, spokenNoteName, spokenPitchName } from '@ppt/theory';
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
  /** Marks for how to play: dynamics, crescendos and diminuendos, slurs, staccato and accents. */
  expression?: Expression;
}

const DYNAMIC_WORD = { f: 'forte', mf: 'mezzo forte', mp: 'mezzo piano', p: 'piano' } as const;
const HAIRPIN_WORD = { cresc: 'crescendo', dim: 'diminuendo' } as const;

const STAVES: Record<string, string> = { R: 'Treble staff', L: 'Bass staff', RL: 'Treble and bass staves' };

/** "no key signature", or "key signature of 3 flats: B flat, E flat, A flat". */
export function signatureText(sig: KeySignature): string {
  const letters = signatureLetters(sig);
  if (!letters.length) return 'no key signature';
  const kind = sig.accidental > 0 ? 'sharp' : 'flat';
  const names = letters.map((l) => spokenNoteName({ letter: l, accidental: sig.accidental }));
  return `key signature of ${letters.length} ${kind}${letters.length > 1 ? 's' : ''}: ${names.join(', ')}`;
}

/** One step's notes, low to high, with fingers: "C 4, finger 1" or "C 4, E 4 and G 4, fingers 1 3 5". */
export function stepText(step: Step): string {
  const hands = (['R', 'L'] as Hand[]).filter((h) => step.expect.some((n) => n.hand === h));
  return hands.map((h) => {
    const notes = step.expect.filter((n) => n.hand === h).sort((a, b) => a.midi - b.midi);
    const names = notes.map((n) => spokenPitchName(n.spelling));
    const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
    const fingers = `finger${notes.length > 1 ? 's' : ''} ${notes.map((n) => n.finger).join(' ')}`;
    return `${hands.length > 1 ? (h === 'R' ? 'right hand ' : 'left hand ') : ''}${list}, ${fingers}`;
  }).join('; ');
}

/** The staff in words: which staves, the key signature, the notes on this page, the step being played and how many are done. */
export function describeStaff({ steps, status, current, signature, first, count, time, expression }: StaffText): string {
  const hands = (['R', 'L'] as Hand[]).filter((h) => steps.some((s) => s.expect.some((n) => n.hand === h)));
  const shown = steps.slice(first, first + count);
  const played = status.filter(Boolean).length, missed = status.filter((s) => s === 'miss').length;
  const last = first + shown.length;
  const range = first === 0 && last === steps.length ? `${steps.length} step${steps.length === 1 ? '' : 's'}` : `steps ${first + 1} to ${last} of ${steps.length}`;
  const layout = time ? staffLayout(steps, time) : null;
  const notes = shown.map((s, k) => {
    const i = first + k, names = [...s.expect].sort((a, b) => a.midi - b.midi).map((n) => spokenPitchName(n.spelling));
    const rests = layout?.rests.filter((r) => r.step === i) ?? [];
    // Held over a bar line: "G 4 tied over the bar line". A hand resting while the other plays: "C 3 (right hand
    // rests)". A rest after a note: "C 4, rest".
    const tied = layout?.parts.some((p) => p.step === i && p.tiedFrom != null) ? ' tied over the bar line' : '';
    const resting = rests.filter((r) => r.col === layout!.cols[i]).map((r) => ` (${r.hand === 'R' ? 'right' : 'left'} hand rests)`).join('');
    // Marks for how to play: "forte C 4 (slur begins)", "E 4 staccato", "G 4 accented (crescendo begins)".
    const dyn = expression?.dynamics.find((d) => d.step === i), mark = dyn ? `${DYNAMIC_WORD[dyn.mark]} ` : '';
    // With both hands playing, the marked note's hand: "chord C 3 G 4 (right hand staccato)".
    const both = new Set(s.expect.map((n) => n.hand)).size > 1;
    const onNote = (marks: { hand: Hand; step: number }[] | undefined, word: string): string => (marks ?? []).filter((x) => x.step === i)
      .map((x) => (both ? ` (${x.hand === 'R' ? 'right' : 'left'} hand ${word})` : ` ${word}`)).join('');
    const short = onNote(expression?.staccato, 'staccato') + onNote(expression?.accents, 'accented');
    const slur = (expression?.slurs.some((s) => s.from === i) ? ' (slur begins)' : '') + (expression?.slurs.some((s) => s.to === i) ? ' (slur ends)' : '');
    const hairpin = (expression?.hairpins ?? []).flatMap((h) => [
      ...(h.from === i ? [` (${HAIRPIN_WORD[h.kind]} begins)`] : []), ...(h.to === i ? [` (${HAIRPIN_WORD[h.kind]} ends)`] : []),
    ]).join('');
    const note = mark + (names.length > 1 ? `chord ${names.join(' ')}` : names[0]) + short + tied + slur + hairpin + resting;
    return rests.some((r) => r.col > layout!.cols[i]) ? `${note}, rest` : note;
  });
  const timeText = time ? `, ${timeName(time)} time` : '';
  const parts = [`${STAVES[hands.join('')] ?? 'Staff'}, ${signatureText(signature)}${timeText}. ${range[0].toUpperCase()}${range.slice(1)}: ${notes.join(', ')}.`];
  if (current != null && steps[current]) parts.push(`Now step ${current + 1}: ${stepText(steps[current])}.`);
  if (played) parts.push(`${played} played${missed ? `, ${missed} missed` : ''}.`);
  return parts.join(' ');
}
