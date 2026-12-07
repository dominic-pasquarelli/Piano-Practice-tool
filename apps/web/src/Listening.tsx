import { type ReactElement, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type ChordsQuestion, type DrillTemplate, EAR_BPM, type EarAnswer, type EarQuestion, HAND_LABEL, HEARD_CHORDS, HEARD_WORD, type HandChoice, type HeardAnswer,
  type IntervalQuestion, type Quality, type TouchFeature, type TouchQuestion, chordsToName, countBars, earAccuracy, earClicks, earMarks, earRound, earSound,
  expand, minorTonic, notesToAnswer, playedInterval, tapBeats, touchAnswer, touchChoices,
} from '@ppt/curriculum';
import { seeded } from '@ppt/gates';
import { CHORD_NAME, type ChordQuality, intervalOf, intervalsText, noteName, parseNote, spellMidi } from '@ppt/theory';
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
  6: 'A tritone is three whole steps, fa up to ti: it splits the octave in half and sounds restless, wanting to resolve.',
  7: 'A perfect 5th is do to sol, the first and last notes of the five-finger pattern: open and hollow.',
  8: 'A minor 6th is mi up to the do above: a major 3rd turned upside down.',
  9: 'A major 6th is do up to la, the sixth note of the major scale: a minor 3rd turned upside down.',
  10: 'A minor 7th is sol up to the fa above, the top of a dominant 7th chord: a whole step short of the octave.',
  11: 'A major 7th is do up to ti, a half step short of the octave: it leans hard up to the do above.',
  12: 'An octave is the same note name, eight notes higher or lower: the two almost sound like one.',
};
/** What to listen for in each kind of chord, from what the player has already played. */
const CHORD_QUALITY_TIP: Partial<Record<ChordQuality, string>> = {
  major: 'A major chord is bright and settled: a major 3rd, then a minor 3rd on top.',
  minor: 'A minor chord is darker: a minor 3rd, then a major 3rd on top.',
  augmented: 'An augmented chord is two major 3rds stacked: bright but uneasy, as if it is stretching upward.',
  dim7: 'A diminished 7th stacks minor 3rds all the way up: the most tense of them, as if it could go anywhere next.',
  dom7: 'A dominant 7th is a major chord with a minor 7th on top. It sounds unfinished and pulls onward, like V7 going home to I.',
  maj7: 'A major 7th is a major chord with a major 7th on top, a half step below the root: soft and dreamy, with no pull.',
  min7: 'A minor 7th is a minor chord with a minor 7th on top: mellow, darker than the dominant 7th and without its pull.',
  m7b5: 'A half-diminished 7th is a diminished triad with a minor 7th on top: dark and tense, like iiø7 in a minor key.',
};
/** What each way of playing sounds like, and its mark, for when it was missed. */
const TOUCH_TIP: Record<HeardAnswer, string> = {
  loud: 'Loud (forte, f): each note struck firmly, so the sound is full and bright.',
  soft: 'Soft (piano, p): each note struck gently, so the sound is quiet and mellow.',
  louder: 'Getting louder (crescendo): each note a little stronger than the one before.',
  softer: 'Getting softer (diminuendo): each note a little gentler than the one before.',
  suddenlySoft: 'Loud, then suddenly soft: the change comes all at once, half way through, like an echo.',
  suddenlyLoud: 'Soft, then suddenly loud: the change comes all at once, half way through.',
  smooth: 'Smooth (legato): each note held until the next begins, with no gap between them.',
  detached: 'Detached (staccato): each note let go early, with a little silence before the next.',
  slower: 'Getting slower (ritardando, rit.): after the first notes set the beat, each beat a little longer than the one before.',
  same: 'Steady: every beat the same length, from the first note to the last.',
  faster: 'Getting faster (accelerando, accel.): after the first notes set the beat, each beat a little shorter than the one before.',
};
/** What a touch question asks about, in ABRSM's words and plain ones. */
const FEATURE_NAME: Record<TouchFeature, string> = { dynamics: 'Dynamics: how loud', articulation: 'Articulation: how the notes join', tempo: 'Tempo: how fast' };
/** Each thing a touch question asks, as a short question and as what to listen for. */
const FEATURE_ASK: Record<TouchFeature, { short: string; say: string }> = {
  dynamics: { short: 'how loud', say: 'how loud it is, or how its loudness changes' },
  articulation: { short: 'smooth or detached', say: 'whether its notes are smooth or detached' },
  tempo: { short: 'getting slower or faster', say: 'whether it gets slower or faster after its first notes, or stays steady' },
};
/** A name to start a sentence or a button: "Minor 3rd", "Dominant 7th". */
const capital = (s: string): string => s[0].toUpperCase() + s.slice(1);
/** "a minor 3rd", "an octave", "an augmented". */
const an = (s: string): string => `${/^[aeiou]/.test(s) ? 'an' : 'a'} ${s}`;
const intervalLabel = (semitones: number): string => capital(intervalOf(semitones).name);
const anInterval = (semitones: number): string => an(intervalOf(semitones).name);
/** A list of choices in words: "major, minor or dominant 7th". */
const orList = (words: string[]): string => (words.length > 1 ? `${words.slice(0, -1).join(', ')} or ${words[words.length - 1]}` : words.join(''));
/** Numerals read out by screen readers, which would otherwise say "I V" as letters and "i" as "eye". */
const SPOKEN: Record<string, string> = { I: 'one', IV: 'four', V: 'five', i: 'minor one', iv: 'minor four' };
const progressionText = (ns: string[]): string => ns.join(' – ');

