import { type RefObject, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { DrillRun, type Exercise, type Mode, type RunEvent, TouchLog, type TouchReport, judgeTouch } from '@ppt/exercise-engine';
import { fromMidi } from '@ppt/input';
import type { WaterfallHandle } from '@ppt/ui';
import { useNotes } from './hooks';
import { scheduleClicks, startScheduler, startTime } from './scheduler';
import { audio } from './services';

export interface DrillOptions {
  mode: Mode;
  bpm: number;
  loop: boolean;
  /** Play (or loop) only these steps. */
  range?: { from: number; to: number } | null;
  /** Player's measured latency in ms (Settings). */
  offsetMs?: number;
}

export interface AttemptInfo {
  /** Clean (or in-time) steps over steps in a pass, 0-1. */
  accuracy: number;
  /** 'pass' when a looped pass completes, 'finish' at the end of the drill. */
  end: 'pass' | 'finish';
  /** True when only a range of steps was played. */
  partial: boolean;
  /** Steps in one pass (all of them unless only a range was played). */
  steps: number;
}

export interface DrillView {
  run: DrillRun;
  /** Keys physically held right now. */
  down: Set<number>;
  flash: Map<number, 'hit' | 'wrong'>;
  /** Count-in number or start hint to show over the waterfall. */
  overlay: string;
  /** For a drill with marks for how to play: how the last pass was played (`judgeTouch`), once it is over. */
  touch: TouchReport | null;
  /** Tempo mode: restart and begin the count-in. */
  start(): void;
  /** Back to the first step, stopped. */
  reset(): void;
}

const FLASH_MS = 300;
const reduceMotion = (): boolean => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Wires a DrillRun to input, audio, the animation clock and the waterfall. Tempo mode's clicks are
 * scheduled ahead on the audio clock; everything else follows the animation frame.
 * `onAttempt` is called each time a pass of the drill is completed.
 * A tempo change does not restart the run: it carries on at the new speed.
 */
export function useDrill(exercise: Exercise, opts: DrillOptions, waterfall: RefObject<WaterfallHandle | null>, onAttempt: (a: AttemptInfo) => void): DrillView {
  const { mode, bpm, loop, range, offsetMs = 0 } = opts;
  const bpmNow = useRef(bpm);
  bpmNow.current = bpm;
  const rangeKey = range ? `${range.from}-${range.to}` : '';
  const [nonce, setNonce] = useState(0);
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const [flash, setFlash] = useState<Map<number, 'hit' | 'wrong'>>(() => new Map());
  const [overlay, setOverlay] = useState('');
  const pendingStart = useRef(false);
  const attempt = useRef(onAttempt);
  attempt.current = onAttempt;

  // A new run whenever the drill, mode or range changes, or on restart. Loop and tempo can change mid-run.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useMemo(() => new DrillRun(exercise, { mode, bpm: bpmNow.current, loop, range: range ?? undefined }), [exercise, mode, rangeKey, nonce]);
  // How the keys are played (velocity, when each comes up), for drills marked forte and piano, staccato and legato.
  // Judged when the drill finishes; a report belongs to the run it was made in, so a new run starts without one.
  const touchLog = useMemo(() => new TouchLog(), [run]);
  const [touched, setTouched] = useState<{ run: DrillRun; report: TouchReport } | null>(null);
  run.loop = loop;
  run.offsetMs = offsetMs;
  useEffect(() => { run.setBpm(bpm, performance.now()); }, [run, bpm]);

  const flashKey = useCallback((midi: number, kind: 'hit' | 'wrong') => {
    setFlash((prev) => new Map(prev).set(midi, kind));
    setTimeout(() => setFlash((prev) => {
      if (prev.get(midi) !== kind) return prev;
      const next = new Map(prev);
      next.delete(midi);
      return next;
    }), FLASH_MS);
  }, []);

  /** Events from the run, at `time` (the key events' clock). */
  const handle = useCallback((events: RunEvent[], time: number) => {
    let changed = false;
    for (const e of events) {
      if (e.type === 'beat') continue;
      changed = true;
      if (e.type === 'wrong') flashKey(e.midi, 'wrong');
      else if (e.type === 'step' && e.result.status === 'hit') {
        e.notes.forEach((m) => flashKey(m, 'hit'));
        touchLog.stepHit(e.result.stepIndex, e.notes);
      } else if (e.type === 'pass') {
        touchLog.clear();                        // only the finished drill's touch is shown
        attempt.current({ accuracy: e.clean / run.stepCount, end: 'pass', partial: run.isRange, steps: run.stepCount });
      } else if (e.type === 'finish') {
        audio.cancelClicks();                    // beats past the end may already be scheduled
        if (exercise.expression) setTouched({ run, report: judgeTouch(exercise, touchLog.notes, run.mode === 'tempo' ? run.beatMs : null, time) });
        attempt.current({ accuracy: run.passClean / run.stepCount, end: 'finish', partial: run.isRange, steps: run.stepCount });
      }
    }
    if (changed) bump();
  }, [exercise, run, flashKey, touchLog]);

  const down = useNotes((e) => {
    // Mouse and touch input cannot hold or soften a note: its touch is not judged. Only MIDI keys have velocity.
    if (exercise.expression && !e.latch) {
      if (e.kind === 'on') touchLog.keyDown(e.midi, e.time, fromMidi(e) ? e.velocity : null);
      else touchLog.keyUp(e.midi, e.time);
    }
    if (e.kind === 'on') handle(run.noteOn(e.midi, e.time, !!e.latch), e.time);
    else run.noteOff(e.midi);
    bump();
  });

  useEffect(() => {
    if (pendingStart.current) {
      pendingStart.current = false;
      run.start(startTime());
      bump();
    }
    const clicks = startScheduler(run, -run.countIn, (span, at) => scheduleClicks(run, span, at));
    let raf = 0, shown = '', playhead = run.playhead;
    const still = reduceMotion();
    const frame = (now: number): void => {
      handle(run.tick(now), now);
      if (run.mode === 'tempo') playhead = run.playhead;
      else playhead = still ? run.restPlayhead : playhead + (run.restPlayhead - playhead) * 0.2;
      waterfall.current?.setPlayhead(playhead);
      const text = run.mode !== 'tempo' || run.finished ? '' : !run.running ? 'Press Start or Space' : run.playhead < 0 ? String(Math.ceil(-run.playhead / run.pulse)) : '';
      if (text !== shown) { shown = text; setOverlay(text); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); clicks.stop(); audio.cancelClicks(); };
  }, [run, handle, waterfall]);

  const start = useCallback(() => { audio.resume(); pendingStart.current = true; setNonce((n) => n + 1); }, []);
  const reset = useCallback(() => setNonce((n) => n + 1), []);
  return { run, down, flash, overlay, touch: touched?.run === run ? touched.report : null, start, reset };
}
