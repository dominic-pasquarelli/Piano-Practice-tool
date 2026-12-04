import { type ReactElement, memo } from 'react';

/** Mastery of one skill, or 'locked' while what comes before it is not yet solid. */
export type SkillState = 'new' | 'learning' | 'solid' | 'stale' | 'locked';

export interface SkillChip {
  /** Passed back to onSelect, e.g. a skill id. */
  id: string;
  /** One or two characters shown on the chip, e.g. "R". */
  label: string;
  state: SkillState;
  /** Tooltip and accessible name, e.g. "G major scale, right hand: learning". */
  title: string;
}

export interface SkillMapProps {
  /** Column headings (keys). */
  columns: string[];
  groups: { title: string; rows: { id: string; label: string; cells: SkillChip[][] }[] }[];
  /** Called with a chip's id; locked chips are not clickable. Omit for a read-only map. */
  onSelect?: (id: string) => void;
  /** Id of a chip to outline, e.g. the drill open in Practice. */
  current?: string;
}

/** P10: the curriculum as a grid, rows = drills, columns = keys, one chip per hand coloured and shaped by mastery. */
export const SkillMap = memo(function SkillMap({ columns, groups, onSelect, current }: SkillMapProps): ReactElement {
  return (
    <table className="skill-map">
      <thead>
        <tr><th scope="col"><span className="sr">Drill</span></th>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
      </thead>
      {groups.map((g) => (
        <tbody key={g.title}>
          <tr className="sm-group"><th colSpan={columns.length + 1} scope="colgroup">{g.title}</th></tr>
          {g.rows.map((r) => (
            <tr key={r.id}>
              <th scope="row">{r.label}</th>
              {r.cells.map((chips, i) => (
                <td key={i}>
                  {chips.map((c) => (
                    <button
                      key={c.id}
                      className={`sm-chip ${c.state}${c.id === current ? ' current' : ''}`}
                      title={c.title}
                      aria-label={c.title}
                      disabled={!onSelect || c.state === 'locked'}
                      onClick={() => onSelect?.(c.id)}
                    >
                      {c.label}
                    </button>
                  ))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
});