/** The numerals the player said for each chord, the given ones filled in: I – IV – ? – ?. */
const saidFor = (q: ChordsQuestion, named: string[]): (string | undefined)[] =>
  q.numerals.map((n, i) => { const k = q.asked.indexOf(i); return k < 0 ? n : named[k]; });

export interface ChoicesProps<T extends string | number> {
  /** What the choices answer, for screen readers. Default: "Your answer". */
  name?: string;
  choices: T[];
  label: (choice: T) => string;
  /** The player's answer, if any. */
  given: unknown;
  /** Once marked, the right choice is shown as right and a wrong answer struck through. */
  marked: boolean;
  right: T;
  disabled: boolean;
  onPick: (choice: T) => void;
}

/** Answers to pick one of, as buttons: an interval's name, a chord's kind. */
function Choices<T extends string | number>({ name = 'Your answer', choices, label, given, marked, right, disabled, onPick }: ChoicesProps<T>): ReactElement {
  return (
    <div className="ear-choices" role="group" aria-label={name}>
      {choices.map((c) => {
        const shown = !marked ? '' : c === right ? 'right' : given === c ? 'wrong' : '';
        return <button key={c} className={`btn ${shown}`} aria-pressed={given === c} disabled={disabled} onClick={() => onPick(c)}>{label(c)}</button>;
      })}
    </div>
  );
}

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

  // How a tune was played is answered by picking one answer for each thing asked, in any order; a pick can be changed
  // until every thing asked has one.
  const pickTouch = (i: number, choice: string): void => {
    if (q.kind !== 'touch' || (phaseRef.current !== 'answer' && phaseRef.current !== 'playing')) return;
    const picks = [...namedRef.current];
    picks[i] = choice;
    namedRef.current = picks;
    setNamed(picks);
    if (q.asked.every((_, k) => picks[k])) answer(picks);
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
    : q.kind === 'interval' ? 'Which interval?' : q.kind === 'chordQuality' ? 'What kind of chord?' : q.kind === 'touch' ? touchHeading(q)
    : chordsToName(q) === 1 ? 'Which chord?' : 'Which chords?';
  const what = recipe.kind === 'hearQuality'
    ? recipe.of === 'five' ? 'A five-finger pattern, then its chord. Is it major or minor?' : 'A triad of the key, one note at a time and then together. Is it major or minor?'
    : q.kind === 'rhythm'
      ? `A bar of clicks counts you in, then a rhythm of ${q.onsets.length} notes on one key. Tap it back on any key, at your own speed.`
    : q.kind === 'interval' ? intervalWhat(q)
    : q.kind === 'chordQuality' ? `A chord, its notes played together once, with its root at the bottom. Name it: ${orList(q.choices.map((c) => CHORD_NAME[c]))}.`
    : q.kind === 'touch' ? touchWhat(q)
    : q.kind === 'chords' ? chordsWhat(q, q.mode === 'minor' ? noteName(parseNote(minorTonic(keyName))) : key)
      : `First the key chord of ${key} major, then a tune of ${q.kind === 'tune' ? q.tune.length : 0} notes, twice. Play it back with your ${handWord}: it starts on the key note, ${key}.`;

  const given = answers[index] ?? null;
  const marks = earMarks(q, given);
  const status = phase === 'start' ? 'Press Play (or Space) to hear the first question.'
    : sounding ? 'Listen…'
    : phase === 'answer' ? answerPrompt(q, played.length, named.filter(Boolean).length)
    : markedText(q, given, marks, spell);

  // After a tune is marked in practice, light it on the keys with its fingers; after an interval or a chord, its notes.
  const lit = new Map<number, KeyMark>();
  const heardNotes = q.kind === 'interval' || q.kind === 'chordQuality' ? q : null;
  if (!test && phase === 'marked' && heardNotes) for (const m of heardNotes.midis) lit.set(m, { state: 'target', hand: 'R' });
  // Those keys are named as the question spells them (G♭ above E♭, not F♯); the other keys stay blank.
  const labelOf = heardNotes ? (m: number): string => heardNotes.names[heardNotes.midis.indexOf(m)] ?? '' : nameOf;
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
            <Choices choices={q.choices} label={intervalLabel} given={given} marked={phase === 'marked'} right={q.semitones}
              disabled={phase !== 'answer' && phase !== 'playing'} onPick={answer} />
            <div className="ear-play">
              <span>Or play it back on the keys, from any note</span>
              <span className="ear-notes" aria-hidden="true">
                {[0, 1].map((i) => <span key={i} className={i < played.length || (phase === 'marked' && Array.isArray(given)) ? 'on' : ''} />)}
              </span>
            </div>
          </>
        ) : q.kind === 'chordQuality' ? (
          <Choices choices={q.choices} label={(c) => capital(CHORD_NAME[c])} given={given} marked={phase === 'marked'} right={q.quality}
            disabled={phase !== 'answer' && phase !== 'playing'} onPick={answer} />
        ) : q.kind === 'touch' ? (
          <div className="ear-touch">
            {q.asked.map((f, i) => (
              <div key={f}>
                {q.asked.length > 1 ? <p className="ear-ask" aria-hidden="true">{FEATURE_NAME[f]}</p> : null}
                <Choices name={FEATURE_NAME[f]} choices={touchChoices(q, f)} label={(c) => capital(HEARD_WORD[c])}
                  given={phase === 'marked' && Array.isArray(given) ? given[i] : named[i]} marked={phase === 'marked'} right={touchAnswer(q, f)}
                  disabled={phase !== 'answer' && phase !== 'playing'} onPick={(c) => pickTouch(i, c)} />
              </div>
            ))}
          </div>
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
          {q.kind === 'chordQuality' && !test ? 'Once you answer, the chord\'s notes light up on the keys: try playing it, and the others, yourself. ' : ''}
          {q.kind === 'touch' ? 'Answer with the buttons: notes you play are not counted here. ' : ''}
          {test ? 'No marks until the end: the first answer counts.' : 'Space plays the first question and goes to the next one.'}
        </p>
      </section>
    </>
  );
}

