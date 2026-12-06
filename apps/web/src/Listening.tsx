import { type ReactElement, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type ChordsQuestion, type DrillTemplate, EAR_BPM, type EarAnswer, type EarQuestion, HAND_LABEL, HEARD_CHORDS, type HandChoice, type IntervalQuestion, type Quality, chordsToName,
  countBars, earAccuracy, earClicks, earMarks, earRound, earSound, expand, minorTonic, notesToAnswer, playedInterval, tapBeats,
} from '@ppt/curriculum';
import { seeded } from '@ppt/gates';
import { intervalOf, intervalsText, noteName, parseNote, spellMidi } from '@ppt/theory';
import { type KeyMark, Keyboard, keyNamer } from '@ppt/ui';
import { type Playing, playHeard } from './earPlayer';
import { useNotes } from './hooks';
import { keysBaseFor } from './keysBase';
import { fitHint, spanOf, useKeyRange } from './keyRange';
import { keyboard, pointer } from './services';
import { useActions } from './actions';

/** Where a question is: waiting for the first Play, sounding, waiting for the answer, or answered (practice shows the mark). */
type Phase = 'start' | 'playing' | 'answer' | 'marked';
const NO_FLASH = new Map<number, 'hit' | 'wrong'>();
/** Pause before the next question plays by itself. */
const NEXT_PAUSE_MS = 700;
const TIP: Record<Quality, string> = {
  major: 'Major has the brighter third, two whole steps above the key note.',
  minor: 'Minor has the darker third, a key lower than in major.',
};
const CHORD_TIP: Record<ChordsQuestion['mode'], string> = {
  major: 'V pulls strongly back to I; IV is gentler, like the "A-men" at the end of a hymn.',
  minor: 'V is the major chord: its raised seventh pulls up to the key note. iv is minor, darker and gentler.',
};
/** What to listen for in each interval, from notes the player already knows (do re mi in the major scale). */
const INTERVAL_TIP: Record<number, string> = {
  1: 'A minor 2nd is the smallest step, between next-door keys: mi to fa in the major scale.',
  2: 'A major 2nd is a whole step: do to re, the first two notes of the five-finger pattern.',
  3: 'A minor 3rd is the darker third: the first and third notes of the minor five-finger pattern.',
  4: 'A major 3rd is the brighter third: do to mi, the first and third notes of the major five-finger pattern.',
  5: 'A perfect 4th is do to fa, or sol up to the do above, like a bass line going from V home to I.',
  7: 'A perfect 5th is do to sol, the first and last notes of the five-finger pattern: open and hollow.',
  8: 'A minor 6th is mi up to the do above: a major 3rd turned upside down.',
  9: 'A major 6th is do up to la, the sixth note of the major scale: a minor 3rd turned upside down.',
  12: 'An octave is the same note name, eight notes higher or lower: the two almost sound like one.',
};
/** An interval's name to start a sentence or a button: "Minor 3rd". */
const intervalLabel = (semitones: number): string => { const n = intervalOf(semitones).name; return n[0].toUpperCase() + n.slice(1); };
/** "a minor 3rd", "an octave". */
const anInterval = (semitones: number): string => { const n = intervalOf(semitones).name; return `${/^[aeiou]/.test(n) ? 'an' : 'a'} ${n}`; };
/** Numerals read out by screen readers, which would otherwise say "I V" as letters and "i" as "eye". */
const SPOKEN: Record<string, string> = { I: 'one', IV: 'four', V: 'five', i: 'minor one', iv: 'minor four' };
const progressionText = (ns: string[]): string => ns.join(' – ');

/** The numerals the player said for each chord, the given ones filled in: I – IV – ? – ?. */
const saidFor = (q: ChordsQuestion, named: string[]): (string | undefined)[] =>
  q.numerals.map((n, i) => { const k = q.asked.indexOf(i); return k < 0 ? n : named[k]; });

