import { AudioEngine } from '@ppt/audio';
import { KeyboardSource, PointerSource, WebMidiSource, mergeSources } from '@ppt/input';
import { JamStatsStore, type KeyValue, ProgressStore } from '@ppt/progress';

/** App-wide singletons. Everything else receives these through hooks, so they can be swapped in one place. */
export function safeStorage(): KeyValue | null {
  try {
    localStorage.getItem('ppt.probe');
    return localStorage;
  } catch {
    return null;
  }
}

export const audio = new AudioEngine();
export const pointer = new PointerSource();
export const keyboard = new KeyboardSource();
export const midi = new WebMidiSource();
export const notes = mergeSources(pointer, keyboard, midi);
export const progress = new ProgressStore(safeStorage());
export const jamStats = new JamStatsStore(safeStorage());
