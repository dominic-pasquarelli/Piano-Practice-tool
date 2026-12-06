import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import type { Jam } from '@ppt/curriculum';
import { type BeatSpan, LoopClock, type SegmentStart } from '@ppt/exercise-engine';
import { type AudioTimeOf, type Scheduler, scheduleClicks, startScheduler, startTime } from './scheduler';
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
  /**
   * Look-ahead: a stretch of beats has come within reach, a little before it is heard, with the chords that
   * start in it. Sound for the stretch goes on the audio clock, at the times `at` gives.
   */
  schedule?(span: BeatSpan, segments: SegmentStart[], at: AudioTimeOf): void;
  /** A chord starts `beat` beats after the count-in ended: the playhead has reached it. */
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
    schedule: (span, segments, at) => ls.forEach((l) => l.schedule?.(span, segments, at)),
    segment: (index, beat) => ls.forEach((l) => l.segment?.(index, beat)),
    frame: (playhead, beatMs) => ls.forEach((l) => l.frame?.(playhead, beatMs)),
    stop: () => ls.forEach((l) => l.stop?.()),
  };
}

/**
 * Wires a LoopClock to the backing voice, the click and the animation frame. Sound (chords, clicks) is
 * scheduled ahead on the audio clock; what the screen shows follows the frame. The clock only depends on
 * the chord lengths, so changing key or scale mid-jam carries on without a restart.
 */
export function useJam(jam: Jam, bpm: number, sound: JamSound, listener?: JamListener): { clock: LoopClock; start(): void; stop(): void } {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const lengths = jam.chords.map((c) => c.beats).join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const clock = useMemo(() => new LoopClock(lengths.split(',').map(Number), { bpm }), [lengths]);
  const current = useRef({ jam, sound, listener });
  current.current = { jam, sound, listener };
  /** Backing notes of the chord scheduled last: the next chord releases them as it starts. */
  const sounding = useRef<number[]>([]);
  const scheduler = useRef<Scheduler | null>(null);

  const silence = useCallback(() => {
    audio.backing.allOff();
    sounding.current = [];
  }, []);
  /** Play a chord now or at an audio time, releasing the one before at the same moment. */
  const chordAt = useCallback((index: number, when?: number) => {
    sounding.current.forEach((m) => audio.backing.noteOff(m, when));
    sounding.current = [];
    const { jam: j, sound: s } = current.current;
    if (!s.backing || index < 0 || index >= j.chords.length) return;
    sounding.current = j.chords[index].backing;
    sounding.current.forEach((m) => audio.backing.noteOn(m, BACKING_VELOCITY, when));
  }, []);

  useEffect(() => { clock.setBpm(bpm, performance.now()); }, [clock, bpm]);
  // New key or progression, or backing switched on or off: re-voice the chord playing now, and any chord
  // already scheduled to start in the next moment.
  useEffect(() => {
    const sched = scheduler.current;
    if (!clock.running || !sched) return;
    silence();
    chordAt(clock.segment);
    for (const seg of clock.segmentsIn({ from: clock.playhead, to: sched.until })) chordAt(seg.index, sched.at(seg.beat));
  }, [clock, jam, sound.backing, chordAt, silence]);

  useEffect(() => {
    const sched = startScheduler(clock, -clock.countIn, (span, at) => {
      const { sound: s, listener: l } = current.current;
      if (s.click) scheduleClicks(clock, span, at);
      const segments = clock.segmentsIn(span);
      for (const seg of segments) chordAt(seg.index, at(seg.beat));
      l?.schedule?.(span, segments, at);
    });
    scheduler.current = sched;
    let raf = 0;
    const frame = (now: number): void => {
      let changed = false;
      const l = current.current.listener;
      for (const e of clock.tick(now)) {
        changed = true;
        if (e.type === 'segment') l?.segment?.(e.index, e.pass * clock.total + clock.starts[e.index]);
      }
      if (clock.running) l?.frame?.(clock.playhead, clock.beatMs);
      if (changed) bump();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      sched.stop();
      scheduler.current = null;
      clock.stop();
      silence();
      audio.cancelClicks();
      current.current.listener?.stop?.();
    };
  }, [clock, chordAt, silence]);

  const start = useCallback(() => {
    audio.resume();
    clock.start(startTime());
    current.current.listener?.start?.();
    scheduler.current?.reset(-clock.countIn);
    bump();
  }, [clock]);
  const stop = useCallback(() => {
    clock.stop();
    silence();
    audio.cancelClicks();
    current.current.listener?.stop?.();
    bump();
  }, [clock, silence]);
  return { clock, start, stop };
}
