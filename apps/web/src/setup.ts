import { useEffect, useSyncExternalStore } from 'react';
import { midiDevice } from '@ppt/input';
import type { SetupState } from '@ppt/progress';
import { audio, notes, setup } from './services';

/** The setup checklist's state; re-renders when a step is done or the list is hidden. */
export function useSetup(): SetupState {
  return useSyncExternalStore((notify) => setup.subscribe(notify), () => setup.state);
}

/** While the app runs: the first note from a MIDI keyboard ticks "Your keyboard sends notes". */
export function useSetupWatch(): void {
  useEffect(() => notes.subscribe((e) => {
    if (e.kind === 'on' && midiDevice(e.source)) setup.mark('midi');
  }), []);
}

/** C major in the middle of the keyboard for 0.7 s, to check the sound. Ticks "You can hear it". */
export function playTestChord(after?: () => void): void {
  [60, 64, 67].forEach((m) => audio.noteOn(m, 0.7));
  setTimeout(() => { [60, 64, 67].forEach((m) => audio.noteOff(m)); after?.(); }, 700);
  setup.mark('sound');
}
