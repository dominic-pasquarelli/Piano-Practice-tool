import { type Dispatch, type SetStateAction, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { SampleStatus } from '@ppt/audio';
import type { NoteEvent } from '@ppt/input';
import { audio, midi, notes, progress, safeStorage } from './services';

/** useState that survives reloads. */
export function usePersistent<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = safeStorage()?.getItem(key);
      return raw == null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { safeStorage()?.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
  }, [key, value]);
  return [value, setValue];
}

/** The system asks for less motion. The moving waterfall starts hidden then; the player can still turn it on. */
export function prefersReducedMotion(): boolean {
  try { return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

/** Subscribe to all note input, sound it, and track which keys are physically down. */
export function useNotes(onEvent?: (e: NoteEvent) => void): Set<number> {
  const [down, setDown] = useState<Set<number>>(() => new Set());
  const cb = useRef(onEvent);
  cb.current = onEvent;
  useEffect(() => notes.subscribe((e) => {
    if (e.kind === 'on') audio.noteOn(e.midi, e.velocity);
    else audio.noteOff(e.midi);
    setDown((prev) => {
      const next = new Set(prev);
      if (e.kind === 'on') next.add(e.midi); else next.delete(e.midi);
      return next;
    });
    cb.current?.(e);
  }), []);
  return down;
}

/** The sampled piano's loading status. */
export function useSampleStatus(): SampleStatus {
  const [status, setStatus] = useState(audio.sampleStatus);
  useEffect(() => audio.onSampleStatus(setStatus), []);
  return status;
}

export function useMidiStatus() {
  const [status, setStatus] = useState(midi.status);
  useEffect(() => midi.onStatus(setStatus), []);
  return status;
}

/** Re-render when progress changes; returns a counter usable as a memo dependency. */
export function useProgressVersion(): number {
  const version = useRef(0);
  return useSyncExternalStore(
    (notify) => progress.subscribe(() => { version.current++; notify(); }),
    () => version.current,
  );
}

export type Theme = 'auto' | 'light' | 'dark';
export function useTheme(): [Theme, () => void, (t: Theme) => void] {
  const [theme, setTheme] = usePersistent<Theme>('ppt.theme', 'auto');
  useEffect(() => {
    if (theme === 'auto') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.dataset.theme = theme;
  }, [theme]);
  const order: Theme[] = ['auto', 'light', 'dark'];
  return [theme, () => setTheme(order[(order.indexOf(theme) + 1) % order.length]), setTheme];
}
