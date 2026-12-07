import type { CSSProperties, ReactElement } from 'react';
import type { Step, TimeSignature } from '@ppt/exercise-engine';
import { type KeySignature, mod } from '@ppt/theory';
import type { KeyRange } from './geometry';
import { type KeyMark, Keyboard } from './Keyboard';
import { Staff } from './Staff';

/** A lesson page's blocks, ready to draw: words, keys lit and named, a staff, a button to hear something. */
export type LessonBlockView =
  | { kind: 'text'; text: string }
  | { kind: 'keys'; keys: { midi: number; name: string }[]; caption?: string }
  | { kind: 'staff'; steps: Step[]; time: TimeSignature; signature: KeySignature; caption?: string }
  | { kind: 'listen'; caption: string };

/** The keys a lit keyboard shows: whole octaves, C to B, around its keys. */
export function litRange(keys: number[]): KeyRange {
  const lo = Math.min(...keys), hi = Math.max(...keys);
  return { lo: lo - mod(lo, 12), hi: hi - mod(hi, 12) + 11 };
}

/** Keys lit and named, on a keyboard as wide as their octaves. */
export function LitKeys({ keys, onPress, onRelease }: { keys: { midi: number; name: string }[]; onPress?: (midi: number) => void; onRelease?: (midi: number) => void }): ReactElement {
  const range = litRange(keys.map((k) => k.midi));
  const marks = new Map<number, KeyMark>(keys.map((k) => [k.midi, { state: 'target', hand: 'R' }]));
  const names = new Map(keys.map((k) => [k.midi, k.name]));
  return (
    <div className="lit-keys" style={{ '--octaves': (range.hi + 1 - range.lo) / 12 } as CSSProperties}>
      <Keyboard range={range} marks={marks} showFingers={false} nameOf={(m) => names.get(m) ?? ''} onPress={onPress} onRelease={onRelease} />
    </div>
  );
}

export interface LessonPageProps {
  blocks: LessonBlockView[];
  /** A listen block's button was pressed: `index` is the block's place on the page. */
  onListen: (index: number) => void;
  /** The listen block sounding now, if any. */
  sounding?: number | null;
  /** A lit key pressed or let go, to hear it. */
  onPress?: (midi: number) => void;
  onRelease?: (midi: number) => void;
}

/** A lesson's page, top to bottom: what to read, the keys and staves it shows, and what to hear. */
export function LessonPage({ blocks, onListen, sounding = null, onPress, onRelease }: LessonPageProps): ReactElement {
  return (
    <div className="lesson-page">
      {blocks.map((b, i) => {
        if (b.kind === 'text') return <p key={i}>{b.text}</p>;
        if (b.kind === 'listen') {
          return (
            <p key={i} className="lesson-listen">
              <button className="btn" aria-pressed={sounding === i} onClick={() => onListen(i)}><span aria-hidden="true">▶ </span>{b.caption}</button>
            </p>
          );
        }
        return (
          <figure key={i} className={`lesson-fig ${b.kind}`}>
            {b.kind === 'keys'
              ? <LitKeys keys={b.keys} onPress={onPress} onRelease={onRelease} />
              : <Staff steps={b.steps} status={[]} current={null} labels="fingers" signature={b.signature} time={b.time} />}
            {b.caption ? <figcaption>{b.caption}</figcaption> : null}
          </figure>
        );
      })}
    </div>
  );
}
