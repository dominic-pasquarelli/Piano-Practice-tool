import { type ReactElement, useMemo } from 'react';
import { skillTitle } from '@ppt/curriculum';
import { type PracticeArea, type PracticeDays, type WeekStats, dateOfDay, localDay, skillProgress, solidBefore, solidCount, streakOf, weeklySeries } from '@ppt/progress';
import { StatTile, type TrendPoint, TrendChart, days as dayCount, duration, gridValues, niceMax } from '@ppt/ui';
import { usePersistent, useProgressVersion } from './hooks';
import { progress } from './services';
import { usePracticeDays, weekStart } from './usePracticeTime';
import { BestsCard, usePersonalBests } from './PersonalBests';

const MIN = 60_000;
/** How far back the charts look, in weeks. */
const RANGES: [number, string][] = [[12, '12 weeks'], [26, '26 weeks'], [52, '52 weeks']];
const AREAS: [PracticeArea, string][] = [['practice', 'Practice'], ['jam', 'Jam'], ['explore', 'Explore']];
/** Skills listed under "How each skill has come along". */
const SKILLS_SHOWN = 10;

const dateOf = (day: number): Date => { const d = dateOfDay(day); return new Date(d.year, d.month, d.date); };
const dayMonth = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
const monthName = new Intl.DateTimeFormat(undefined, { month: 'short' });
const pct = (v: number): string => `${Math.round(v * 100)}%`;
const weekName = (w: WeekStats): string => `Week of ${dayMonth.format(dateOf(w.start))}`;

/** A month name under the first week of each month, none at the very start if the next one is close. */
function monthLabels(weeks: WeekStats[]): string[] {
  const labels = weeks.map((w, i) => (i === 0 || dateOfDay(w.start).month !== dateOfDay(weeks[i - 1].start).month ? monthName.format(dateOf(w.start)) : ''));
  if (labels[0] && labels.slice(1, 3).some(Boolean)) labels[0] = '';
  // Room for a name every 3 columns at most: in a year of weeks, keep every other month.
  if (weeks.length > 26) { let keep = true; labels.forEach((l, i) => { if (l) { if (!keep) labels[i] = ''; keep = !keep; } }); }
  return labels;
}

/** Everything the screen shows, from the log and the progress records. */
function statsView(log: PracticeDays, today: number, weeks: number) {
  const series = weeklySeries(log, today, weeks, weekStart());
  const first = series[0].start;
  const inRange = Object.entries(log).filter(([d]) => Number(d) >= first && Number(d) <= today).map(([, d]) => d);
  const totals = inRange.reduce((t, d) => ({
    ms: t.ms + d.ms, days: t.days + (d.ms > 0 || d.notes > 0 ? 1 : 0), runs: t.runs + d.runs, good: t.good + d.good,
    areas: AREAS.map(([a], i) => t.areas[i] + (d.areas[a] ?? 0)),
  }), { ms: 0, days: 0, runs: 0, good: 0, areas: AREAS.map(() => 0) });
  const solidAtStart = solidBefore(log, first);
  const skills = skillProgress(Object.fromEntries(Object.entries(log).filter(([d]) => Number(d) >= first)))
    .filter((s) => s.days >= 2);
  return { series, totals, solidAtStart, skills, labels: monthLabels(series) };
}

/** A card with a heading, a headline figure and a chart. */
function ChartCard({ id, title, headline, children }: { id: string; title: string; headline: string; children: ReactElement }): ReactElement {
  return (
    <section className="card stats-chart" aria-labelledby={id}>
      <h2 id={id} className="eyebrow">{title}</h2>
      <div className="stats-headline">{headline}</div>
      {children}
    </section>
  );
}

/**
 * Improvement over time: time, accuracy and skills learned week by week, how each skill has come along,
 * and where the time went. Every chart has the same numbers as a table.
 */
