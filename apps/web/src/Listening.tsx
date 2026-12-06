import { type ReactElement, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type DrillTemplate, type EarAnswer, type EarQuestion, HAND_LABEL, type HandChoice, type Quality, earAccuracy, earMarks, earRound, earSound, expand,
} from '@ppt/curriculum';
import { seeded } from '@ppt/gates';
import { noteName, parseNote, spellMidi } from '@ppt/theory';
import { type KeyMark, Keyboard, keyNamer } from '@ppt/ui';
import { type Playing, playHeard } from './earPlayer';
import { useNotes } from './hooks';
import { keysBaseFor } from './keysBase';
import { fitHint, spanOf, useKeyRange } from './keyRange';
import { keyboard, pointer } from './services';
import { useShortcuts } from './shortcuts';

/** Where a question is: waiting for the first Play, sounding, waiting for the answer, or answered (practice shows the mark). */
type Phase = 'start' | 'playing' | 'answer' | 'marked';
const NO_FLASH = new Map<number, 'hit' | 'wrong'>();
/** Pause before the next question plays by itself. */
const NEXT_PAUSE_MS = 700;
const TIP: Record<Quality, string> = {
  major: 'Major has the brighter third, two whole steps above the key note.',
  minor: 'Minor has the darker third, a key lower than in major.',
};

export interface EarRoundProps {
  template: DrillTemplate;
  keyName: string;
  hand: HandChoice;
  /** The same seed gives the same questions, so a test item left half way can be rebuilt. */
  seed: number;
  /** A test item: no marks until the end, and one extra listen to each question. */
  test?: boolean;
  /** Above the question, e.g. "Item 3 of 10 · Listening". */
  eyebrow?: ReactNode;
  /** When the last question is answered, with the share of marks. */
  onDone: (accuracy: number) => void;
}