/** A progression with the chords named so far: I – IV – ? – ?. */
function ChordSlots({ q, named, reveal }: { q: ChordsQuestion; named: string[]; reveal: boolean }): ReactElement {
  const said = saidFor(q, named);
  return (
    <ol className="ear-chords" aria-label="The chords">
      {q.numerals.map((n, i) => {
        const asked = q.asked.includes(i), given = said[i];
        const cls = !asked ? 'given' : reveal ? (given === n ? 'ok' : 'miss') : given ? 'on' : '';
        return <li key={i} className={cls}>{given ?? (reveal ? n : '?')}{reveal && asked && given !== n ? <span className="ear-was"> {n}</span> : null}</li>;
      })}
    </ol>
  );
}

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
  const [named, setNamed] = useState<string[]>([]);
  const [extra, setExtra] = useState(0);
  /** The last question is answered and the round reported: nothing more happens. */
  const [over, setOver] = useState(false);
  const phaseRef = useRef(phase), playedRef = useRef(played), namedRef = useRef(named);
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
    const p = playHeard(earSound(question, again), EAR_BPM, earClicks(question));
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
    setIndex(n); setPlayed([]); playedRef.current = []; setNamed([]); namedRef.current = []; setExtra(0); setPhase('playing'); phaseRef.current = 'playing';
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

  // A tune is answered by playing it, a rhythm by tapping it (when each key went down), an interval by naming it or
  // by playing its two notes from any key: notes count once the app has finished playing.
  const down = useNotes((e) => {
    if (e.kind !== 'on' || (q.kind !== 'tune' && q.kind !== 'rhythm' && q.kind !== 'interval') || phaseRef.current !== 'answer') return;
    const notes = [...playedRef.current, q.kind === 'rhythm' ? e.time : e.midi];
    playedRef.current = notes;
    setPlayed(notes);
    if (notes.length >= notesToAnswer(q)) answer(notes);
  });

  // A progression is answered by naming its chords after the first, in order.
  const name = (numeral: string): void => {
    if (q.kind !== 'chords' || (phaseRef.current !== 'answer' && phaseRef.current !== 'playing')) return;
    const all = [...namedRef.current, numeral];
    namedRef.current = all;
    setNamed(all);
    if (all.length >= chordsToName(q)) answer(all);
  };

  const canHearAgain = !sounding && !over && (test ? phase === 'answer' && extra < 1 : phase === 'answer' || phase === 'marked');
  const hearAgain = (): void => { setExtra((n) => n + 1); play(q, true); };
  const clear = (): void => { playedRef.current = []; setPlayed([]); namedRef.current = []; setNamed([]); };
  useActions({
    start: () => {
      if (phase === 'start') play(q, false);
      else if (phase === 'marked' && !over) next(answers);
    },
  });

  const key = noteName(parseNote(keyName));
  const handWord = HAND_LABEL[hand].toLowerCase();
  const recipe = template.recipe;
  const heading = q.kind === 'quality' ? 'Major or minor?' : q.kind === 'tune' ? 'Play it back' : q.kind === 'rhythm' ? 'Clap it back'
    : q.kind === 'interval' ? 'Which interval?' : chordsToName(q) === 1 ? 'Which chord?' : 'Which chords?';
  const what = recipe.kind === 'hearQuality'
    ? recipe.of === 'five' ? 'A five-finger pattern, then its chord. Is it major or minor?' : 'A triad of the key, one note at a time and then together. Is it major or minor?'
    : q.kind === 'rhythm'
      ? `A bar of clicks counts you in, then a rhythm of ${q.onsets.length} notes on one key. Tap it back on any key, at your own speed.`
    : q.kind === 'interval' ? intervalWhat(q)
    : q.kind === 'chords' ? chordsWhat(q, q.mode === 'minor' ? noteName(parseNote(minorTonic(keyName))) : key)
      : `First the key chord of ${key} major, then a tune of ${q.kind === 'tune' ? q.tune.length : 0} notes, twice. Play it back with your ${handWord}: it starts on the key note, ${key}.`;

  const given = answers[index] ?? null;
  const marks = earMarks(q, given);
  const status = phase === 'start' ? 'Press Play (or Space) to hear the first question.'
    : sounding ? 'Listen…'
    : phase === 'answer' ? answerPrompt(q, played.length, named.length)
    : markedText(q, given, marks, spell);

  // After a tune is marked in practice, light it on the keys with its fingers; after an interval, its two notes.
  const lit = new Map<number, KeyMark>();
  if (!test && phase === 'marked' && q.kind === 'interval') for (const m of q.midis) lit.set(m, { state: 'target', hand: 'R' });
  // An interval's two keys are named as the question spells them (G♭ above E♭, not F♯); the other keys stay blank.
  const labelOf = q.kind === 'interval' ? (m: number): string => q.names[q.midis.indexOf(m)] ?? '' : nameOf;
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
        ) : q.kind === 'interval' ? (
          <>
            <div className="ear-choices" role="group" aria-label="Your answer">
              {q.choices.map((s) => {
                const shown = phase === 'marked' ? (s === q.semitones ? 'right' : given === s ? 'wrong' : '') : '';
                return (
                  <button key={s} className={`btn ${shown}`} aria-pressed={given === s} disabled={phase !== 'answer' && phase !== 'playing'} onClick={() => answer(s)}>
                    {intervalLabel(s)}
                  </button>
                );
              })}
            </div>
            <div className="ear-play">
              <span>Or play it back on the keys, from any note</span>
              <span className="ear-notes" aria-hidden="true">
                {[0, 1].map((i) => <span key={i} className={i < played.length || (phase === 'marked' && Array.isArray(given)) ? 'on' : ''} />)}
              </span>
            </div>
          </>
        ) : q.kind === 'chords' ? (
          <>
            <ChordSlots q={q} named={phase === 'marked' && Array.isArray(given) ? given.map(String) : named} reveal={phase === 'marked'} />
            <div className="seg ear-answers" role="group" aria-label="Your answer">
              {q.choices.map((c) => (
                <button key={c} disabled={phase !== 'answer' && phase !== 'playing'} onClick={() => name(c)}
                  aria-label={`${c} (${SPOKEN[c] ?? c})`}>{c}</button>
              ))}
            </div>
          </>
        ) : (
          <div className="ear-notes" aria-hidden="true">
            {Array.from({ length: notesToAnswer(q) }, (_, i) => <span key={i} className={i < played.length || phase === 'marked' ? 'on' : ''} />)}
          </div>
        )}
        <div className="actions">
          {phase === 'start' ? <button className="btn primary" onClick={() => play(q, false)}>Play</button> : null}
          {phase !== 'start' ? (
            <button className="btn" disabled={!canHearAgain} onClick={hearAgain} title={test ? 'One more listen to each question' : 'Play it again'}>
              {test ? (extra ? 'Heard again' : 'Hear it once more') : 'Hear it again'}
            </button>
          ) : null}
          {!test && phase === 'answer' && (q.kind === 'chords' ? named.length : played.length) ? <button className="btn" onClick={clear}>Start again</button> : null}
          {!test && phase === 'marked' && !over ? <button className="btn primary" onClick={() => next(answers)}>{last ? 'Finish' : 'Next question'}</button> : null}
        </div>
      </section>
      <section className="card">
        {rangeHint ? <p className="kb-hint" role="status">{rangeHint}</p> : null}
        <Keyboard range={view} playable={device} marks={lit} pressed={down} flash={NO_FLASH} showNames={lit.size > 0} showFingers={lit.size > 0 && q.kind === 'tune'} nameOf={labelOf}
          onPress={(m) => pointer.press(m)} onRelease={(m) => pointer.release(m)} />
        <p className="note">
          {q.kind === 'tune' ? 'Play the tune back once it has finished. Notes played while it plays are not counted. ' : ''}
          {q.kind === 'rhythm' ? 'Tap once it has finished. Your speed is up to you: the rhythm is marked, not the tempo. ' : ''}
          {q.kind === 'interval' ? 'To play it back, wait until it has finished, then play the two notes going the same way, from any key. ' : ''}
          {q.kind === 'interval' && !test ? 'Once you answer, the two notes heard light up on the keys, so you can see the distance. ' : ''}
          {test ? 'No marks until the end: the first answer counts.' : 'Space plays the first question and goes to the next one.'}
        </p>
      </section>
    </>
  );
}

