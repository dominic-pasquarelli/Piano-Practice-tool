import { type ReactElement, memo, useMemo } from 'react';
import type { Finger, Hand } from '@ppt/fingering';
import { type KeyRange, RANGE_49, layoutKeys } from './geometry';

export interface KeyMark {
  /** 'target' = play now, 'upcoming' = later in this drill, 'tone' = belongs to the current scale/chord. */
  state: 'target' | 'upcoming' | 'tone';
  hand?: Hand;
  finger?: Finger;
  /** Target currently held down correctly. */
  held?: boolean;
  /** Emphasise (e.g. chord tones among scale tones). */
  strong?: boolean;
}

export interface KeyboardProps {
  range?: KeyRange;
  /** Keys the player's own keyboard has; the others are striped as missing. Omit to show every key as playable. */
  playable?: KeyRange;
  marks?: Map<number, KeyMark>;
  /** Keys physically down right now, shown when they carry no mark. */
  pressed?: Set<number>;
  /** Short-lived feedback per key. */
  flash?: Map<number, 'hit' | 'wrong'>;
  showNames?: boolean;
  showFingers?: boolean;
  nameOf: (midi: number) => string;
  onPress?: (midi: number) => void;
  onRelease?: (midi: number) => void;
}

/** P1: the on-screen keyboard. Driven entirely by props. */
export const Keyboard = memo(function Keyboard(props: KeyboardProps): ReactElement {
  const { range = RANGE_49, playable, marks, pressed, flash, showNames = true, showFingers = true, nameOf, onPress, onRelease } = props;
  const layout = useMemo(() => layoutKeys(range), [range]);

  const key = (m: number, black: boolean): ReactElement => {
    const mark = marks?.get(m), fl = flash?.get(m);
    const cls = ['key', black ? 'b' : 'w'];
    if (m === 60) cls.push('midc');
    if (playable && (m < playable.lo || m > playable.hi)) cls.push('off');
    if (mark) cls.push(mark.state, mark.hand ? `h-${mark.hand}` : '');
    if (mark?.strong) cls.push('strong');
    if (mark?.held || fl === 'hit') cls.push('held');
    else if (pressed?.has(m) && mark?.state !== 'target') cls.push('down');
    if (fl === 'wrong') cls.push('wrong');
    const col = black ? layout.column(m) : null;
    return (
      <div
        key={m}
        className={cls.filter(Boolean).join(' ')}
        style={col ? { left: `${col.left}%`, width: `${col.width}%` } : undefined}
        data-midi={m}
        onPointerDown={(e) => { e.preventDefault(); onPress?.(m); }}
        onPointerUp={() => onRelease?.(m)}
        onPointerLeave={(e) => { if (e.buttons) onRelease?.(m); }}
      >
        {showFingers && mark?.finger ? <span className="fg">{mark.finger}</span> : null}
        {showNames ? <span className="nm">{nameOf(m)}</span> : null}
      </div>
    );
  };

  return (
    <div className="kb" role="group" aria-label="Piano keyboard">
      {layout.whites.map((m) => key(m, false))}
      {layout.blacks.map((m) => key(m, true))}
    </div>
  );
});
