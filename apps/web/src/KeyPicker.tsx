import type { ReactElement } from 'react';
import { MAJOR_KEYS, noteName, parseNote } from '@ppt/theory';

/** P8 (simple form): the 12 major keys in circle-of-fifths order. */
export function KeyPicker({ value, onChange }: { value: string; onChange: (key: string) => void }): ReactElement {
  return (
    <div className="keys" role="group" aria-label="Key">
      {MAJOR_KEYS.map((k) => (
        <button key={k} className="chipbtn" aria-pressed={k === value} onClick={() => onChange(k)}>{noteName(parseNote(k))}</button>
      ))}
    </div>
  );
}
