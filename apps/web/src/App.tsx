import { type ReactElement, useEffect, useState } from 'react';
import { type AudioLevels, DEFAULT_LEVELS, type PianoVoice } from '@ppt/audio';
import { DRILLS, type HandChoice, drillById, parseSkill, skillId } from '@ppt/curriculum';
import { Explore } from './Explore';
import { Home } from './Home';
import { Jam } from './Jam';
import { LessonScreen } from './Lesson';
import { Practice } from './Practice';
import { Pieces } from './Pieces';
import { StreakPill } from './PracticeTime';
import { Settings } from './Settings';
import { Skills } from './Skills';
import { StageTest } from './StageTest';
import { Stats } from './Stats';
import { useMidiStatus, usePersistent, useTheme } from './hooks';
import { audio, keyboard, midi } from './services';
import { arrowsInGroups, focusMain, releaseMouseFocus, useShortcuts } from './shortcuts';
import { usePracticeTracking } from './usePracticeTime';
import { useHealthLogging } from './useSkillTree';
import { useSession } from './useSession';
import { useStageTest } from './useStageTest';
import { useKeepGoing } from './useKeepGoing';
import { useSetupWatch } from './setup';
import { useDesktopUpdate } from './desktop';
import { UpdateBar } from './DesktopUpdates';

/** 'test' is a stage test or spot check, 'lesson' a lesson: opened from Home or the skill map, not from the tabs. */
type Screen = 'home' | 'practice' | 'skills' | 'pieces' | 'explore' | 'jam' | 'stats' | 'settings' | 'test' | 'lesson';
const SCREENS: [Screen, string][] = [['home', 'Home'], ['practice', 'Practice'], ['skills', 'Skill map'], ['pieces', 'Pieces'], ['explore', 'Explore'], ['jam', 'Jam'], ['stats', 'Stats'], ['settings', 'Settings']];

