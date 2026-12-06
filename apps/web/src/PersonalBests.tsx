import { type ReactElement, useMemo } from 'react';
import { MILESTONE_HOURS, type PersonalBests, dateOfDay, localDay, personalBests } from '@ppt/progress';
import { StatTile, days as dayCount, duration, newRecordsText, nextMilestoneText } from '@ppt/ui';
import { usePracticeDays, weekStart } from './usePracticeTime';

const dateOf = (day: number): Date => { const d = dateOfDay(day); return new Date(d.year, d.month, d.date); };
const longDate = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** Personal bests over all practice so far, kept up to date as time is saved. */
export function usePersonalBests(): PersonalBests {
  const log = usePracticeDays();
  const today = localDay(Date.now());
  return useMemo(() => personalBests(log, today, weekStart()), [log, today]);
}

/** The records today's playing set, as one line; nothing on a day that set none. */
export function NewRecords({ bests }: { bests: PersonalBests }): ReactElement | null {
  const set = newRecordsText(bests.today, { dayMs: bests.bestDay?.ms ?? 0, weekMs: bests.bestWeek?.ms ?? 0, streak: bests.bestStreak });
  return set.length ? <p className="pb-new"><b>New today:</b> {set.join(' · ')}</p> : null;
}

/** Stats: the best day, best week, longest streak and time in all, with the milestones of hours. */
export function BestsCard({ bests, streakNow }: { bests: PersonalBests; streakNow: number }): ReactElement {
  const next = nextMilestoneText(bests.next, bests.totalMs);
  return (
    <section className="card stats-bests" aria-labelledby="st-bests">
      <h2 id="st-bests" className="eyebrow">Personal bests, all time</h2>
      <div className="tiles">
        <StatTile label="Best day" value={duration(bests.bestDay?.ms ?? 0)} note={bests.bestDay ? longDate.format(dateOf(bests.bestDay.day)) : 'none yet'} />
        <StatTile label="Best week" value={duration(bests.bestWeek?.ms ?? 0)} note={bests.bestWeek ? `Week of ${shortDate.format(dateOf(bests.bestWeek.start))}` : 'none yet'} />
        <StatTile label="Longest streak" value={dayCount(bests.bestStreak)} note={`Now: ${dayCount(streakNow)}`} />
        <StatTile label="Time in all" value={duration(bests.totalMs)} note={next ? `Next: ${next}` : 'Every milestone reached'} />
      </div>
      <NewRecords bests={bests} />
      <ol className="milestones" aria-label="Milestones of time in all">
        {MILESTONE_HOURS.map((h) => {
          const reached = bests.reached.includes(h);
          return (
            <li key={h} className={reached ? 'reached' : h === bests.next ? 'next' : ''}>
              {h} h<span className="sr-only">{reached ? ', reached' : h === bests.next ? ', next' : ', not yet'}</span>
            </li>
          );
        })}
      </ol>
      <p className="muted small">A record counts once there is an earlier day, week or streak to beat. Milestones count all your playing time.</p>
    </section>
  );
}
