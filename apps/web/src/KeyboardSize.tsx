import { type ReactElement, useEffect, useState } from 'react';
import { KEYBOARD_SIZES, keysIn, rangeFrom } from '@ppt/input';
import { noteWithOctave, setKeyRange, useKeyRange } from './keyRange';
import { notes, setup } from './services';

/** Settings: how many keys the player's keyboard has, chosen from a list or found by playing its two end keys. */
export function KeyboardSize(): ReactElement {
  const { device } = useKeyRange();
  // Finding: null when not, else the lowest key once it has been played.
  const [finding, setFinding] = useState<{ first: number | null } | null>(null);
  const [problem, setProblem] = useState('');

  useEffect(() => {
    if (!finding) return;
    return notes.subscribe((e) => {
      if (e.kind !== 'on') return;
      if (finding.first == null) { setFinding({ first: e.midi }); return; }
      const r = rangeFrom(finding.first, e.midi);
      if (!r) { setProblem('Those two keys are less than an octave apart. Try again: the lowest key first.'); setFinding({ first: null }); return; }
      setKeyRange(r);
      setup.mark('size');
      setProblem('');
      setFinding(null);
    });
  }, [finding]);

  const keys = keysIn(device);
  const listed = KEYBOARD_SIZES.some((s) => s.keys === keys);
  const pick = (value: string): void => {
    const s = KEYBOARD_SIZES.find((x) => String(x.keys) === value);
    if (s) { setKeyRange({ lo: s.lo, hi: s.hi }); setup.mark('size'); }
  };

  return (
    <section className="card" aria-labelledby="set-size">
      <h2 id="set-size" className="eyebrow">Your keyboard</h2>
      <label className="size-pick">
        Keys{' '}
        <select value={listed ? String(keys) : 'found'} onChange={(e) => pick(e.target.value)}>
          {KEYBOARD_SIZES.map((s) => <option key={s.keys} value={s.keys}>{s.keys} keys</option>)}
          {!listed ? <option value="found">{keys} keys (found)</option> : null}
        </select>
      </label>
      <p aria-live="polite">
        {finding
          ? finding.first == null ? 'Play the lowest key on your keyboard…' : `Lowest: ${noteWithOctave(finding.first)}. Now play the highest key…`
          : <>Now from <b>{noteWithOctave(device.lo)}</b> to <b>{noteWithOctave(device.hi)}</b>. This follows your keyboard's octave buttons as you play.</>}
      </p>
      {problem ? <p className="hint">{problem}</p> : null}
      {finding
        ? <button className="btn" onClick={() => { setFinding(null); setProblem(''); }}>Cancel</button>
        : <button className="btn" onClick={() => setFinding({ first: null })}>Find my keyboard</button>}
      <p className="hint">Drills are written for 49 keys. Keys your keyboard does not have are striped on screen, and a drill that needs them says which octave button to press.</p>
    </section>
  );
}
