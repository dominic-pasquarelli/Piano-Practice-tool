import { AudioEngine, type SampleLoader, UPRIGHT_KW } from '@ppt/audio';
import { KeyboardSource, PointerSource, WebMidiSource, mergeSources } from '@ppt/input';
import { GateStore } from '@ppt/gates';
import { HealthLogStore, JamStatsStore, type KeyValue, LessonStore, PracticeLogStore, ProgressStore, SetupStore } from '@ppt/progress';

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

/** Sample sets are served from `public/samples/<set id>/`, relative to the page so the same build works in Electron. */
export const sampleLoader = (setId: string): SampleLoader => async (file) => {
  const res = await fetch(new URL(`samples/${setId}/${file}`, document.baseURI));
  if (!res.ok) throw new Error(`${file}: ${res.status}`);
  return res.arrayBuffer();
};
audio.useSamples(UPRIGHT_KW, sampleLoader(UPRIGHT_KW.id));
export const pointer = new PointerSource();
export const keyboard = new KeyboardSource();
export const midi = new WebMidiSource();
export const notes = mergeSources(pointer, keyboard, midi);
// The sustain pedal holds the notes sounding while it is down, wherever it is pressed.
midi.onPedal((e) => audio.setSustain(e.down));
export const progress = new ProgressStore(safeStorage());
export const jamStats = new JamStatsStore(safeStorage());
export const practiceLog = new PracticeLogStore(safeStorage());
export const gates = new GateStore(safeStorage());
/** The skill tree's level and health, a day at a time, for its trends. */
export const healthLog = new HealthLogStore(safeStorage());
/** Lessons read and answered: each opens the drills that use it. */
export const lessons = new LessonStore(safeStorage());
/** The setup checklist on Home: which steps are done, and whether it was hidden. */
export const setup = new SetupStore(safeStorage());
