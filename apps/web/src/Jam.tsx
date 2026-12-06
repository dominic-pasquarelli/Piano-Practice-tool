import { type ReactElement, useEffect, useMemo, useState } from 'react';
import { JAMS, chordScaleTones, expandJam, jamScales } from '@ppt/curriculum';
import { type ScaleType, SCALE_LABEL, mod, noteName, spellMidi } from '@ppt/theory';
import { Keyboard, keyNamer, toneMarks } from '@ppt/ui';
import { KeyPicker } from './KeyPicker';
import { useNotes, usePersistent } from './hooks';
import { keyboard, pointer } from './services';
import { type CallMode, useCallResponse } from './useCallResponse';
import { useActions } from './actions';
import { combineListeners, useJam } from './useJam';
import { jamStatsText, useJamStats } from './useJamStats';
import { useKeyRange } from './keyRange';

const TOGGLES = [['scale', 'Scale tones'], ['chord', 'Chord tones'], ['names', 'Note names']] as const;
const CALL_MODES: [CallMode, string, string][] = [
  ['off', 'Off', 'Improvise freely'],
  ['echo', 'Echo', 'The app plays a short phrase; play it back'],
  ['answer', 'Answer', 'The app plays a short phrase; answer with your own, ending on a chord tone'],
];
const MODES = [['major', 'Major'], ['minor', 'Minor']] as const;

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
  const [callMode, setCallMode] = usePersistent<CallMode>('ppt.jam.call', 'off');
  const template = JAMS.find((j) => j.id === jamId) ?? JAMS[0];
  const scales = jamScales(template), jamScale = scales.includes(scale) ? scale : scales[0];
  const jam = useMemo(() => expandJam(template, keyName, jamScale), [template, keyName, jamScale]);
  const stats = useJamStats(jam.id, !show.scale && !show.chord);
  const call = useCallResponse(jam, callMode, stats.onCall);
  const listener = useMemo(() => combineListeners(call.listener, stats.listener), [call.listener, stats.listener]);
  const { clock, start, stop } = useJam(jam, bpm, sound, listener);
  const statsText = jamStatsText(stats.stat);
  const down = useNotes((e) => { if (e.kind === 'on') { setLast(e.midi); call.onNote(e.midi, clock.running ? clock.playheadAt(e.time) : undefined); } });
  useEffect(() => { keyboard.base = 60; }, []);

  useActions({
    start: () => (clock.running ? stop() : start()),
    slower: () => setBpm((b) => Math.max(40, b - 10)),
    faster: () => setBpm((b) => Math.min(160, b + 10)),
  });

  const n = jam.chords.length, seg = clock.segment;
  const now = seg >= 0 ? jam.chords[seg] : null;
  const shown = now ?? jam.chords[0];
  const next = jam.chords[seg >= 0 ? (seg + 1) % n : 0];
  const countIn = clock.running && clock.playhead < 0 ? Math.ceil(-clock.playhead) : null;
  const scaleNow = useMemo(() => chordScaleTones(jam, Math.max(0, seg)), [jam, seg]);
  const { device, view } = useKeyRange();
  const marks = useMemo(() => toneMarks(show.scale ? scaleNow : [], show.chord ? shown.tones : [], view), [scaleNow, shown, show, view]);
  const nameOf = useMemo(() => keyNamer(jam.context), [jam]);
  const lastText = last == null ? '' : `${noteName(spellMidi(last, jam.context))}: ${
    shown.tones.includes(mod(last, 12)) ? 'chord tone' : scaleNow.includes(mod(last, 12)) ? 'in the scale' : 'outside the scale'}`;

  return (
    <main id="main" className="jam">
      <section className="card jam-now" aria-live="polite">
        <div>
          <div className="eyebrow">Jam · <span className="as-written">{jam.title}</span></div>
          <div className="row">
            <span className="name">{countIn != null ? countIn : now ? now.symbol : '—'}</span>
            <span className="fn">{countIn != null ? 'Count-in' : now ? `${now.numeral} · next ${next.symbol}` : 'Press Start or Space'}</span>
          </div>
          <div className="beats" role="img" aria-label={clock.running ? `Beat ${clock.beatInBar + 1} of 4` : 'Stopped'}>
            {[0, 1, 2, 3].map((b) => <span key={b} className={clock.running && clock.beatInBar === b ? 'on' : ''} />)}
          </div>
          {callMode !== 'off' ? (
            <div className="call">
              <span className={`call-phase ${call.phase ?? 'idle'}`}>
                {call.phase === 'listen' ? 'Listen' : call.phase === 'answer' ? (callMode === 'echo' ? 'Your turn: play it back' : 'Your turn: answer') : 'Calls start with the first chord'}
              </span>
              {call.feedback ? <span className="call-feedback">{call.feedback}</span> : null}
            </div>
          ) : null}
        </div>
        <div className="strip">
          {jam.chords.map((c, i) => <div key={i} className={`chip${i === seg ? ' now' : ''}`}><small>{c.numeral}</small><b>{c.symbol}</b></div>)}
        </div>
        <p className="muted small">{jam.subtitle}.{lastText ? ` Last note ${lastText}.` : ''}</p>
        <p className="jam-stats small"><span className="sr-only">Your stats for this progression and key: </span><span className="v">{statsText ?? 'Not played in this key yet.'}</span></p>
      </section>

      <section className="card">
        <div className="jam-controls">
          <div><div className="eyebrow">Key</div><KeyPicker value={keyName} onChange={onKey} /></div>
          <div>
            <div className="eyebrow">Progression</div>
            {MODES.map(([m, label]) => (
              <div key={m} className="keys" role="group" aria-label={`${label} progressions`}>
                <span className="keys-label">{label}</span>
                {JAMS.filter((j) => (j.mode ?? 'major') === m).map((j) => (
                  <button key={j.id} className="chipbtn wide" aria-pressed={j.id === template.id} onClick={() => setJamId(j.id)}>{j.title}</button>
                ))}
              </div>
            ))}
          </div>
          <div>
            <div className="eyebrow">Scale</div>
            <div className="keys" role="group" aria-label="Scale">{scales.map((s) => <button key={s} className="chipbtn wide" aria-pressed={s === jamScale} onClick={() => setScale(s)}>{SCALE_LABEL[s]}</button>)}</div>
          </div>
          <div>
            <div className="eyebrow">Call and response</div>
            <div className="seg" role="group" aria-label="Call and response">
              {CALL_MODES.map(([m, label, title]) => <button key={m} aria-pressed={callMode === m} title={title} onClick={() => setCallMode(m)}>{label}</button>)}
            </div>
          </div>
        </div>
        <div className="kb-tools">
          {TOGGLES.map(([k, label]) => <button key={k} className="toggle" aria-pressed={show[k]} onClick={() => setShow({ ...show, [k]: !show[k] })}>{label}</button>)}
        </div>
        <Keyboard range={view} playable={device} marks={marks} pressed={down} flash={show.scale ? call.lit : undefined} showNames={show.names} nameOf={nameOf} onPress={(m) => pointer.press(m)} onRelease={(m) => pointer.release(m)} />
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
          When a chord brings in a note from outside the key, like the major chord on V in a minor key, its note takes the place of the scale note it alters while it plays.
          Turn the dots off when you can find the notes without them. <kbd>Space</kbd> starts and stops.
          With call and response on, the app plays a short phrase over one chord and you reply over the next; with the scale dots on, its keys light as it plays.
        </p>
      </section>
    </main>
  );
}