/** One round of a listening drill: the app plays, the player says major or minor, or plays the tune back. */
export function EarRound({ template, keyName, hand, seed, test = false, eyebrow, onDone }: EarRoundProps): ReactElement {
  const questions = useMemo(() => earRound(template, keyName, hand, seeded(seed)), [template, keyName, hand, seed]);
  // The key's five-finger position: fingers for showing a tune afterwards, and where the computer keyboard sits.
  const position = useMemo(() => expand(template, keyName, hand), [template, keyName, hand]);
  useEffect(() => { keyboard.base = keysBaseFor(position.steps); }, [position]);
  const nameOf = useMemo(() => keyNamer(position.context), [position]);
  const { device, view } = useKeyRange();
  const tuneSpan = useMemo(() => (template.recipe.kind === 'playBack' ? spanOf(position.steps.map((s) => s.expect[0].midi)) : null), [template, position]);
  const rangeHint = fitHint(device, tuneSpan, !test);
  const spell = useCallback((m: number) => noteName(spellMidi(m, position.context)), [position]);

  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(EarAnswer | null)[]>([]);
  const [phase, setPhase] = useState<Phase>('start');
  const [sounding, setSounding] = useState(false);
  const [played, setPlayed] = useState<number[]>([]);
  const [extra, setExtra] = useState(0);
  /** The last question is answered and the round reported: nothing more happens. */
  const [over, setOver] = useState(false);
  const phaseRef = useRef(phase), playedRef = useRef(played);
  phaseRef.current = phase;
  const sound = useRef<Playing | null>(null), timers = useRef<number[]>([]);
  const q = questions[index];

  const hush = useCallback(() => {
    sound.current?.stop(); sound.current = null;
    timers.current.forEach(clearTimeout); timers.current = [];
    setSounding(false);
  }, []);
  useEffect(() => hush, [hush]);

  const play = useCallback((question: EarQuestion, again: boolean) => {
    hush();
    const p = playHeard(earSound(question, again));
    sound.current = p;
    setSounding(true);
    setPhase((ph) => (ph === 'marked' ? ph : 'playing'));
    timers.current.push(window.setTimeout(() => {
      sound.current = null;
      setSounding(false);
      setPhase((ph) => (ph === 'playing' ? 'answer' : ph));
    }, p.ms));
  }, [hush]);

  const next = (given: (EarAnswer | null)[]): void => {
    hush();
    if (over) return;
    if (index + 1 >= questions.length) { setOver(true); onDone(earAccuracy(questions, given)); return; }
    const n = index + 1;
    setIndex(n); setPlayed([]); playedRef.current = []; setExtra(0); setPhase('playing'); phaseRef.current = 'playing';
    timers.current.push(window.setTimeout(() => play(questions[n], false), NEXT_PAUSE_MS));
  };

  const answer = (a: EarAnswer): void => {
    if (phaseRef.current !== 'answer' && phaseRef.current !== 'playing') return;
    const given = [...answers];
    given[index] = a;
    setAnswers(given);
    if (test) next(given);
    else { hush(); setPhase('marked'); phaseRef.current = 'marked'; }
  };

  // A tune is answered by playing it: notes count once the app has finished playing.
  const down = useNotes((e) => {
    if (e.kind !== 'on' || q.kind !== 'tune' || phaseRef.current !== 'answer') return;
    const notes = [...playedRef.current, e.midi];
    playedRef.current = notes;
    setPlayed(notes);
    if (notes.length >= q.tune.length) answer(notes);
  });

  const canHearAgain = !sounding && !over && (test ? phase === 'answer' && extra < 1 : phase === 'answer' || phase === 'marked');
  const hearAgain = (): void => { setExtra((n) => n + 1); play(q, true); };
  const clear = (): void => { playedRef.current = []; setPlayed([]); };
  useShortcuts({
    Space: () => {
      if (phase === 'start') play(q, false);
      else if (phase === 'marked' && !over) next(answers);
    },
  });

  const key = noteName(parseNote(keyName));
  const handWord = HAND_LABEL[hand].toLowerCase();
  const recipe = template.recipe;
  const heading = q.kind === 'quality' ? 'Major or minor?' : 'Play it back';
  const what = recipe.kind === 'hearQuality'
    ? recipe.of === 'five' ? 'A five-finger pattern, then its chord. Is it major or minor?' : 'A triad of the key, one note at a time and then together. Is it major or minor?'
    : `First the key chord of ${key} major, then a tune of ${q.kind === 'tune' ? q.tune.length : 0} notes, twice. Play it back with your ${handWord}: it starts on the key note, ${key}.`;

  const given = answers[index] ?? null;
  const marks = earMarks(q, given);
  const status = phase === 'start' ? 'Press Play (or Space) to hear the first question.'
    : sounding ? 'Listen…'
    : phase === 'answer' ? (q.kind === 'quality' ? 'Major or minor?' : played.length ? `${played.length} of ${q.tune.length} notes` : 'Your turn: play it back.')
    : q.kind === 'quality'
      ? (marks.right ? `✓ Right: ${q.name}.` : `✗ It was ${q.answer}: ${q.name}. ${TIP[q.answer]}`)
      : (marks.right === marks.total ? `✓ All ${marks.total} notes: ${q.names.join(' ')}.`
        : `✗ ${marks.right} of ${marks.total} notes. The tune was ${q.names.join(' ')}; you played ${(Array.isArray(given) ? given : []).map(spell).join(' ') || 'nothing'}.`);

  // After a tune is marked in practice, light it on the keys with its fingers.
  const lit = new Map<number, KeyMark>();
  if (!test && phase === 'marked' && q.kind === 'tune') {
    const fingerOf = new Map(position.steps.map((s) => [s.expect[0].midi, s.expect[0]]));
    for (const n of q.tune) { const e = fingerOf.get(n.midi); lit.set(n.midi, { state: 'target', hand: e?.hand ?? 'R', finger: e?.finger ?? 1 }); }
  }
  const last = index + 1 >= questions.length;

  return (
    <>
      <section className="card ear" aria-labelledby="ear-heading">
        {eyebrow ? <div className="eyebrow">{eyebrow}</div> : null}
        <h2 id="ear-heading" className="ear-heading">{heading}</h2>
        <p className="ear-what">{what}</p>
        <ol className="ear-dots" aria-label={`Question ${index + 1} of ${questions.length}`}>
          {questions.map((x, i) => {
            const a = answers[i] ?? null, done = i < index || (i === index && phase === 'marked');
            const cls = i === index && !done ? 'now' : !done ? '' : test ? 'done' : earMarks(x, a).right === earMarks(x, a).total ? 'ok' : 'miss';
            return <li key={i} className={cls} />;
          })}
        </ol>
        <p className={`ear-status${phase === 'marked' ? (marks.right === marks.total ? ' ok' : ' miss') : ''}`} aria-live="polite">{status}</p>
        {q.kind === 'quality' ? (
          <div className="seg ear-answers" role="group" aria-label="Your answer">
            {(['major', 'minor'] as Quality[]).map((v) => (
              <button key={v} aria-pressed={given === v} disabled={phase !== 'answer' && phase !== 'playing'} onClick={() => answer(v)}>{v === 'major' ? 'Major' : 'Minor'}</button>
            ))}
          </div>
        ) : (
          <div className="ear-notes" aria-hidden="true">
            {q.tune.map((_, i) => <span key={i} className={i < played.length || phase === 'marked' ? 'on' : ''} />)}
          </div>
        )}
        <div className="actions">
          {phase === 'start' ? <button className="btn primary" onClick={() => play(q, false)}>Play</button> : null}
          {phase !== 'start' ? (
            <button className="btn" disabled={!canHearAgain} onClick={hearAgain} title={test ? 'One more listen to each question' : 'Play it again'}>
              {test ? (extra ? 'Heard again' : 'Hear it once more') : 'Hear it again'}
            </button>
          ) : null}
          {!test && q.kind === 'tune' && phase === 'answer' && played.length ? <button className="btn" onClick={clear}>Start again</button> : null}
          {!test && phase === 'marked' && !over ? <button className="btn primary" onClick={() => next(answers)}>{last ? 'Finish' : 'Next question'}</button> : null}
        </div>
      </section>
      <section className="card">
        {rangeHint ? <p className="kb-hint" role="status">{rangeHint}</p> : null}
        <Keyboard range={view} playable={device} marks={lit} pressed={down} flash={NO_FLASH} showNames={lit.size > 0} showFingers={lit.size > 0} nameOf={nameOf}
          onPress={(m) => pointer.press(m)} onRelease={(m) => pointer.release(m)} />
        <p className="note">
          {q.kind === 'tune' ? 'Play the tune back once it has finished. Notes played while it plays are not counted. ' : ''}
          {test ? 'No marks until the end: the first answer counts.' : 'Space plays the first question and goes to the next one.'}
        </p>
      </section>
    </>
  );
}
