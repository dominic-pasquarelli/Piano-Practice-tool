import { type ReactElement, useEffect, useMemo, useState } from 'react';
import {
  type ScaleType, SCALE_LABEL, chordSymbol, diatonicChords, mod, noteName, numeralFor, pcOf, recogniseChord, scaleNotes, spellMidi,
} from '@ppt/theory';
import { type KeyMark, Keyboard, RANGE_49 } from '@ppt/ui';
import { KeyPicker } from './KeyPicker';
import { useNotes } from './hooks';
import { keyboard, pointer } from './services';

const SCALES: ScaleType[] = ['major', 'majorPentatonic', 'minor', 'minorPentatonic', 'blues'];

/** Free play: the app names what is being played and shows which notes fit the chosen key. */
export function Explore({ keyName, onKey }: { keyName: string; onKey: (k: string) => void }): ReactElement {
  const [scale, setScale] = useState<ScaleType>('major');
  const [focus, setFocus] = useState<number | null>(null);
  const down = useNotes();
  useEffect(() => { keyboard.base = 60; }, []);

  const minorish = scale === 'minor' || scale === 'minorPentatonic' || scale === 'blues';
  const context = useMemo(() => scaleNotes(keyName, minorish ? 'minor' : 'major'), [keyName, minorish]);
  const tones = useMemo(() => scaleNotes(keyName, scale).map(pcOf), [keyName, scale]);
  const chords = useMemo(() => diatonicChords(keyName, minorish ? 'minor' : 'major'), [keyName, minorish]);
  const strong = focus == null ? [tones[0]] : chords[focus].tones.map(pcOf);

  const marks = useMemo(() => {
    const m = new Map<number, KeyMark>();
    for (let k = RANGE_49.lo; k <= RANGE_49.hi; k++) {
      const pc = mod(k, 12);
      if (tones.includes(pc) || strong.includes(pc)) m.set(k, { state: 'tone', hand: 'R', strong: strong.includes(pc) });
    }
    return m;
  }, [tones, strong]);

  const held = [...down].sort((a, b) => a - b);
  const names = held.map((m) => noteName(spellMidi(m, context)));
  const chord = recogniseChord(held, context);
  const inKey = chord && chords.find((c) => pcOf(c.root) === pcOf(chord.chord.root) && c.quality === chord.chord.quality);
  const outside = held.filter((m) => !tones.includes(mod(m, 12))).length;
  const nameOf = (m: number): string => noteName(spellMidi(m, context)) + (m % 12 === 0 ? Math.floor(m / 12) - 1 : '');

  return (
    <main className="explore">
      <section className="card">
        <div className="explore-controls">
          <div>
            <div className="eyebrow">Key</div>
            <KeyPicker value={keyName} onChange={(k) => { onKey(k); setFocus(null); }} />
          </div>
          <div>
            <div className="eyebrow">Scale</div>
            <div className="keys">
              {SCALES.map((s) => <button key={s} className="chipbtn wide" aria-pressed={s === scale} onClick={() => { setScale(s); setFocus(null); }}>{SCALE_LABEL[s]}</button>)}
            </div>
          </div>
          <div>
            <div className="eyebrow">Chords in this key · click to highlight its notes</div>
            <div className="strip">
              {chords.map((c, i) => (
                <button key={i} className={`chip${focus === i ? ' now' : ''}`} onClick={() => setFocus(focus === i ? null : i)}>
                  <small>{numeralFor(c.degree, c.quality)}</small><b>{chordSymbol(c)}</b>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="card readout" aria-live="polite">
        <div className="eyebrow">You are playing</div>
        <div className="row">
          <span className="name">{chord ? chord.symbol : names.length ? names.join(' ') : '—'}</span>
          <span className="fn">
            {chord ? `${names.join(' ')}${inKey ? ` · ${inKey.numeral} in ${noteName(context[0])} ${minorish ? 'minor' : 'major'}` : ' · not a chord of this key'}` : ''}
            {!chord && held.length ? (outside ? ` ${outside} outside the scale` : ' all in the scale') : ''}
          </span>
        </div>
      </section>
      <section className="card">
        <Keyboard marks={marks} pressed={down} nameOf={nameOf} onPress={(m) => pointer.press(m)} onRelease={(m) => pointer.release(m)} />
        <p className="note">Small dots are notes of the scale; large dots are the tonic, or the notes of the chord you clicked. Play anything: notes with a dot will fit.</p>
      </section>
    </main>
  );
}
