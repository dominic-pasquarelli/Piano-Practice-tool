import { type ReactElement, useEffect } from 'react';
import { Explore } from './Explore';
import { Practice } from './Practice';
import { useMidiStatus, usePersistent, useTheme } from './hooks';
import { audio, keyboard, midi } from './services';

type Screen = 'practice' | 'explore';

export function App(): ReactElement {
  const [screen, setScreen] = usePersistent<Screen>('ppt.screen', 'practice');
  const [key, setKey] = usePersistent('ppt.key', 'C');
  const [muted, setMuted] = usePersistent('ppt.muted', false);
  const [theme, cycleTheme] = useTheme();
  const status = useMidiStatus();

  useEffect(() => {
    void midi.connect();
    const detach = keyboard.attach(window);
    const wake = (): void => audio.resume();
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => { detach(); window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); };
  }, []);
  useEffect(() => { audio.muted = muted; }, [muted]);

  const device = status.devices.length ? status.devices[0]
    : !status.supported ? 'No MIDI in this browser · using mouse'
    : status.state === 'denied' ? 'MIDI blocked · using mouse' : 'No keyboard · using mouse';

  return (
    <div className="app">
      <header>
        <h1>Piano Practice Tool</h1>
        <nav className="seg" aria-label="Screen">
          <button aria-pressed={screen === 'practice'} onClick={() => setScreen('practice')}>Practice</button>
          <button aria-pressed={screen === 'explore'} onClick={() => setScreen('explore')}>Explore</button>
        </nav>
        <span className="spacer" />
        <button className="pill" onClick={() => setMuted(!muted)} aria-pressed={muted}>{muted ? 'Sound: off' : 'Sound: on'}</button>
        <button className="pill" onClick={cycleTheme}>Theme: {theme[0].toUpperCase() + theme.slice(1)}</button>
        <button className="pill" onClick={() => void midi.connect()} title="Click to look for MIDI devices again">
          <span className={`dot${status.devices.length ? ' on' : ''}`} />{device}
        </button>
      </header>
      {screen === 'practice' ? <Practice keyName={key} onKey={setKey} /> : <Explore keyName={key} onKey={setKey} />}
    </div>
  );
}
