import { type CSSProperties, type ReactElement, memo, useState } from 'react';

/** One day of the practice calendar. */
export interface CalendarCell {
  /** 0 for no playing, then 1 to 4, darker for more. */
  level: 0 | 1 | 2 | 3 | 4;
  /** A daily goal is set and was reached. */
  goalMet?: boolean;
  /** After today: drawn as an outline. */
  future?: boolean;
  /** What the day was, for the readout under the grid, e.g. "Thu 3 Dec: 16 min, goal reached". */
  label: string;
}

export interface PracticeCalendarProps {
  /** Columns of 7 days, oldest first. */
  weeks: CalendarCell[][];
  /** For each column, the month it starts, or '' if the month does not change there. */
  monthLabels: string[];
  /** Names of the 7 rows, in order; '' leaves a row unnamed. */
  weekdayLabels: string[];
  /** The whole calendar in words, for screen readers. */
  summary: string;
  /** Shown under the grid while no day is pointed at. */
  hint: string;
  /** Show "goal reached" in the legend. */
  showGoal?: boolean;
}

/**
 * The practice calendar, GitHub style: one square per day, darker for more playing, a dot on days the
 * daily goal was reached. Pointing at a day shows it in words under the grid. Driven by props only;
 * screen readers get `summary` (pair it with a table of the days).
 */
export const PracticeCalendar = memo(function PracticeCalendar(props: PracticeCalendarProps): ReactElement {
  const { weeks, monthLabels, weekdayLabels, summary, hint, showGoal } = props;
  const [pointed, setPointed] = useState<string | null>(null);
  return (
    <figure className="pcal">
      <div className="pcal-grid" role="img" aria-label={summary} style={{ '--weeks': weeks.length } as CSSProperties} onPointerLeave={() => setPointed(null)}>
        {monthLabels.map((m, w) => m ? <span key={`m${w}`} className="pcal-month" style={{ gridColumn: w + 2 }}>{m}</span> : null)}
        {weekdayLabels.map((d, i) => d ? <span key={`d${i}`} className="pcal-weekday" style={{ gridRow: i + 2 }}>{d}</span> : null)}
        {weeks.map((week, w) => week.map((c, i) => (
          <span
            key={`${w}-${i}`}
            className={`pcal-cell l${c.level}${c.goalMet ? ' goal' : ''}${c.future ? ' future' : ''}`}
            style={{ gridColumn: w + 2, gridRow: i + 2 }}
            onPointerEnter={c.future ? undefined : () => setPointed(c.label)}
          />
        )))}
      </div>
      <figcaption className="pcal-foot" aria-hidden="true">
        <span className="pcal-readout">{pointed ?? hint}</span>
        <span className="pcal-legend">
          Less {[0, 1, 2, 3, 4].map((l) => <span key={l} className={`pcal-cell l${l}`} />)} More
          {showGoal ? <> <span className="pcal-cell l3 goal" /> goal reached</> : null}
        </span>
      </figcaption>
    </figure>
  );
});
