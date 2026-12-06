import { type ReactElement, useEffect, useState } from 'react';
import { CONTROL_ACTIONS, type ControlAction, describeControl } from '@ppt/input';
import { ACTION_KEYS, ACTION_LABEL, assignControl, learnControl, setDrumNotes, useControlSettings } from './actions';

const keyWords = (keys: string[]): string => keys.map((k) => (k === 'Space' ? 'Space' : k === '-' ? '−' : k.toUpperCase())).join(' or ');

/** Settings: give actions to buttons, pads and pedals on the MIDI keyboard, and choose what drum pads play. */
export function MidiControls(): ReactElement {
  const { map, drumNotes } = useControlSettings();
  const [learning, setLearning] = useState<ControlAction | null>(null);

  // While waiting, the next control pressed is assigned; leaving the screen stops waiting.
  useEffect(() => (learning ? learnControl(learning, () => setLearning(null)) : undefined), [learning]);

  return (
    <section className="card wide" aria-labelledby="set-controls">
      <h2 id="set-controls" className="eyebrow">Buttons on your keyboard</h2>
      <p className="hint">Give an action to a button, pad or pedal: press Assign, then press it on your keyboard. Each action also has a computer key.</p>
      <table className="controls">
        <thead><tr><th scope="col">Action</th><th scope="col">Key</th><th scope="col">On your keyboard</th><th scope="col"><span className="sr-only">Change</span></th></tr></thead>
        <tbody>
          {CONTROL_ACTIONS.map((a) => (
            <tr key={a}>
              <th scope="row">{ACTION_LABEL[a]}</th>
              <td><kbd>{keyWords(ACTION_KEYS[a])}</kbd></td>
              <td aria-live="polite">{learning === a ? 'Press a button, pad or pedal…' : map[a] ? describeControl(map[a]!) : <span className="muted">None</span>}</td>
              <td className="controls-act">
                {learning === a
                  ? <button className="btn" onClick={() => setLearning(null)}>Cancel</button>
                  : <button className="btn" onClick={() => setLearning(a)} aria-label={`Assign ${ACTION_LABEL[a].toLowerCase()}`}>Assign</button>}
                {map[a] && learning !== a ? <button className="btn" onClick={() => assignControl(a, null)} aria-label={`Clear ${ACTION_LABEL[a].toLowerCase()}`}>Clear</button> : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <label className="check">
        <input type="checkbox" checked={drumNotes} onChange={(e) => setDrumNotes(e.target.checked)} />
        Play drum pads as notes (channel 10)
      </label>
      <p className="hint">Off: pads on channel 10 play nothing unless they are given an action, so a pad knocked by accident does not count as a wrong note.</p>
    </section>
  );
}