export function App(): ReactElement {
  const [screen, setScreen] = usePersistent<Screen>('ppt.screen', 'home');
  const session = useSession();
  const tests = useStageTest();
  const [key, setKey] = usePersistent('ppt.key', 'C');
  // A new player's Practice opens on the course's first drill, in stage 0, which is always open.
  const [drillId, setDrillId] = usePersistent('ppt.drill', DRILLS[0].id);
  const [handPref, setHand] = usePersistent<HandChoice>('ppt.hand', 'R');
  const [muted, setMuted] = usePersistent('ppt.muted', false);
  const [theme, cycleTheme, setTheme] = useTheme();
  const [levels, setLevels] = usePersistent<AudioLevels>('ppt.levels', DEFAULT_LEVELS);
  const [offsetMs, setOffset] = usePersistent('ppt.timingOffset', 0);
  const [voice, setVoice] = usePersistent<PianoVoice>('ppt.voice', 'sampled');
  const [goalMin, setGoal] = usePersistent('ppt.dailyGoal', 0);
  const [lessonId, setLessonId] = usePersistent('ppt.lesson', '');
  const [lessonFrom, setLessonFrom] = useState<Screen>('skills');
  const status = useMidiStatus();
  useSetupWatch();
  const update = useDesktopUpdate();
  // A card to show when Settings opens (from Home's setup checklist), by its heading's id.
  const [settingsAt, setSettingsAt] = useState<string | null>(null);
  const openSettings = (section: string): void => { setSettingsAt(section); setScreen('settings'); };
  usePracticeTracking(screen === 'practice' || screen === 'jam' || screen === 'explore' ? screen : null);
  useHealthLogging();

  useEffect(() => {
    void midi.connect();
    const detach = keyboard.attach(window);
    const wake = (): void => audio.resume();
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    const release = releaseMouseFocus(), arrows = arrowsInGroups();
    return () => { detach(); release(); arrows(); window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); };
  }, []);
  // Number keys 1 to 8 switch screens, in the order of the tabs.
  useShortcuts(Object.fromEntries(SCREENS.map(([s], i) => [String(i + 1), () => setScreen(s)])));
  useEffect(() => { audio.muted = muted; }, [muted]);
  useEffect(() => { audio.levels = { ...DEFAULT_LEVELS, ...levels }; }, [levels]);
  useEffect(() => { audio.voice = voice; }, [voice]);

  const nextInSession = (): void => {
    const lastItem = !!session.active && session.active.index + 1 >= session.active.items.length;
    session.next();
    if (lastItem) setScreen('home');
  };
  const endSession = (): void => { session.finish(); setScreen('home'); };
  const planMore = useKeepGoing(session);
  const keepGoing = (): void => { planMore(); setScreen('practice'); };
  const drill = drillById(drillId);
  const currentSkill = drill ? skillId(drill.id, key, drill.hands.includes(handPref) ? handPref : drill.hands[0]) : '';
  /** Open one skill in Practice, outside any session. */
  const openSkill = (skill: string): void => {
    const ref = parseSkill(skill);
    if (!ref) return;
    if (session.active) session.finish();
    setDrillId(ref.drill); setKey(ref.key); setHand(ref.hand);
    setScreen('practice');
  };

  /** Open a lesson; leaving it goes back to this screen. */
  const openLesson = (id: string): void => { setLessonId(id); setLessonFrom(screen === 'lesson' ? 'skills' : screen); setScreen('lesson'); };

  const themeName = theme[0].toUpperCase() + theme.slice(1);
  const device = status.devices.length ? status.devices[0]
    : !status.supported ? 'No MIDI in this browser · using mouse'
    : status.state === 'denied' ? 'MIDI blocked · using mouse'
    : status.state === 'unavailable' ? 'MIDI unavailable · using mouse' : 'No keyboard · using mouse';

  return (
    <div className="app">
      <header>
        <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); focusMain(); }}>Skip to the screen</a>
        <h1>Piano Practice Tool</h1>
        <nav className="seg" aria-label="Screen">
          {SCREENS.map(([s, label], i) => (
            <button key={s} aria-pressed={screen === s} aria-keyshortcuts={String(i + 1)} title={`${label} (${i + 1})`} onClick={() => setScreen(s)}>{label}</button>
          ))}
        </nav>
        {/* The pills move as one group, so a narrow window wraps them onto a row of their own. */}
        <div className="status">
          <StreakPill goalMin={goalMin} onOpen={() => setScreen('home')} />
          <button className="pill" onClick={() => setMuted(!muted)} aria-pressed={muted}>{muted ? 'Sound: off' : 'Sound: on'}</button>
          <button className="pill" onClick={cycleTheme} aria-label={`Theme: ${themeName}`} title={`Theme: ${themeName}. Click to change.`}>
            <svg className="theme-mark" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.25" /><path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" /></svg>{themeName}
          </button>
          <button className="pill" onClick={() => void midi.connect()} title={`${device}. Click to look for MIDI devices again.`}>
            <span className={`dot${status.devices.length ? ' on' : ''}`} /><span className="pill-text">{device}</span>
          </button>
        </div>
      </header>
      <UpdateBar update={update} />
      {screen === 'home' ? <Home goalMin={goalMin} session={session} tests={tests} onTest={() => setScreen('test')} onPlay={() => setScreen('practice')} onKeepGoing={keepGoing} onExplore={() => setScreen('explore')} onJam={() => setScreen('jam')} onMap={() => setScreen('skills')} onStats={() => setScreen('stats')} onLesson={openLesson}
          setup={{ muted, offsetMs, onSettings: openSettings }} />
        : screen === 'practice' ? (
          <Practice keyName={key} onKey={setKey} drillId={drillId} onDrill={setDrillId} handPref={handPref} onHand={setHand}
            session={session} onSessionNext={nextInSession} onSessionEnd={endSession} onKeepGoing={keepGoing} offsetMs={offsetMs} />
        )
        : screen === 'skills' ? <Skills session={session} current={currentSkill} onOpen={openSkill} onLesson={openLesson} tests={tests} onTest={() => setScreen('test')} />
        : screen === 'pieces' ? <Pieces onOpen={openSkill} />
        : screen === 'lesson' ? <LessonScreen id={lessonId} onLeave={() => setScreen(lessonFrom)} onPractise={openSkill} />
        : screen === 'test' ? <StageTest tests={tests} onLeave={() => setScreen('home')} offsetMs={offsetMs} />
        : screen === 'jam' ? <Jam keyName={key} onKey={setKey} />
        : screen === 'stats' ? <Stats onPractice={() => setScreen('practice')} />
        : screen === 'settings' ? (
          <Settings screens={SCREENS.length} muted={muted} onMuted={setMuted} levels={{ ...DEFAULT_LEVELS, ...levels }} onLevels={setLevels} theme={theme} onTheme={setTheme}
            status={status} onRescan={() => void midi.connect()} offsetMs={offsetMs} onOffset={setOffset} voice={voice} onVoice={setVoice} goalMin={goalMin} onGoal={setGoal}
            jumpTo={settingsAt} onJumped={() => setSettingsAt(null)} update={update} />
        )
        : <Explore keyName={key} onKey={setKey} />}
    </div>
  );
}
