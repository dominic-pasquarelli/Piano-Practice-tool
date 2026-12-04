import type { FingeredNote, Finger, Hand } from './types';

export type FingerMove = 'hold' | 'left' | 'right' | 'place' | 'lift';
export type Gesture = 'thumb-under' | 'cross-over' | 'shift';

/** How one hand gets from the previous step to the next one. */
export interface HandMotion {
  hand: Hand;
  fingers: Partial<Record<Finger, FingerMove>>;
  gesture?: Gesture;
  /** Direction the whole hand travels for a gesture. */
  direction?: 'left' | 'right';
  caption: string;
}

export const GESTURE_LABEL: Record<Gesture, string> = {
  'thumb-under': 'Thumb under',
  'cross-over': 'Cross over',
  shift: 'Shift hand',
};

function oneHand(hand: Hand, prev: FingeredNote[], next: FingeredNote[], name: (midi: number) => string): HandMotion {
  const out: HandMotion = { hand, fingers: {}, caption: '' };
  if (!prev.length) {
    next.forEach((n) => (out.fingers[n.finger] = 'place'));
    out.caption = 'Place ' + next.map((n) => `${n.finger} on ${name(n.midi)}`).join(' · ');
    return out;
  }
  if (prev.length === 1 && next.length === 1) {
    const [p] = prev, [c] = next;
    const dir = c.midi > p.midi ? 'right' : 'left';
    // "Outward" is toward the little finger: up for the right hand, down for the left.
    const outward = hand === 'R' ? c.midi > p.midi : c.midi < p.midi;
    if (c.midi === p.midi && c.finger === p.finger) {
      out.fingers[c.finger] = 'hold';
      out.caption = `Repeat ${name(c.midi)} with ${c.finger}`;
    } else if (c.finger === 1 && p.finger > 1 && outward) {
      Object.assign(out, { gesture: 'thumb-under', direction: dir });
      out.fingers[1] = dir;
      out.caption = `Thumb passes under finger ${p.finger} to ${name(c.midi)} · hand follows`;
    } else if (p.finger === 1 && c.finger > 1 && !outward && c.midi !== p.midi) {
      Object.assign(out, { gesture: 'cross-over', direction: dir });
      out.fingers[c.finger] = dir;
      out.caption = `Finger ${c.finger} crosses over the thumb to ${name(c.midi)} · hand follows`;
    } else if (c.finger === p.finger) {
      Object.assign(out, { gesture: 'shift', direction: dir });
      out.fingers[c.finger] = dir;
      out.caption = `Shift hand: ${c.finger} to ${name(c.midi)}`;
    } else {
      out.fingers[c.finger] = 'place';
      out.caption = `Finger ${c.finger} on ${name(c.midi)}`;
    }
    return out;
  }
  const parts: string[] = [];
  const dirs = new Set<string>();
  for (const n of next) {
    const pv = prev.find((q) => q.finger === n.finger);
    if (!pv) { out.fingers[n.finger] = 'place'; parts.push(`${n.finger} onto ${name(n.midi)}`); dirs.add('place'); }
    else if (pv.midi === n.midi) { out.fingers[n.finger] = 'hold'; parts.push(`${n.finger} holds ${name(n.midi)}`); dirs.add('hold'); }
    else {
      const dir = n.midi < pv.midi ? 'left' : 'right';
      out.fingers[n.finger] = dir; dirs.add(dir);
      parts.push(`${n.finger} moves ${dir === 'left' ? 'down' : 'up'} to ${name(n.midi)}`);
    }
  }
  for (const q of prev) {
    if (!next.some((n) => n.finger === q.finger)) { out.fingers[q.finger] = 'lift'; parts.push(`${q.finger} lifts`); }
  }
  if (dirs.size === 1 && (dirs.has('left') || dirs.has('right')) && next.length > 1) {
    const dir = dirs.has('left') ? 'left' : 'right';
    Object.assign(out, { gesture: 'shift', direction: dir });
    out.caption = `Shift the whole hand ${dir === 'left' ? 'down' : 'up'}: ` + next.map((n) => `${n.finger} on ${name(n.midi)}`).join(' · ');
  } else out.caption = parts.join(' · ');
  return out;
}

/** Derive the movement cues for each hand that plays in `next`. */
export function motionBetween(prev: FingeredNote[] | null, next: FingeredNote[], name: (midi: number) => string = String): HandMotion[] {
  return (['L', 'R'] as Hand[])
    .filter((h) => next.some((n) => n.hand === h))
    .map((h) => oneHand(h, (prev ?? []).filter((n) => n.hand === h), next.filter((n) => n.hand === h), name));
}
