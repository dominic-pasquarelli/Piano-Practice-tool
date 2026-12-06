import type { Step, StepStatus } from '@ppt/exercise-engine';
import type { Hand } from '@ppt/fingering';
import { type KeySignature, signatureLetters, spokenNoteName, spokenPitchName } from '@ppt/theory';
import { staffRests } from './rhythm';

/** What the staff shows, in words, for screen readers. Pure, so it can be tested and reused. */
export interface StaffText {
  steps: Step[];
  status: (StepStatus | undefined)[];
  current: number | null;
  signature: KeySignature;
  /** The steps on the page being shown, as `staffPage` gives them. */
  first: number;
  count: number;
  /** Beats in a bar, when the staff has a time signature. */
  meter?: number;
}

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
export function describeStaff({ steps, status, current, signature, first, count, meter }: StaffText): string {
  const hands = (['R', 'L'] as Hand[]).filter((h) => steps.some((s) => s.expect.some((n) => n.hand === h)));
  const shown = steps.slice(first, first + count);
  const played = status.filter(Boolean).length, missed = status.filter((s) => s === 'miss').length;
  const last = first + shown.length;
  const range = first === 0 && last === steps.length ? `${steps.length} step${steps.length === 1 ? '' : 's'}` : `steps ${first + 1} to ${last} of ${steps.length}`;
  const rests = meter ? staffRests(steps, meter) : [];
  const notes = shown.map((s, k) => {
    const names = [...s.expect].sort((a, b) => a.midi - b.midi).map((n) => spokenPitchName(n.spelling));
    const here = rests.filter((r) => r.step === first + k);
    // A hand resting while the other plays: "C 3 (right hand rests)". A rest after a note: "C 4, rest".
    const resting = here.filter((r) => !r.after).map((r) => ` (${r.hand === 'R' ? 'right' : 'left'} hand rests)`).join('');
    const note = (names.length > 1 ? `chord ${names.join(' ')}` : names[0]) + resting;
    return here.some((r) => r.after) ? `${note}, rest` : note;
  });
  const time = meter ? `, ${meter}/4 time` : '';
  const parts = [`${STAVES[hands.join('')] ?? 'Staff'}, ${signatureText(signature)}${time}. ${range[0].toUpperCase()}${range.slice(1)}: ${notes.join(', ')}.`];
  if (current != null && steps[current]) parts.push(`Now step ${current + 1}: ${stepText(steps[current])}.`);
  if (played) parts.push(`${played} played${missed ? `, ${missed} missed` : ''}.`);
  return parts.join(' ');
}