/** The heading of a touch question: what it asks. */
function touchHeading(q: TouchQuestion): string {
  if (q.asked.length > 1) return 'How was it played?';
  return q.asked[0] === 'dynamics' ? 'Loud or soft?' : 'Smooth or detached?';
}

/** What a touch question plays and asks. */
function touchWhat(q: TouchQuestion): string {
  if (q.asked.length > 1) return `A short tune. Say ${q.asked.map((f) => FEATURE_ASK[f].say).join(', and ')}.`;
  return q.asked[0] === 'dynamics'
    ? 'A short tune. Listen to how hard the notes are struck: is it loud or soft?'
    : 'A short tune. Listen to how the notes join: smooth, each held into the next, or detached, each let go early?';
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
  if (q.kind === 'chordQuality') return q.choices.length > 4 ? 'Which kind of chord?' : `${capital(orList(q.choices.map((c) => CHORD_NAME[c])))}?`;
  if (q.kind === 'tune') return notes ? `${notes} of ${q.tune.length} notes` : 'Your turn: play it back.';
  if (q.kind === 'touch') {
    if (q.asked.length === 1) return touchHeading(q);
    return chords ? `${chords} of ${q.asked.length} answered` : `${capital(q.asked.map((f) => FEATURE_ASK[f].short).join(', and '))}?`;
  }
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
  if (q.kind === 'chordQuality') {
    const heard = `${q.symbol} (${q.names.join(' ')}), ${an(CHORD_NAME[q.quality])} chord`;
    if (all) return `✓ Right: ${heard}.`;
    const said = typeof given === 'string' ? `you said ${CHORD_NAME[given as ChordQuality] ?? given}` : 'no answer';
    return `✗ It was ${heard}; ${said}. ${CHORD_QUALITY_TIP[q.quality] ?? ''}`.trim();
  }
  if (q.kind === 'touch') {
    const said = Array.isArray(given) ? given.map(String) : [];
    const heard = q.asked.map((f) => HEARD_WORD[touchAnswer(q, f)]).join(', and ');
    if (all) return `✓ Right: ${heard}.`;
    const answered = q.asked.map((_, i) => HEARD_WORD[said[i] as HeardAnswer] ?? 'nothing').join(', and ');
    const tips = q.asked.filter((f, i) => said[i] !== touchAnswer(q, f)).map((f) => TOUCH_TIP[touchAnswer(q, f)]);
    return `✗ It was ${heard}; you said ${answered}. ${tips.join(' ')}`;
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
