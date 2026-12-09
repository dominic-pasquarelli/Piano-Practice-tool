import type { ReactElement } from 'react';
import { keysIn } from '@ppt/input';
import { setupShown } from '@ppt/progress';
import { Checklist, type ChecklistStep } from '@ppt/ui';
import { useMidiStatus } from './hooks';
import { noteWithOctave, useKeyRange } from './keyRange';
import { midi, setup } from './services';
import { playTestChord, useSetup } from './setup';

export interface SetupCardProps {
  muted: boolean;
  /** The timing correction in use: a player who already set one has done the latency step. */
  offsetMs: number;
  /** Open Settings at a card, by its heading's id. */
  onSettings: (section: string) => void;
}

/** Home: four steps to get set up, until they are done or the player hides the list. */
export function SetupCard({ muted, offsetMs, onSettings }: SetupCardProps): ReactElement | null {
  const state = useSetup();
  const status = useMidiStatus();
  const { device: size } = useKeyRange();
  const done = { ...state.done, ...(offsetMs !== 0 && state.done.latency == null ? { latency: 1 } : {}) };
  if (!setupShown({ ...state, done })) return null;

  const device = status.devices[0];
  const midiDetail = done.midi != null ? `${device ?? 'Your keyboard'} works.`
    : !status.supported ? 'This browser has no Web MIDI; the desktop app has. The computer keyboard and mouse work anywhere.'
    : status.state === 'denied' ? 'MIDI access was refused. Allow MIDI for this page, then look again.'
    : status.state === 'unavailable' ? 'MIDI could not start on this computer. Try reconnecting the keyboard, then look again.'
    : device ? `Found ${device}. Play any key on it.`
    : 'Plug in your MIDI keyboard, then play any key on it.';

  const steps: ChecklistStep[] = [
    {
      id: 'midi', title: 'Your keyboard sends notes', done: done.midi != null, detail: midiDetail,
      action: device ? null : <button className="btn" onClick={() => void midi.connect()}>Look again</button>,
    },
    {
      id: 'size', title: 'The app knows its size', done: done.size != null,
      detail: `Set to ${keysIn(size)} keys, ${noteWithOctave(size.lo)} to ${noteWithOctave(size.hi)}. On a smaller keyboard the app shows the keys it lacks and which octave button to press.`,
      action: <>
        <button className="btn" onClick={() => setup.mark('size')}>That's right</button>
        <button className="btn" onClick={() => onSettings('set-size')}>Change it</button>
      </>,
    },
    {
      id: 'sound', title: 'You can hear it', done: done.sound != null,
      detail: muted ? 'Sound is off: turn it on at the top right first.' : 'If the test chord is silent, check the volume here and on the computer.',
      action: <button className="btn" onClick={() => playTestChord()}>Play a test chord</button>,
    },
    {
      id: 'latency', title: 'Timing is fair', done: done.latency != null,
      detail: 'A short test measures the delay between your key and the sound, so Tempo mode judges your timing fairly.',
      action: <button className="btn" onClick={() => onSettings('set-timing')}>Run the latency test</button>,
    },
  ];
  return (
    <Checklist title="Get set up" steps={steps} onHide={() => setup.hide()}
      intro="A few minutes before your first session. Each step can also be done later in Settings." />
  );
}
