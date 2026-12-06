import { type ReactElement, useMemo } from 'react';
import { type PracticeDays, calendarWeeks, compareDays, dateOfDay, localDay, streakOf } from '@ppt/progress';
import { type CalendarCell, PracticeCalendar, days as dayCount, duration, goalText, trend, versus } from '@ppt/ui';
import { usePracticeDays, weekStart } from './usePracticeTime';

const MIN = 60_000;
/** Weeks shown in the calendar: half a year fits beside the session at desktop widths. */
const CALENDAR_WEEKS = 26;

const dateOf = (day: number): Date => { const d = dateOfDay(day); return new Date(d.year, d.month, d.date); };
const dayName = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
const monthName = new Intl.DateTimeFormat(undefined, { month: 'short' });
const weekdayName = new Intl.DateTimeFormat(undefined, { weekday: 'short' });

/** Words for one calendar day. */
const cellLabel = (day: number, ms: number, goalMet: boolean): string =>
  `${dayName.format(dateOf(day))}: ${ms > 0 ? duration(ms) : 'no practice'}${goalMet ? ', goal reached' : ''}`;

/** The calendar's columns, with month names where a month starts and weekday names on Monday, Wednesday and Friday. */
function calendarView(log: PracticeDays, today: number, goalMs: number, start: number) {
  const weeks = calendarWeeks(log, today, CALENDAR_WEEKS, { weekStart: start, goalMs });
  const cells: CalendarCell[][] = weeks.map((w) => w.map((c) => ({ level: c.level, goalMet: c.goalMet, future: c.future, label: cellLabel(c.day, c.ms, c.goalMet) })));
  const months = weeks.map((w, i) => (i === 0 || dateOfDay(w[0].day).month !== dateOfDay(weeks[i - 1][0].day).month ? monthName.format(dateOf(w[0].day)) : ''));
  if (months[0] && months.slice(1, 3).some(Boolean)) months[0] = '';                 // no room before the next month's name
  months.forEach((m, i) => { if (m && i > months.length - 3) months[i] = ''; });       // no room at the right edge
  const weekdays = weeks[0].map((c) => ([1, 3, 5].includes(dateOfDay(c.day).weekday) ? weekdayName.format(dateOf(c.day)) : ''));
  const practised = weeks.flat().filter((c) => c.ms > 0);
  return { weeks, cells, months, weekdays, practised };
}

/** A figure with its label and a line of context under it. */
function Tile({ label, value, note, dir }: { label: string; value: string; note?: string; dir?: 'up' | 'down' | 'same' }): ReactElement {
  return (
    <div className="tile">
      <div className="tile-label">{label}</div>
      <div className="tile-value">{value}</div>
      {note ? <div className={`tile-note${dir ? ` ${dir}` : ''}`}>{dir === 'up' ? '▲ ' : dir === 'down' ? '▼ ' : ''}{note}</div> : null}
    </div>
  );
}

/**
 * Home's practice-time card: the streak, today against the daily goal and against yesterday, the last
 * seven days against the seven before, and the calendar, with a table of the same days.
 */
export function PracticeCard({ goalMin }: { goalMin: number }): ReactElement {
  const log = usePracticeDays();
  const today = localDay(Date.now()), goalMs = goalMin * MIN;
  const streak = streakOf(log, today), c = compareDays(log, today);
  const view = useMemo(() => calendarView(log, today, goalMs, weekStart()), [log, today, goalMs]);
  const total = view.practised.reduce((a, d) => a + d.ms, 0);
  const summary = `Practice calendar for the last ${CALENDAR_WEEKS} weeks: ${dayCount(view.practised.length)} with practice, ${duration(total)} in all.`;

  return (
    <section className="card practice-time" aria-labelledby="pt-title">
      <h2 id="pt-title" className="eyebrow">Practice time</h2>
      <div className="tiles">
        <Tile label="Streak" value={dayCount(streak.current)}
          note={streak.current && !streak.today ? 'Play today to keep it going' : `Best: ${dayCount(streak.best)}`} />
        <Tile label="Today" value={duration(c.today)} note={versus(c.today, c.yesterday, 'yesterday')} dir={trend(c.today, c.yesterday)} />
        <Tile label="Last 7 days" value={duration(c.last7)} note={versus(c.last7, c.previous7, 'the week before')} dir={trend(c.last7, c.previous7)} />
      </div>
      {goalMs > 0 ? (
        <div className="goal">
          <div className="meter" role="meter" aria-label="Daily goal" aria-valuemin={0} aria-valuemax={goalMin} aria-valuenow={Math.min(goalMin, Math.floor(c.today / MIN))}
            aria-valuetext={goalText(c.today, goalMs)}>
            <span style={{ width: `${Math.min(100, (c.today / goalMs) * 100)}%` }} />
          </div>
          <span>{goalText(c.today, goalMs)}</span>
        </div>
      ) : null}
      <p className="muted small">
        Today is {versus(c.today, c.weekAverage, 'your daily average over the 7 days before')}. Time counts while you play; a pause of more than half a minute stops the clock.
      </p>
      <PracticeCalendar weeks={view.cells} monthLabels={view.months} weekdayLabels={view.weekdays} summary={summary}
        hint={view.practised.length ? 'Point at a day to see it.' : 'Days you practise fill in here.'} showGoal={goalMs > 0} />
      {view.practised.length ? (
        <details className="pt-table">
          <summary>The same days as a table</summary>
          <table>
            <thead><tr><th scope="col">Day</th><th scope="col">Time</th><th scope="col">Notes</th><th scope="col">Drill runs</th></tr></thead>
            <tbody>
              {[...view.practised].reverse().map((d) => (
                <tr key={d.day}>
                  <th scope="row">{dayName.format(dateOf(d.day))}</th>
                  <td>{duration(d.ms)}{d.goalMet ? ', goal reached' : ''}</td>
                  <td>{log[d.day]?.notes ?? 0}</td>
                  <td>{log[d.day]?.runs ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ) : null}
    </section>
  );
}

/** The header's reminder: streak and today's time (or progress to the daily goal). Opens Home. */
export function StreakPill({ goalMin, onOpen }: { goalMin: number; onOpen: () => void }): ReactElement {
  const log = usePracticeDays();
  const today = localDay(Date.now()), ms = log[today]?.ms ?? 0, goalMs = goalMin * MIN;
  const streak = streakOf(log, today);
  const time = goalMs > 0 ? goalText(ms, goalMs) : `${duration(ms)} today`;
  const met = goalMs > 0 && ms >= goalMs;
  return (
    <button className={`pill streak${met ? ' met' : ''}`} onClick={onOpen} title="Practice time: open Home">
      {streak.current ? `${dayCount(streak.current)} in a row · ` : ''}{time}
    </button>
  );
}
