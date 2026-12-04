import { type ReactElement, useEffect, useMemo, useState } from 'react';
import { JAMS, JAM_SCALES, expandJam } from '@ppt/curriculum';
import { type ScaleType, SCALE_LABEL, mod, noteName, spellMidi } from '@ppt/theory';
import { Keyboard, toneMarks } from '@ppt/ui';
import { KeyPicker } from './KeyPicker';
import { useNotes, usePersistent } from './hooks';
import { keyboard, pointer } from './services';
import { useJam } from './useJam';

const TOGGLES = [['scale', 'Scale tones'], ['chord', 'Chord tones'], ['names', 'Note names']] as const;

/**
 * Jam: the app loops a progression; the player improvises over it. Scale tones are lit and the
 * current chord's tones emphasised. Nothing is judged; the lights can be turned off as a next step.
 */
export function Jam({ keyName, onKey }: { keyName: string; onKey: (k: string) => void }): ReactElement {
  const [jamId, setJamId] = usePersistent('ppt.jam', JAMS[0].id);
  const [scale, setScale] = usePersistent<ScaleType>('ppt.jam.scale', 'majorPentatonic');
  const [bpm, setBpm] = usePersistent('ppt.jam.bpm', 80);
  const [show, setShow] = usePersistent('ppt.jam.show', { scale: true, chord: true, names: true });
  const [sound, setSound] = usePersistent('ppt.jam.sound', { backing: true, click: true });
  const [last, setLast] = useState<number | null>(null);
  const template = JAMS.find((j) => j.id === jamId) ?? JAMS[0];
  const jam = useMemo(() => expandJam(template, keyName, JAM_SCALES.includes(scale) ? scale : JAM_SCALES[0]), [template, keyName, scale]);
  const { clock, start, stop } = useJam(jam, bpm, sound);
  const down = useNotes((e) => { if (e.kind === 'on') setLast(e.midi); });
  useEffect(() => { keyboard.base = 60; }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.code !== 'Space' || e.repeat) return;
      e.preventDefault();
      if (clock.running) stop(); else start();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clock, start, stop]);

  const n = jam.chords.length, seg = clock.segment;
  const now = seg >= 0 ? jam.chords[seg] : null;
  const shown = now ?? jam.chords[0];
  const next = jam.chords[seg >= 0 ? (seg + 1) % n : 0];
  const countIn = clock.running && clock.playhead < 0 ? Math.ceil(-clock.playhead) : null;
  const marks = useMemo(() => toneMarks(show.scale ? jam.scaleTones : [], show.chord ? shown.tones : []), [jam, shown, show]);
  const nameOf = (m: number): string => noteName(spellMidi(m, jam.context)) + (m % 12 === 0 ? Math.floor(m / 12) - 1 : '');
  const lastText = last == null ? '' : `${noteName(spellMidi(last, jam.context))}: ${
    shown.tones.includes(mod(last, 12)) ? 'chord tone' : jam.scaleTones.includes(mod(last, 12)) ? 'in the scale' : 'outside the scale'}`;

  return (
    <main className="jam">
      <section className="card jam-now" aria-live="polite">
        <div>
          <div className="eyebrow">Jam · {jam.title}</div>
          <div className="row">
            <span className="name">{countIn != null ? countIn : now ? now.symbol : '—'}</span>
            <span className="fn">{countIn != null ? 'Count-in' : now ? `${now.numeral} · next ${next.symbol}` : 'Press Start or Space'}</span>
          </div>
          <div className="beats" aria-label={clock.running ? `Beat ${clock.beatInBar + 1}` : 'Stopped'}>
            {[0, 1, 2, 3].map((b) => <span key={b} className={clock.running && clock.beatInBar === b ? 'on' : ''} />)}
          </div>
        </div>
        <div className="strip">
          {jam.chords.map((c, i) => <div key={i} className={`chip${i === seg ? ' now' : ''}`}><small>{c.numeral}</small><b>{c.symbol}</b></div>)}
        </div>
        <p className="muted small">{jam.subtitle}.{lastText ? ` Last note ${lastText}.` : ''}</p>
      </section>

      <section className="card">
        <div className="jam-controls">
          <div><div className="eyebrow">Key</div><KeyPicker value={keyName} onChange={onKey} /></div>
          <div>
            <div className="eyebrow">Progression</div>
            <div className="keys">{JAMS.map((j) => <button key={j.id} className="chipbtn wide" aria-pressed={j.id === template.id} onClick={() => setJamId(j.id)}>{j.title}</button>)}</div>
          </div>
          <div>
            <div className="eyebrow">Scale</div>
            <div className="keys">{JAM_SCALES.map((s) => <button key={s} className="chipbtn wide" aria-pressed={s === scale} onClick={() => setScale(s)}>{SCALE_LABEL[s]}</button>)}</div>
          </div>
        </div>
        <div className="kb-tools">
          {TOGGLES.map(([k, label]) => <button key={k} className="toggle" aria-pressed={show[k]} onClick={() => setShow({ ...show, [k]: !show[k] })}>{label}</button>)}
        </div>
        <Keyboard marks={marks} pressed={down} showNames={show.names} nameOf={nameOf} onPress={(m) => pointer.press(m)} onRelease={(m) => pointer.release(m)} />
        <div className="transport">
          <button className={`btn${clock.running ? '' : ' primary'}`} onClick={clock.running ? stop : start}>{clock.running ? 'Stop' : 'Start'}</button>
          <div className="tempo">
            <button className="btn" aria-label="Slower" onClick={() => setBpm(Math.max(40, bpm - 10))}>−</button>
            <output>{bpm} bpm</output>
            <button className="btn" aria-label="Faster" onClick={() => setBpm(Math.min(160, bpm + 10))}>+</button>
          </div>
          <button className="toggle" aria-pressed={sound.backing} onClick={() => setSound({ ...sound, backing: !sound.backing })}>Backing chords</button>
          <button className="toggle" aria-pressed={sound.click} onClick={() => setSound({ ...sound, click: !sound.click })}>Click</button>
        </div>
        <p className="note">
          Small dots are notes of the scale; large dots are the notes of the chord playing now. Any dotted note fits; chord tones are the safest place to land.
          Turn the dots off when you can find the notes without them. <kbd>Space</kbd> starts and stops.
        </p>
      </section>
    </main>
  );
}
