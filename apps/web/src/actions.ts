import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { ControlAction, ControlBinding, ControlMap } from '@ppt/input';
import { midi, safeStorage } from './services';
import { type Shortcuts, useShortcuts } from './shortcuts';

/**
 * Things the player can do from the computer keyboard or from buttons and pads on the MIDI keyboard: start,
 * next drill, loop, slower and faster. Which MIDI control does what is set in Settings and saved under
 * `ppt.controls`, with whether drum-pad notes (channel 10) are played as notes.
 */
export interface ControlSettings {
  map: ControlMap;
  drumNotes: boolean;
}

/** Computer keys for each action. */
export const ACTION_KEYS: Record<ControlAction, string[]> = { start: ['Space'], next: ['n'], loop: ['l'], slower: ['-'], faster: ['=', '+'] };
export const ACTION_LABEL: Record<ControlAction, string> = {
  start: 'Start, stop or go again', next: 'Next drill', loop: 'Loop on or off', slower: 'Slower', faster: 'Faster',
};

const KEY = 'ppt.controls';
function load(): ControlSettings {
  try {
    const s = JSON.parse(safeStorage()?.getItem(KEY) ?? 'null') as ControlSettings | null;
    if (s && typeof s.map === 'object' && s.map) return { map: s.map, drumNotes: !!s.drumNotes };
  } catch { /* unreadable: the default */ }
  return { map: {}, drumNotes: false };
}

let settings = load();
const listeners = new Set<() => void>();
const apply = (): void => { midi.router.map = settings.map; midi.router.drumNotes = settings.drumNotes; };
apply();

function update(next: ControlSettings): void {
  settings = next;
  apply();
  try { safeStorage()?.setItem(KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}

const same = (a: ControlBinding, b: ControlBinding): boolean => a.type === b.type && a.channel === b.channel && a.number === b.number;

/** Give an action a control (or none). A control does one thing: it is taken off any other action. */
export function assignControl(action: ControlAction, binding: ControlBinding | null): void {
  const map: ControlMap = {};
  for (const [a, b] of Object.entries(settings.map) as [ControlAction, ControlBinding][]) if (a !== action && !(binding && same(b, binding))) map[a] = b;
  if (binding) map[action] = binding;
  update({ ...settings, map });
}

export const setDrumNotes = (on: boolean): void => update({ ...settings, drumNotes: on });

/** Assign the next control pressed on the MIDI keyboard to an action. Returns a function that stops waiting. */
export function learnControl(action: ControlAction, done: () => void): () => void {
  midi.router.learn = (b) => { assignControl(action, b); done(); };
  return () => { midi.router.learn = null; };
}

const subscribe = (l: () => void): (() => void) => { listeners.add(l); return () => listeners.delete(l); };
export const useControlSettings = (): ControlSettings => useSyncExternalStore(subscribe, () => settings);

/**
 * Handle actions while a component is shown: from their computer keys (with the rules of `useShortcuts`) and
 * from the MIDI controls assigned to them.
 */
export function useActions(handlers: Partial<Record<ControlAction, () => void>>, extra: Shortcuts = {}): void {
  const current = useRef(handlers);
  current.current = handlers;
  const shortcuts: Shortcuts = { ...extra };
  for (const a of Object.keys(handlers) as ControlAction[]) for (const k of ACTION_KEYS[a]) shortcuts[k] = () => current.current[a]?.();
  useShortcuts(shortcuts);
  useEffect(() => midi.onControl((a) => current.current[a]?.()), []);
}