/** What a chord question plays and asks, in a key named like "A" (its mode is the question's). */
function chordsWhat(q: ChordsQuestion, key: string): string {
  const [home, sub, dominant] = HEARD_CHORDS[q.mode];
  return chordsToName(q) === 1
    ? `Three chords in ${key} ${q.mode}, played twice: ${home}, then ${sub} or ${dominant}, then ${home} again. Which is the middle one?`
    : `${q.numerals.length} chords in ${key} ${q.mode}, played twice. The first is ${home}, the key chord. Name the others in order: ${home}, ${sub} or ${dominant}.`;
}

/** Two notes played, as an interval: "a major 3rd up", "the same note twice", "14 semitones down". */
function shapeText(semitones: number): string {
  const size = Math.abs(semitones), way = semitones > 0 ? 'up' : 'down';
  return size === 0 ? 'the same note twice' : size <= 12 ? `${anInterval(size)} ${way}` : `${size} semitones ${way}`;
}

/** What an interval question plays and asks. */
function intervalWhat(q: IntervalQuestion): string {
  const heard = `Two notes, one after the other going up or down${q.together ? ', then both together' : ''}.`;
  return q.choices.length === 2
    ? `${heard} Is it ${anInterval(q.choices[0])} or ${anInterval(q.choices[1])}?`
    : `${heard} Name the interval, from ${intervalsText(q.choices)}.`;
}

