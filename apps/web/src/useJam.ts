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

/** Follows the jam's clock, e.g. to play calls in call and response. */
export interface JamListener {
  /** The jam started (the count-in begins). */
  start?(): void;
  /** A chord starts `beat` beats after the count-in ended. */
  segment?(index: number, beat: number): void;
  /** Every animation frame while the jam runs. */
  frame?(playhead: number, beatMs: number): void;
  /** The jam stopped. */
  stop?(): void;
}

/** One listener that forwards to several, in order. */
export function combineListeners(...ls: JamListener[]): JamListener {
  return {
    start: () => ls.forEach((l) => l.start?.()),
    segment: (index, beat) => ls.forEach((l) => l.segment?.(index, beat)),
    frame: (playhead, beatMs) => ls.forEach((l) => l.frame?.(playhead, beatMs)),
    stop: () => ls.forEach((l) => l.stop?.()),
  };
}

/**
 * Wires a LoopClock to the animation frame and the backing voice. The clock only depends on
 * the chord lengths, so changing key or scale mid-jam carries on without a restart.
 */
export function useJam(jam: Jam, bpm: number, sound: JamSound, listener?: JamListener): { clock: LoopClock; start(): void; stop(): void } {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const lengths = jam.chords.map((c) => c.beats).join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const clock = useMemo(() => new LoopClock(lengths.split(',').map(Number), { bpm }), [lengths]);
  const current = useRef({ jam, sound, listener });
  current.current = { jam, sound, listener };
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
      const l = current.current.listener;
      for (const e of clock.tick(now)) {
        changed = true;
        if (e.type === 'beat') { if (current.current.sound.click) audio.click(e.accent); }
        else { play(e.index); l?.segment?.(e.index, e.pass * clock.total + clock.starts[e.index]); }
      }
      if (clock.running) l?.frame?.(clock.playhead, clock.beatMs);
      if (changed) bump();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); clock.stop(); silence(); current.current.listener?.stop?.(); };
  }, [clock, play, silence]);

  const start = useCallback(() => { audio.resume(); clock.start(performance.now()); current.current.listener?.start?.(); bump(); }, [clock]);
  const stop = useCallback(() => { clock.stop(); silence(); current.current.listener?.stop?.(); bump(); }, [clock, silence]);
  return { clock, start, stop };
}
