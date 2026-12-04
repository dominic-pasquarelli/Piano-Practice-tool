import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import type { Jam } from '@ppt/curriculum';
import { LoopClock } from '@ppt/exercise-engine';
import { audio } from './services';

export interface JamSound {
  /** Play the chords. */
  backing: boolean;
  /** Metronome click. */
  click: boolean;
}

const BACKING_VELOCITY = 0.45;

/**
 * Wires a LoopClock to the animation frame and the backing voice. The clock only depends on
 * the chord lengths, so changing key or scale mid-jam carries on without a restart.
 */
export function useJam(jam: Jam, bpm: number, sound: JamSound): { clock: LoopClock; start(): void; stop(): void } {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const lengths = jam.chords.map((c) => c.beats).join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const clock = useMemo(() => new LoopClock(lengths.split(',').map(Number), { bpm }), [lengths]);
  const current = useRef({ jam, sound });
  current.current = { jam, sound };
  const sounding = useRef<number[]>([]);

  const silence = useCallback(() => {
    sounding.current.forEach((m) => audio.backing.noteOff(m));
    sounding.current = [];
  }, []);
  const play = useCallback((index: number) => {
    silence();
    const { jam: j, sound: s } = current.current;
    if (!s.backing || index < 0 || index >= j.chords.length) return;
    sounding.current = j.chords[index].backing;
    sounding.current.forEach((m) => audio.backing.noteOn(m, BACKING_VELOCITY));
  }, [silence]);

  useEffect(() => { clock.setBpm(bpm, performance.now()); }, [clock, bpm]);
  // New key or progression, or backing switched on or off: re-voice the chord that is playing now.
  useEffect(() => { if (clock.running) play(clock.segment); }, [clock, jam, sound.backing, play]);

  useEffect(() => {
    let raf = 0;
    const frame = (now: number): void => {
      let changed = false;
      for (const e of clock.tick(now)) {
        changed = true;
        if (e.type === 'beat') { if (current.current.sound.click) audio.click(e.accent); }
        else play(e.index);
      }
      if (changed) bump();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); clock.stop(); silence(); };
  }, [clock, play, silence]);

  const start = useCallback(() => { audio.resume(); clock.start(performance.now()); bump(); }, [clock]);
  const stop = useCallback(() => { clock.stop(); silence(); bump(); }, [clock, silence]);
  return { clock, start, stop };
}
