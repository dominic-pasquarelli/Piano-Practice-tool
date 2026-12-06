import type { ReactElement } from 'react';

export interface StatTileProps {
  label: string;
  value: string;
  /** A line of context under the figure. */
  note?: string;
  /** Marks the note as a rise or a fall with ▲ or ▼ (a rise is also coloured). */
  dir?: 'up' | 'down' | 'same';
}

/** A figure with its label and a line of context under it. Driven by props only. */
export function StatTile({ label, value, note, dir }: StatTileProps): ReactElement {
  return (
    <div className="tile">
      <div className="tile-label">{label}</div>
      <div className="tile-value">{value}</div>
      {note ? <div className={`tile-note${dir ? ` ${dir}` : ''}`}>{dir === 'up' ? '▲ ' : dir === 'down' ? '▼ ' : ''}{note}</div> : null}
    </div>
  );
}
