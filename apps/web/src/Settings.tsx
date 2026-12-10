import { type ReactElement, useEffect, useState } from 'react';
import type { AudioLevels, PianoVoice, SampleStatus } from '@ppt/audio';
import { type MidiStatus, midiDevice } from '@ppt/input';
import { noteName, spellMidi } from '@ppt/theory';
import { type Theme, useNotes, useSampleStatus } from './hooks';
import { audio, keyboard, setup } from './services';
import { playTestChord } from './setup';
import { useTapTest } from './useTapTest';
import { KeyboardSize } from './KeyboardSize';
import { MidiControls } from './MidiControls';
import { SustainPedal } from './SustainPedal';
import { AppVersion } from './DesktopUpdates';
import type { UpdateState } from '@ppt/ui';

export interface SettingsProps {
  /** How many screens the number keys switch between. */
  screens: number;
  muted: boolean;
  onMuted: (m: boolean) => void;
  levels: AudioLevels;
  onLevels: (l: AudioLevels) => void;
  theme: Theme;
  onTheme: (t: Theme) => void;
  status: MidiStatus;
  onRescan: () => void;
  /** A card to bring into view on opening, by its heading's id (from Home's setup checklist); cleared with onJumped. */
  jumpTo?: string | null;
  onJumped?: () => void;
  /** Player's latency in ms; tempo mode judges notes this much earlier. */
  offsetMs: number;
  onOffset: (ms: number) => void;
  voice: PianoVoice;
  onVoice: (v: PianoVoice) => void;
  /** Daily practice goal in minutes; 0 for none. */
  goalMin: number;
  onGoal: (min: number) => void;
  /** The desktop app's update state; null in a browser, where the card is left out. */
  update?: UpdateState | null;
}