/** What to do now, while the answer is awaited. */
function answerPrompt(q: EarQuestion, notes: number, chords: number): string {
  if (q.kind === 'quality') return 'Major or minor?';
  if (q.kind === 'interval') {
    if (notes) return `${notes} of 2 notes played`;
    return q.choices.length === 2 ? `${intervalLabel(q.choices[0])} or ${intervalOf(q.choices[1]).name}?` : 'Which interval?';
  }
  if (q.kind === 'tune') return notes ? `${notes} of ${q.tune.length} notes` : 'Your turn: play it back.';
  if (q.kind === 'rhythm') return notes ? `${notes} of ${q.onsets.length} taps` : 'Your turn: tap it back on any key.';
  const n = chordsToName(q);
  if (n === 1) return `Was the middle chord ${q.choices.join(' or ')}?`;
  return chords ? `${chords} of ${n} chords named` : `Name the ${n} chords after the first, in order.`;
}

/** The mark for an answered question, with the right answer when it was missed. */
function markedText(q: EarQuestion, given: EarAnswer | null, marks: { right: number; total: number }, spell: (m: number) => string): string {
  const all = marks.right === marks.total;
  if (q.kind === 'quality') return all ? `✓ Right: ${q.name}.` : `✗ It was ${q.answer}: ${q.name}. ${TIP[q.answer]}`;
  if (q.kind === 'interval') {
    const heard = `${anInterval(q.semitones)} ${q.direction}, ${q.names[0]} to ${q.names[1]}`;
    const notes = Array.isArray(given) ? given.filter((m): m is number => typeof m === 'number') : [];
    const answered = typeof given === 'number' ? `you said ${intervalOf(given).name}`
      : notes.length >= 2 ? `you played ${spell(notes[0])} to ${spell(notes[1])}, ${shapeText(playedInterval(notes)!)}` : 'no answer';
    if (all) return typeof given === 'number' ? `✓ Right: ${heard}.` : `✓ Right: ${heard}; ${answered}.`;
    return `✗ It was ${heard}; ${answered}. ${INTERVAL_TIP[q.semitones] ?? ''}`.trim();
  }
  if (q.kind === 'chords') {
    const heard = `${progressionText(q.numerals)} (${q.names.join(' ')})`;
    const said = Array.isArray(given) ? progressionText(saidFor(q, given.map(String)).map((n) => n ?? '?')) : 'nothing';
    return all ? `✓ Right: ${heard}.` : `✗ It was ${heard}; you said ${said}. ${CHORD_TIP[q.mode]}`;
  }
  const played = (Array.isArray(given) ? given : []).filter((m): m is number => typeof m === 'number');
  if (q.kind === 'rhythm') {
    return all ? `✓ Same rhythm: ${q.counted}.`
      : `✗ ${marks.right} of ${marks.total} notes in rhythm. It went ${q.counted}; you tapped ${played.length ? countBars(tapBeats(q, played), q.meter) : 'nothing'}.`;
  }
  return all ? `✓ All ${marks.total} notes: ${q.names.join(' ')}.`
    : `✗ ${marks.right} of ${marks.total} notes. The tune was ${q.names.join(' ')}; you played ${played.map(spell).join(' ') || 'nothing'}.`;
}
