import { EAR_BPM, type HeardNote, soundBeats } from '@ppt/curriculum';
import { START_LEAD_MS } from '@ppt/exercise-engine';
import { audio } from './services';

/** How hard a note is struck when the question does not say. */
const VELOCITY = 0.72;
/** Notes stop this much before their length is up, so a key played again starts cleanly. */
const GAP_MS = 40;

export interface Playing {
  /** Milliseconds from now until the last note has finished. */
  ms: number;
  /** Silence it now, including notes not yet started. */
  stop(): void;
}

/**
 * Play notes the app gives the player to listen to, on the call voice (so the player's own keys never cut them
 * off), with metronome clicks on the beats in `clicks` (the first accented), all scheduled ahead on the audio
 * clock. Must first be called from a click or key press, which starts the sound.
 */
export function playHeard(notes: HeardNote[], bpm = EAR_BPM, clicks: number[] = []): Playing {
  audio.resume();
  const beatMs = 60_000 / bpm, t0 = performance.now() + START_LEAD_MS + (audio.latencyMs ?? 0);
  // In time order, and a key's stop before its next start: the voices need each key's calls in order.
  const events = notes.flatMap((n) => [
    { t: t0 + n.beat * beatMs, on: true, midi: n.midi, velocity: n.velocity ?? VELOCITY },
    { t: t0 + (n.beat + n.beats) * beatMs - GAP_MS, on: false, midi: n.midi, velocity: 0 },
  ]).sort((a, b) => a.t - b.t || Number(a.on) - Number(b.on));
  for (const e of events) {
    if (e.on) audio.call.noteOn(e.midi, e.velocity, audio.timeAt(e.t));
    else audio.call.noteOff(e.midi, audio.timeAt(e.t));
  }
  clicks.forEach((beat, i) => audio.click(i === 0, audio.timeAt(t0 + beat * beatMs)));
  const beats = Math.max(soundBeats(notes), clicks.length ? Math.max(...clicks) + 1 : 0);
  return { ms: t0 - performance.now() + beats * beatMs, stop: () => { audio.call.allOff(); audio.cancelClicks(); } };
}