const LEVELS: [keyof AudioLevels, string][] = [['master', 'Volume'], ['click', 'Metronome click'], ['backing', 'Jam backing chords']];
const THEMES: [Theme, string][] = [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']];
/** Daily goals offered, in minutes; 0 is no goal. */
const GOALS = [0, 5, 10, 15, 20, 30, 45, 60];
const VOICES: [PianoVoice, string][] = [['sampled', 'Recorded piano'], ['synth', 'Synthesised']];
const SAMPLE_STATUS: Record<SampleStatus, string> = {
  off: 'The recording loads when sound first starts.',
  loading: 'Loading the recording… the synthesised piano plays until it is ready.',
  ready: 'Recording loaded.',
  failed: 'The recording could not be loaded, so the synthesised piano is playing.',
};
export const OFFSET_LIMIT = { min: -150, max: 300 };
const clampOffset = (ms: number): number => Math.max(OFFSET_LIMIT.min, Math.min(OFFSET_LIMIT.max, Math.round(ms)));
/** Taps further apart than this (median distance from their own average) make the estimate doubtful. */
const UNEVEN_MS = 50;

const sourceName = (source: string): string =>
  midiDevice(source) ?? (source === 'keyboard' ? 'computer keyboard' : source === 'pointer' ? 'mouse' : source);
const signed = (ms: number): string => `${ms > 0 ? '+' : ms < 0 ? '−' : ''}${Math.abs(ms)} ms`;

/** Settings: sound levels, theme, input check and the latency test. */
export function Settings(props: SettingsProps): ReactElement {
  const { screens, muted, onMuted, levels, onLevels, theme, onTheme, status, onRescan, offsetMs, onOffset, voice, onVoice, goalMin, onGoal, jumpTo, onJumped, update = null } = props;
  const sampleStatus = useSampleStatus();
  const set = audio.sampleSet;
  const [last, setLast] = useState<{ midi: number; velocity: number; source: string } | null>(null);
  const [, rerender] = useState(0);
  const latency = audio.latencyMs;              // read on each render: known once sound has started
  const tap = useTapTest();
  useNotes((e) => {
    if (e.kind !== 'on') return;
    setLast({ midi: e.midi, velocity: e.velocity, source: e.source });
    tap.tap(e.time);
  });
  useEffect(() => { keyboard.base = 60; }, []);
  // Opened from the setup checklist: bring that card into view, its main control focused, and mark it for a moment.
  useEffect(() => {
    if (!jumpTo) return;
    const card = document.getElementById(jumpTo)?.closest('section');
    onJumped?.();
    if (!card) return;
    card.scrollIntoView({ block: 'start' });
    (card.querySelector<HTMLElement>('.primary:not(:disabled)') ?? card.querySelector<HTMLElement>('button:not(:disabled), select'))?.focus({ preventScroll: true });
    card.classList.add('jumped');
    const t = setTimeout(() => card.classList.remove('jumped'), 1600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpTo]);

  const testChord = (): void => playTestChord(() => rerender((n) => n + 1));
  const lastName = last ? (() => { const s = spellMidi(last.midi); return `${noteName(s)}${s.octave}`; })() : null;
  const devices = !status.supported ? 'This browser has no Web MIDI. The computer keyboard and mouse still work.'
    : status.state === 'denied' ? 'MIDI access was refused. Allow MIDI for this site, then look again.'
    : status.state === 'unavailable' ? `MIDI could not start on this computer (${status.error}). The computer keyboard and mouse still work.`
    : status.devices.length ? `Connected: ${status.devices.join(', ')}` : 'No MIDI keyboard found. Plug one in; it should appear here by itself.';

  return (
    <main id="main" className="settings">
      <section className="card" aria-labelledby="set-sound">
        <h2 id="set-sound" className="eyebrow">Sound</h2>
        <div className="set-row">
          <button className="toggle" aria-pressed={!muted} onClick={() => onMuted(!muted)}>{muted ? 'Sound off' : 'Sound on'}</button>
          <button className="btn" onClick={testChord}>Play a test chord</button>
        </div>
        <div className="seg" role="group" aria-label="Piano sound">
          {VOICES.map(([v, label]) => <button key={v} aria-pressed={voice === v} onClick={() => onVoice(v)}>{label}</button>)}
        </div>
        {voice === 'sampled' && set ? (
          <p className="hint" aria-live="polite">
            {SAMPLE_STATUS[sampleStatus]} The recording is {set.name}. {set.credit}. Licence: {set.licence}.
          </p>
        ) : null}
        {LEVELS.map(([k, label]) => (
          <label key={k} className="slider">
            <span>{label}</span>
            <input type="range" min={0} max={100} step={5} value={Math.round(levels[k] * 100)}
              onChange={(e) => onLevels({ ...levels, [k]: Number(e.target.value) / 100 })} />
            <output>{Math.round(levels[k] * 100)}%</output>
          </label>
        ))}
        <p className="hint">
          {latency == null ? 'Output latency is shown once sound has started.' : `Output latency reported by the browser: ${latency} ms.`}
        </p>
      </section>

      <section className="card" aria-labelledby="set-goal">
        <h2 id="set-goal" className="eyebrow">Daily goal</h2>
        <div className="keys" role="group" aria-label="Daily goal">
          {GOALS.map((m) => <button key={m} className="chipbtn wide" aria-pressed={goalMin === m} onClick={() => onGoal(m)}>{m ? `${m} min` : 'Off'}</button>)}
        </div>
        <p className="hint">Minutes of playing a day. Any day with at least a minute keeps your streak going, goal or not.</p>
      </section>

      <section className="card" aria-labelledby="set-look">
        <h2 id="set-look" className="eyebrow">Appearance</h2>
        <div className="seg" role="group" aria-label="Theme">
          {THEMES.map(([t, label]) => <button key={t} aria-pressed={theme === t} onClick={() => onTheme(t)}>{label}</button>)}
        </div>
        <p className="hint">Auto follows your system setting.</p>
      </section>

      <AppVersion update={update} />

      <section className="card" aria-labelledby="set-input">
        <h2 id="set-input" className="eyebrow">Keyboard input</h2>
        <p>{devices}</p>
        <button className="btn" onClick={onRescan}>Look for MIDI devices again</button>
        <div className="last-note" aria-live="polite">
          {last && lastName
            ? <>Last note: <b>{lastName}</b> · velocity {Math.round(last.velocity * 127)} of 127 · from {sourceName(last.source)}</>
            : 'Play a key to check that it arrives.'}
        </div>
        <p className="hint">The computer keyboard always works too: A to K are the white keys from middle C.</p>
      </section>

      <SustainPedal />

      <KeyboardSize />

      <MidiControls />

      <section className="card" aria-labelledby="set-keys">
        <h2 id="set-keys" className="eyebrow">Keyboard shortcuts</h2>
        <dl className="shortcuts">
          <dt><kbd>1</kbd> to <kbd>{screens}</kbd></dt><dd>Switch screen, in the order of the tabs</dd>
          <dt><kbd>A</kbd> to <kbd>K</kbd> · <kbd>W</kbd> <kbd>E</kbd> <kbd>T</kbd> <kbd>Y</kbd> <kbd>U</kbd></dt><dd>Play the white keys · the black keys</dd>
          <dt><kbd>Space</kbd></dt><dd>Practice: restart, or start in Tempo mode. Listening: play, then next. Jam: start and stop</dd>
          <dt><kbd>L</kbd></dt><dd>Practice: loop on or off</dd>
          <dt><kbd>N</kbd></dt><dd>Practice: next drill (or the session's next one)</dd>
          <dt><kbd>−</kbd> <kbd>+</kbd></dt><dd>Practice and Jam: slower, faster</dd>
          <dt><kbd>Tab</kbd></dt><dd>Move between controls; <kbd>Enter</kbd> or <kbd>Space</kbd> presses the one in focus</dd>
        </dl>
        <p className="hint">While a button has keyboard focus, Space presses it instead of its shortcut. After a mouse click the shortcuts work straight away. The first Tab on a page offers a link that skips past the header.</p>
      </section>

      <section className="card wide" aria-labelledby="set-timing">
        <h2 id="set-timing" className="eyebrow">Timing</h2>
        <p>
          Tempo mode checks your notes against the beat. Sound output, your keyboard and your own habit add a small delay.
          This test measures it so the timing feedback is fair. Use the keyboard you practise on.
        </p>
        <div className="set-row">
          <span>Timing correction: <b className="offset">{signed(offsetMs)}</b></span>
          <button className="btn" aria-label="−5 ms: less correction" onClick={() => onOffset(clampOffset(offsetMs - 5))}>−5</button>
          <button className="btn" aria-label="+5 ms: more correction" onClick={() => onOffset(clampOffset(offsetMs + 5))}>+5</button>
          <button className="btn" onClick={() => onOffset(0)} disabled={offsetMs === 0}>Reset</button>
        </div>

        <div className="taptest" aria-live="polite">
          {tap.running ? (
            <>
              <p>{tap.beat < 0 ? `Get ready: ${-tap.beat}` : 'Play any key on each click.'} {tap.taps ? `${tap.taps} taps` : ''}</p>
              <div className="tap-dots" aria-hidden="true">
                {Array.from({ length: tap.beats }, (_, i) => <span key={i} className={i <= tap.beat ? 'on' : ''} />)}
              </div>
              <button className="btn" onClick={tap.cancel}>Stop</button>
            </>
          ) : tap.result === undefined ? (
            <>
              <p>You will hear four clicks to count you in, then {tap.beats} more. Play any key on each of those {tap.beats}.</p>
              <button className="btn primary" onClick={tap.start}>Start the latency test</button>
            </>
          ) : tap.result === null ? (
            <>
              <p className="result">Not enough taps matched the clicks. Try again and play on every click.</p>
              <button className="btn primary" onClick={tap.start}>Try again</button>
            </>
          ) : (
            <>
              <p className="result">
                Your notes arrived {tap.result.offsetMs === 0 ? 'right on' : `${Math.abs(tap.result.offsetMs)} ms ${tap.result.offsetMs > 0 ? 'after' : 'before'}`} the click
                {' '}(taps varied by about {tap.result.spreadMs} ms, {tap.result.taps} of {tap.beats} counted).
                {tap.result.spreadMs > UNEVEN_MS ? ' Your taps were uneven, so this may not be reliable. Try again with a steady pulse.' : ''}
              </p>
              <div className="set-row">
                <button className="btn primary" onClick={() => { onOffset(clampOffset(tap.result!.offsetMs)); setup.mark('latency'); }}>Use {signed(clampOffset(tap.result.offsetMs))}</button>
                <button className="btn" onClick={tap.start}>Try again</button>
              </div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
