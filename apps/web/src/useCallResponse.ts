import { useEffect, useMemo, useRef, useState } from 'react';
import { type Jam, type PhraseNote, makePhrase } from '@ppt/curriculum';
import { countRhythm, echoScore, rhythmScore } from '@ppt/exercise-engine';
import { mod, noteName, spellMidi } from '@ppt/theory';
import { audio } from './services';
import type { JamListener } from './useJam';

/** Off; echo (play the call back); or answer (play anything back, ideally ending on a chord tone). */
export type CallMode = 'off' | 'echo' | 'answer';

export interface CallView {
  phase: 'listen' | 'answer' | null;
  /** About the last answer, once it is over. */
  feedback: string | null;
  /** Notes of the call while they sound, for lighting the keys. */
  lit: Map<number, 'hit'>;
  listener: JamListener;
  /** Feed every note-on the player makes, with the jam's playhead when it was played. */
  onNote(midi: number, beat?: number): void;
}

/** How one call went, for statistics. */
export interface CallResult {
  mode: 'echo' | 'answer';
  /** The player played something in the answer window. */
  answered: boolean;
  /** Echo: notes of the call played back in order, and notes in the call. */
  matched: number;
  total: number;
}

const CALL_VELOCITY = 0.75;
/** The answer window opens this many beats before the answer bar, for players who come in early. */
const EARLY_BEATS = 0.5;

interface CallState {
  /** Chords since the jam started: even ones carry a call, odd ones the answer. */
  count: number;
  seed: number;
  phrase: (PhraseNote & { played?: boolean })[];
  call: number[];
  answer: number[];
  /** Playhead (beats) of each answer note, when known. */
  answerAt: number[];
  /** Where the call's bar and the answer's bar start, in beats. */
  callBar: number;
  answerBar: number;
  /** Beat from which notes count as the answer. */
  answerFrom: number | null;
  answering: boolean;
  answerChord: number;
}
const fresh = (): CallState => ({
  count: 0, seed: Math.floor(Math.random() * 1e9), phrase: [], call: [], answer: [], answerAt: [], callBar: 0, answerBar: 0,
  answerFrom: null, answering: false, answerChord: 0,
});

/** Onsets of a call and its answer, each in beats from the start of its own bar. */
export interface CallRhythm {
  call: number[];
  answer: number[];
}

/** About the answer's rhythm: answering in the call's rhythm is the first thing teachers ask for. */
export function rhythmFeedback(r: CallRhythm): string {
  if (r.answer.length < 2) return '';
  const score = rhythmScore(r.call, r.answer);
  return score.same ? 'Same rhythm as the call.'
    : `The call went ${countRhythm(r.call)}; you played ${countRhythm(r.answer)}. Answering in the call's rhythm is a good start.`;
}

/** What to tell the player about an answer. Plain sentences: this is the only feedback Jam gives. */
export function callFeedback(mode: CallMode, jam: Jam, call: number[], answer: number[], chordIndex: number, rhythm?: CallRhythm): string {
  const name = (m: number): string => noteName(spellMidi(m, jam.context));
  const callNames = call.map(name).join(' ');
  if (mode === 'echo') {
    if (!answer.length) return `No echo heard. The call was ${callNames}.`;
    const s = echoScore(call, answer);
    return s.exact ? `Echo: all ${s.total} notes, in order.` : `Echo: ${s.matched} of ${s.total} notes. The call was ${callNames}.`;
  }
  if (!answer.length) return 'No answer heard. Play anything while it says "Your turn".';
  const chord = jam.chords[chordIndex], last = answer[answer.length - 1];
  const tones = chord.tones.map((pc) => noteName(spellMidi(60 + mod(pc - 60, 12), jam.context))).join(', ');
  const landing = chord.tones.includes(mod(last, 12))
    ? `You answered with ${answer.length} notes and landed on ${name(last)}, a chord tone of ${chord.symbol}.`
    : `You landed on ${name(last)}. Try ending on ${tones}: the notes of ${chord.symbol}.`;
  const beat = rhythm ? rhythmFeedback(rhythm) : '';
  return beat ? `${landing} ${beat}` : landing;
}

/**
 * Call and response over a running jam: on every other chord the app plays a short phrase, and on the
 * chord after it the player answers. Driven by the jam's clock through `listener`.
 */
export function useCallResponse(jam: Jam, mode: CallMode, onJudged?: (r: CallResult) => void): CallView {
  const [phase, setPhase] = useState<CallView['phase']>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [lit, setLit] = useState<Map<number, 'hit'>>(() => new Map());
  const st = useRef<CallState>(fresh());
  const cur = useRef({ jam, mode, onJudged });
  cur.current = { jam, mode, onJudged };
  const timers = useRef<number[]>([]);

  const listener = useMemo<JamListener>(() => {
    const light = (m: number, on: boolean): void => setLit((prev) => {
      const next = new Map(prev);
      if (on) next.set(m, 'hit'); else next.delete(m);
      return next;
    });
    const judge = (): void => {
      const s = st.current;
      if (!s.answering) return;
      s.answering = false;
      const { mode: m, jam: j, onJudged: report } = cur.current;
      if (m === 'off') return;
      const timed = s.answerAt.length === s.answer.length;
      const rhythm = timed ? { call: s.phrase.map((n) => n.beat - s.callBar), answer: s.answerAt.map((b) => b - s.answerBar) } : undefined;
      setFeedback(callFeedback(m, j, s.call, s.answer, s.answerChord, rhythm));
      const echo = echoScore(s.call, s.answer);
      report?.({ mode: m, answered: s.answer.length > 0, matched: echo.matched, total: echo.total });
    };
    return {
      segment(index, beat) {
        const { jam: j, mode: m } = cur.current;
        if (m === 'off') return;
        const s = st.current;
        if (s.count++ % 2 === 0) {
          judge();
          s.callBar = beat;
          s.phrase = makePhrase(j, index, s.seed + s.count).map((n) => ({ ...n, beat: beat + n.beat }));
          s.call = s.phrase.map((n) => n.midi);
          s.answerFrom = beat + j.chords[index].beats - EARLY_BEATS;
          setPhase('listen');
        } else {
          s.answerChord = index;
          s.answerBar = beat;
          setPhase('answer');
        }
      },
      frame(playhead, beatMs) {
        const s = st.current;
        for (const n of s.phrase) {
          if (n.played || n.beat > playhead) continue;
          n.played = true;
          audio.noteOn(n.midi, CALL_VELOCITY);
          light(n.midi, true);
          timers.current.push(window.setTimeout(() => { audio.noteOff(n.midi); light(n.midi, false); }, n.dur * beatMs * 0.9));
        }
        if (s.answerFrom != null && playhead >= s.answerFrom) { s.answerFrom = null; s.answer = []; s.answerAt = []; s.answering = true; }
      },
      stop() {
        timers.current.forEach((t) => clearTimeout(t));
        timers.current = [];
        st.current.phrase.forEach((n) => audio.noteOff(n.midi));
        st.current = fresh();
        setPhase(null);
        setLit(new Map());
      },
    };
  }, []);

  // Changing mode starts the call pattern over at the next chord.
  useEffect(() => { listener.stop?.(); setFeedback(null); }, [mode, listener]);

  return {
    phase, feedback, lit, listener,
    onNote: (midi, beat) => {
      const s = st.current;
      if (!s.answering) return;
      s.answer.push(midi);
      if (beat != null) s.answerAt.push(beat);
    },
  };
}
