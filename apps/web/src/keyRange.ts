import { useMemo, useSyncExternalStore } from 'react';
import { DRILL_RANGE, type DeviceRange, type Fit, MIN_KEYS, fitNotes, followNote, keysIn, sameRange, viewRange } from '@ppt/input';
import { pitchName, spellMidi } from '@ppt/theory';
import { notes, safeStorage } from './services';

/**
 * The player's own keyboard: its size from Settings (or found by playing its two end keys), and where its octave
 * buttons have put it, followed from the notes it sends. Saved under `ppt.keyRange`.
 */
const KEY = 'ppt.keyRange';

function load(): DeviceRange {
  try {
    const r = JSON.parse(safeStorage()?.getItem(KEY) ?? 'null') as DeviceRange | null;
    if (r && Number.isInteger(r.lo) && Number.isInteger(r.hi) && keysIn(r) >= MIN_KEYS) return r;
  } catch { /* unreadable: the default */ }
  return DRILL_RANGE;
}

let current = load();
const listeners = new Set<() => void>();

export function setKeyRange(r: DeviceRange): void {
  if (sameRange(r, current)) return;
  current = r;
  try { safeStorage()?.setItem(KEY, JSON.stringify(r)); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}

// Only the MIDI keyboard moves it: the computer keyboard and on-screen keys are not the player's keyboard.
notes.subscribe((e) => { if (e.kind === 'on' && e.source.startsWith('webmidi')) setKeyRange(followNote(current, e.midi)); });

const subscribe = (l: () => void): (() => void) => { listeners.add(l); return () => listeners.delete(l); };

/** The player's keyboard, and the span the on-screen keyboard shows for it. */
export function useKeyRange(): { device: DeviceRange; view: DeviceRange } {
  const device = useSyncExternalStore(subscribe, () => current);
  const view = useMemo(() => viewRange(device), [device]);
  return { device, view };
}

/** A note's name with its octave, e.g. "C2". */
export const noteWithOctave = (midi: number): string => pitchName(spellMidi(midi));

/** Lowest and highest note of some notes. */
export function spanOf(midis: number[]): DeviceRange | null {
  return midis.length ? { lo: Math.min(...midis), hi: Math.max(...midis) } : null;
}

const times = (n: number): string => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);

/**
 * What to tell the player when notes are off their keyboard: which octave button to press, or that some keys
 * have to be played on screen. With `names` false the notes themselves are not named (a test must not give them away).
 */
export function fitHint(device: DeviceRange, span: DeviceRange | null, names = true): string | null {
  if (!span) return null;
  const fit: Fit = fitNotes(device, span.lo, span.hi);
  const needs = names ? `This needs ${noteWithOctave(span.lo)} to ${noteWithOctave(span.hi)}. ` : 'Some notes are off your keyboard. ';
  if (fit.kind === 'fits') return null;
  if (fit.kind === 'shift') return `${needs}Press your keyboard's octave ${fit.octaves < 0 ? 'down (−)' : 'up (+)'} button ${times(Math.abs(fit.octaves))}.`;
  return `${needs}Your keyboard cannot reach all of it at once: play the striped keys on screen or with the computer keyboard.`;
}
