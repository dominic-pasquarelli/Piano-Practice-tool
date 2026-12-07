import type { ReactElement } from 'react';
import { setPedalReversed, usePedalReversed, usePedalState } from './pedal';

/** Settings: check that the sustain pedal arrives, and turn one that works the other way round. */
export function SustainPedal(): ReactElement {
  const { down, heard } = usePedalState();
  const reversed = usePedalReversed();
  return (
    <section className="card" aria-labelledby="set-pedal">
      <h2 id="set-pedal" className="eyebrow">Sustain pedal</h2>
      <p className="pedal-state" aria-live="polite">
        {heard ? <>The pedal is <b>{down ? 'down' : 'up'}</b>.</> : 'Press the pedal to check that it arrives.'}
      </p>
      <label className="check">
        <input type="checkbox" checked={reversed} onChange={(e) => setPedalReversed(e.target.checked)} />
        My pedal works the other way round
      </label>
      <p className="hint">Tick it if this says “down” when your foot is off the pedal. Most keyboards check the pedal as they are switched on: plug it in first, with your foot off it.</p>
    </section>
  );
}
