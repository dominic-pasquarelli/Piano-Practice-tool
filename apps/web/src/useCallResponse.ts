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
/** Call notes sound for this much of their length, so repeated notes are heard as two. */
const GATE = 0.9;

/** A chord planned ahead of being reached: a call bar carries its phrase, an answer bar none. */
interface CallBar {
  /** Beat the bar starts on. */
  beat: number;
  chord: number;
  /** The call, in beats from the start of the jam. */
  phrase: PhraseNote[] | null;
}

interface CallState {
  /** Chords planned since calls started: even ones carry a call, odd ones the answer. */
  count: number;
  seed: number;
  /** Bars planned (and their calls scheduled) but not reached yet. */
  plan: CallBar[];
  /** Call notes not yet scheduled to start, and ones started but not yet scheduled to stop. */
  waiting: PhraseNote[];
  ringing: PhraseNote[];
  /** Call notes to light on the keys while they sound. */
  shown: PhraseNote[];
  /** The call being answered, and its notes. */
  phrase: PhraseNote[];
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
  count: 0, seed: Math.floor(Math.random() * 1e9), plan: [], waiting: [], ringing: [], shown: [], phrase: [], call: [], answer: [],
  answerAt: [], callBar: 0, answerBar: 0, answerFrom: null, answering: false, answerChord: 0,
});
const endOf = (n: PhraseNote): number => n.beat + n.dur * GATE;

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
 * chord after it the player answers. Driven by the jam's clock through `listener`: calls are planned and
 * their notes scheduled on the audio clock a little ahead (`schedule`); the phase, the lit keys and the
 * judging follow the playhead (`segment`, `frame`).
 */
export function useCallResponse(jam: Jam, mode: CallMode, onJudged?: (r: CallResult) => void): CallView {
  const [phase, setPhase] = useState<CallView['phase']>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [lit, setLit] = useState<Map<number, 'hit'>>(() => new Map());
  const st = useRef<CallState>(fresh());
  const cur = useRef({ jam, mode, onJudged });
  cur.current = { jam, mode, onJudged };

  const listener = useMemo<JamListener>(() => {
    let litKey = '';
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
      schedule(span, segments, at) {
        const { jam: j, mode: m } = cur.current;
        if (m === 'off') return;
        const s = st.current;
        for (const seg of segments) {
          const isCall = s.count++ % 2 === 0;
          const phrase = isCall ? makePhrase(j, seg.index, s.seed + s.count).map((n) => ({ ...n, beat: seg.beat + n.beat })) : null;
          s.plan.push({ beat: seg.beat, chord: seg.index, phrase });
          if (phrase) { s.waiting.push(...phrase); s.shown.push(...phrase); }
        }
        // Start and stop the call notes that fall in this stretch, in time order (a repeated note stops before it starts again).
        const starting = s.waiting.filter((n) => n.beat < span.to);
        s.waiting = s.waiting.filter((n) => n.beat >= span.to);
        s.ringing.push(...starting);
        const events = [
          ...starting.map((n) => ({ beat: n.beat, on: true, n })),
          ...s.ringing.filter((n) => endOf(n) < span.to).map((n) => ({ beat: endOf(n), on: false, n })),
        ].sort((a, b) => a.beat - b.beat || Number(a.on) - Number(b.on));
        for (const e of events) {
          if (e.on) audio.call.noteOn(e.n.midi, CALL_VELOCITY, at(e.beat));
          else audio.call.noteOff(e.n.midi, at(e.beat));
        }
        s.ringing = s.ringing.filter((n) => endOf(n) >= span.to);
      },
      segment(index, beat) {
        const { jam: j, mode: m } = cur.current;
        const s = st.current;
        while (s.plan.length && s.plan[0].beat < beat) s.plan.shift();
        const bar = s.plan[0]?.beat === beat ? s.plan.shift() : undefined;
        if (m === 'off' || !bar) return;                     // calls start with the first chord planned after switching on
        if (bar.phrase) {
          judge();
          s.callBar = beat;
          s.phrase = bar.phrase;
          s.call = bar.phrase.map((n) => n.midi);
          s.answerFrom = beat + j.chords[index].beats - EARLY_BEATS;
          setPhase('listen');
        } else {
          s.answerChord = bar.chord;
          s.answerBar = beat;
          setPhase('answer');
        }
      },
      frame(playhead) {
        const s = st.current;
        s.shown = s.shown.filter((n) => endOf(n) > playhead);
        const now = s.shown.filter((n) => n.beat <= playhead).map((n) => n.midi);
        const key = now.join(',');
        if (key !== litKey) { litKey = key; setLit(new Map(now.map((m) => [m, 'hit' as const]))); }
        if (s.answerFrom != null && playhead >= s.answerFrom) { s.answerFrom = null; s.answer = []; s.answerAt = []; s.answering = true; }
      },
      stop() {
        audio.call.allOff();                                          // including notes due to start or stop later
        st.current = fresh();
        litKey = '';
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
