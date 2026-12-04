import { type ReactElement, useEffect } from 'react';
import { Explore } from './Explore';
import { Home } from './Home';
import { Practice } from './Practice';
import { useMidiStatus, usePersistent, useTheme } from './hooks';
import { audio, keyboard, midi } from './services';
import { useSession } from './useSession';

type Screen = 'home' | 'practice' | 'explore';
const SCREENS: [Screen, string][] = [['home', 'Home'], ['practice', 'Practice'], ['explore', 'Explore']];

export function App(): ReactElement {
  const [screen, setScreen] = usePersistent<Screen>('ppt.screen', 'home');
  const session = useSession();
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

  const nextInSession = (): void => {
    const lastItem = !!session.active && session.active.index + 1 >= session.active.items.length;
    session.next();
    if (lastItem) setScreen('home');
  };
  const endSession = (): void => { session.finish(); setScreen('home'); };

  const device = status.devices.length ? status.devices[0]
    : !status.supported ? 'No MIDI in this browser · using mouse'
    : status.state === 'denied' ? 'MIDI blocked · using mouse' : 'No keyboard · using mouse';

  return (
    <div className="app">
      <header>
        <h1>Piano Practice Tool</h1>
        <nav className="seg" aria-label="Screen">
          {SCREENS.map(([s, label]) => <button key={s} aria-pressed={screen === s} onClick={() => setScreen(s)}>{label}</button>)}
        </nav>
        <span className="spacer" />
        <button className="pill" onClick={() => setMuted(!muted)} aria-pressed={muted}>{muted ? 'Sound: off' : 'Sound: on'}</button>
        <button className="pill" onClick={cycleTheme}>Theme: {theme[0].toUpperCase() + theme.slice(1)}</button>
        <button className="pill" onClick={() => void midi.connect()} title="Click to look for MIDI devices again">
          <span className={`dot${status.devices.length ? ' on' : ''}`} />{device}
        </button>
      </header>
      {screen === 'home' ? <Home session={session} onPlay={() => setScreen('practice')} onExplore={() => setScreen('explore')} />
        : screen === 'practice' ? <Practice keyName={key} onKey={setKey} session={session} onSessionNext={nextInSession} onSessionEnd={endSession} />
        : <Explore keyName={key} onKey={setKey} />}
    </div>
  );
}
