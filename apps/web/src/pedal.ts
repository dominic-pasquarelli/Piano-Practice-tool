import { useEffect, useState, useSyncExternalStore } from 'react';
import { midi, safeStorage } from './services';

/**
 * The sustain pedal's settings: some pedals send "down" when they are let up, and are read the other way round
 * (`WebMidiSource.pedalReversed`), saved under `ppt.pedalReversed`. The pedal's sound is wired in services.ts.
 */
const KEY = 'ppt.pedalReversed';
function load(): boolean {
  try { return JSON.parse(safeStorage()?.getItem(KEY) ?? 'false') === true; } catch { return false; }
}

let reversed = load();
midi.pedalReversed = reversed;
const listeners = new Set<() => void>();

export function setPedalReversed(on: boolean): void {
  reversed = on;
  midi.pedalReversed = on;
  try { safeStorage()?.setItem(KEY, JSON.stringify(on)); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void): (() => void) => { listeners.add(l); return () => listeners.delete(l); };
export const usePedalReversed = (): boolean => useSyncExternalStore(subscribe, () => reversed);

/** The pedal now: down or up, and whether one has been heard since the app started. */
export function usePedalState(): { down: boolean; heard: boolean } {
  const [state, setState] = useState(midi.pedal);
  useEffect(() => midi.onPedal(() => setState(midi.pedal)), []);
  return state;
}
