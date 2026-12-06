import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { type OffsetEstimate, TapTest } from '@ppt/exercise-engine';
import { scheduleClicks, startScheduler, startTime } from './scheduler';
import { audio } from './services';

export interface TapTestView {
  running: boolean;
  /** Beat position: negative during the count-in. */
  beat: number;
  beats: number;
  taps: number;
  /** Set once a run finishes: the estimate, or null if too few taps matched. */
  result: OffsetEstimate | null | undefined;
  start(): void;
  cancel(): void;
  /** Feed a note-on time (performance.now() timebase). The screen owns the note subscription. */
  tap(timeMs: number): void;
}

/**
 * Wires a TapTest to the metronome click and the animation clock; the screen passes note times to `tap`.
 * Clicks are scheduled exactly as tempo mode schedules them (ahead, on the audio clock), so the measured
 * offset is the one tempo mode needs to correct for.
 */
export function useTapTest(): TapTestView {
  const test = useRef(new TapTest());
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<OffsetEstimate | null | undefined>(undefined);
  const [beat, setBeat] = useState(-test.current.countIn);
  const [, bump] = useReducer((n: number) => n + 1, 0);

  const tap = useCallback((timeMs: number) => {
    if (!test.current.running) return;
    test.current.tap(timeMs);
    bump();
  }, []);

  useEffect(() => {
    if (!running) return;
    const t = test.current;
    const clicks = startScheduler(t, -t.countIn, (span, at) => scheduleClicks(t, span, at));
    let raf = 0;
    const frame = (now: number): void => {
      for (const e of t.tick(now)) {
        if (e.type === 'beat') setBeat(e.beat);
        else { setResult(t.result()); setRunning(false); return; }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); clicks.stop(); audio.cancelClicks(); };
  }, [running]);

  const start = useCallback(() => {
    audio.resume();
    test.current.start(startTime());
    setResult(undefined);
    setBeat(-test.current.countIn);
    setRunning(true);
  }, []);
  const cancel = useCallback(() => { test.current.running = false; setRunning(false); }, []);

  return { running, beat, beats: test.current.beats, taps: test.current.taps.length, result, start, cancel, tap };
}