export function Stats({ onPractice }: { onPractice: () => void }): ReactElement {
  const log = usePracticeDays();
  const progressVersion = useProgressVersion();
  const [weeks, setWeeks] = usePersistent('ppt.statsWeeks', 12);
  const today = localDay(Date.now());
  const view = useMemo(() => statsView(log, today, weeks), [log, today, weeks]);
  const solidNow = useMemo(() => solidCount(progress, Date.now()), [progressVersion]);
  const streak = streakOf(log, today);
  const bests = usePersonalBests();
  const { series, totals, labels } = view;
  const thisWeek = series[series.length - 1];

  if (!Object.keys(log).length) {
    return (
      <main id="main" className="stats-screen">
        <section className="card" aria-label="Stats">
          <p>Your practice will show up here: time and accuracy week by week, and how each skill comes along.</p>
          <button className="btn primary" onClick={onPractice}>Start practising</button>
        </section>
      </main>
    );
  }

  // The time axis ends on a round number of minutes, or of hours once a week passes an hour.
  const mostMin = Math.max(...series.map((w) => w.ms / MIN), 30);
  const timeTop = mostMin > 60 ? niceMax(mostMin / 60) * 60 : niceMax(mostMin);
  const timePoints: TrendPoint[] = series.map((w, i) => ({
    value: w.ms / MIN, label: labels[i],
    readout: `${weekName(w)}: ${w.ms ? `${duration(w.ms)} on ${dayCount(w.days)}` : 'no practice'}`,
  }));
  const accuracyPoints: TrendPoint[] = series.map((w, i) => ({
    value: w.accuracy, label: labels[i],
    readout: `${weekName(w)}: ${w.accuracy == null ? 'no drill runs' : `${pct(w.accuracy)} of notes right over ${w.runs} ${w.runs === 1 ? 'run' : 'runs'}`}`,
  }));
  const solidTop = niceMax(Math.max(...series.map((w) => w.solid ?? 0), solidNow, 5));
  const solidPoints: TrendPoint[] = series.map((w, i) => ({
    value: w.solid, label: labels[i], readout: `${weekName(w)}: ${w.solid == null ? 'not yet counted' : `${w.solid} solid`}`,
  }));
  const timeTicks = gridValues(timeTop).map((v) => ({ value: v, label: timeTop > 60 ? `${Math.round((v / 60) * 10) / 10} h` : `${Math.round(v)} min` }));
  const accuracyTicks = gridValues(1, 2).map((v) => ({ value: v, label: pct(v) }));
  const solidTicks = gridValues(solidTop).map((v) => ({ value: v, label: String(Math.round(v)) }));
  const weeksWithRuns = series.filter((w) => w.accuracy != null);
  const lastAccuracy = weeksWithRuns[weeksWithRuns.length - 1]?.accuracy;
  const solidGain = view.solidAtStart == null ? null : solidNow - view.solidAtStart;
  const rangeName = `${weeks} weeks`;
  const areaTotal = totals.areas.reduce((a, b) => a + b, 0);

  return (
    <main id="main" className="stats-screen">
      <section className="card stats-kpis" aria-labelledby="st-range">
        <div className="stats-top">
          <h2 id="st-range" className="eyebrow">The last {rangeName}</h2>
          <div className="seg" role="group" aria-label="Time range">
            {RANGES.map(([w, label]) => <button key={w} aria-pressed={weeks === w} onClick={() => setWeeks(w)}>{label}</button>)}
          </div>
        </div>
        <div className="tiles">
          <StatTile label="Time played" value={duration(totals.ms)} note={`${duration(totals.days ? totals.ms / totals.days : 0)} a day played`} />
          <StatTile label="Days played" value={dayCount(totals.days)} note={`Best streak: ${dayCount(streak.best)}`} />
          <StatTile label="Drill runs" value={String(totals.runs)} note={totals.runs ? `${pct(totals.good / totals.runs)} were good runs` : 'none yet'} />
          <StatTile label="Skills solid" value={String(solidNow)} dir={solidGain ? 'up' : undefined}
            note={solidGain == null ? 'now' : solidGain > 0 ? `${solidGain} more than ${rangeName} ago` : `the same as ${rangeName} ago`} />
        </div>
      </section>

      <BestsCard bests={bests} streakNow={streak.current} />

      <div className="stats-charts">
        <ChartCard id="st-time" title="Time per week" headline={`This week: ${duration(thisWeek.ms)}`}>
          <TrendChart kind="columns" points={timePoints} ticks={timeTicks} hint="Point at a week to see it."
            summary={`Time played per week over the last ${rangeName}: ${duration(totals.ms)} in all, ${duration(thisWeek.ms)} this week.`} />
        </ChartCard>
        <ChartCard id="st-acc" title="Notes right" headline={lastAccuracy == null ? 'No drill runs yet' : `Latest week: ${pct(lastAccuracy)}`}>
          <TrendChart kind="line" points={accuracyPoints} ticks={accuracyTicks} hint="Share of notes right in whole drill runs."
            summary={`Share of notes right per week over the last ${rangeName}${lastAccuracy == null ? ': no drill runs yet' : `, latest ${pct(lastAccuracy)}`}.`} />
        </ChartCard>
        <ChartCard id="st-solid" title="Skills solid" headline={`Now: ${solidNow}`}>
          <TrendChart kind="line" points={solidPoints} ticks={solidTicks} hint="Counted after each drill run."
            summary={`Skills solid at the end of each week over the last ${rangeName}; ${solidNow} now.`} />
        </ChartCard>
      </div>

      <details className="card pt-table">
        <summary>The same weeks as a table</summary>
        <table>
          <thead><tr><th scope="col">Week</th><th scope="col">Time</th><th scope="col">Days</th><th scope="col">Drill runs</th><th scope="col">Good runs</th><th scope="col">Notes right</th><th scope="col">Skills solid</th></tr></thead>
          <tbody>
            {[...series].reverse().map((w) => (
              <tr key={w.start}>
                <th scope="row">{weekName(w)}</th>
                <td>{duration(w.ms)}</td><td>{w.days}</td><td>{w.runs}</td><td>{w.good}</td>
                <td>{w.accuracy == null ? '–' : pct(w.accuracy)}</td><td>{w.solid ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>

      <div className="stats-lower">
        <section className="card stats-skills" aria-labelledby="st-skills">
          <h2 id="st-skills" className="eyebrow">How each skill has come along</h2>
          {view.skills.length ? (
            <table>
              <thead><tr><th scope="col">Skill</th><th scope="col">Days</th><th scope="col">First day</th><th scope="col">Latest</th><th scope="col">Fastest good tempo</th></tr></thead>
              <tbody>
                {view.skills.slice(0, SKILLS_SHOWN).map((s) => (
                  <tr key={s.skill}>
                    <th scope="row">{skillTitle(s.skill)}</th>
                    <td>{s.days}</td>
                    <td>{pct(s.first)}</td>
                    <td>{pct(s.latest)} <span className={`change ${s.change > 0.005 ? 'up' : s.change < -0.005 ? 'down' : 'same'}`}>
                      {s.change > 0.005 ? `▲ ${pct(s.change)}` : s.change < -0.005 ? `▼ ${pct(-s.change)}` : 'same'}</span></td>
                    <td>{s.bestBpm ? `${s.bestBpm} bpm${s.firstBpm && s.bestBpm > s.firstBpm ? ` (from ${s.firstBpm})` : ''}` : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="muted small">Play a drill on two different days to see how it has come along.</p>}
          {view.skills.length > SKILLS_SHOWN ? <p className="muted small">The {SKILLS_SHOWN} most improved of {view.skills.length} skills played on two or more days.</p> : null}
        </section>

        <section className="card stats-areas" aria-labelledby="st-areas">
          <h2 id="st-areas" className="eyebrow">Where the time went</h2>
          <ul>
            {AREAS.map(([a, label], i) => (
              <li key={a}>
                <span className="area-name">{label}</span>
                <span className="area-bar" aria-hidden="true"><span style={{ width: `${areaTotal ? (totals.areas[i] / areaTotal) * 100 : 0}%` }} /></span>
                <span className="area-value">{duration(totals.areas[i])}{areaTotal ? ` · ${pct(totals.areas[i] / areaTotal)}` : ''}</span>
              </li>
            ))}
          </ul>
          <p className="muted small">Time counts while you play on Practice, Jam and Explore.</p>
        </section>
      </div>
    </main>
  );
}
