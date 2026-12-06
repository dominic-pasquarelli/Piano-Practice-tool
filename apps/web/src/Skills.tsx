import { type ReactElement, useMemo } from 'react';
import { drillById, handFree, prerequisites, skillOf, skillTitle } from '@ppt/curriculum';
import { buildSkillMap, type MapCell } from '@ppt/session';
import { noteName, parseNote } from '@ppt/theory';
import { type SkillChip, SkillMap } from '@ppt/ui';
import { useProgressVersion } from './hooks';
import { progress } from './services';
import type { SessionControls } from './useSession';
import { StageTests } from './StageTests';
import { type StageTestControls, useGateBook } from './useStageTest';
import { stageOpen } from '@ppt/gates';

const STATE_TEXT = { new: 'not started', learning: 'learning', solid: 'solid', stale: 'solid, due a refresh', locked: 'locked' } as const;

const name = (c: Pick<MapCell, 'drill' | 'key' | 'hand'>): string => skillTitle(skillOf(c));

function chip(c: MapCell): SkillChip {
  const why = c.state === 'locked' ? ` until ${prerequisites(c).map(name).join(' and ')} is solid` : '';
  const d = drillById(c.drill);
  return { id: c.skill, label: d && handFree(d) ? '♪' : c.hand, state: c.state, title: `${name(c)}: ${STATE_TEXT[c.state]}${why}` };
}

/** Skill map screen: where the player stands across drills and keys; click a skill to practise it. */
export function Skills({ session, current, onOpen, tests, onTest }: { session: SessionControls; current: string; onOpen: (skill: string) => void; tests: StageTestControls; onTest: () => void }): ReactElement {
  const version = useProgressVersion();
  const book = useGateBook();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const model = useMemo(() => buildSkillMap(progress, Date.now(), (n) => stageOpen(n, book)), [version, book]);
  const groups = useMemo(() => model.stages.map((s) => ({
    title: `${s.n} · ${s.title}`,
    rows: s.rows.map((r) => ({ id: r.drill, label: r.title, cells: r.cells.map((hands) => hands.map(chip)) })),
  })), [model]);
  const columns = useMemo(() => model.keys.map((k) => noteName(parseNote(k))), [model]);
  return (
    <main id="main" className="skills">
      <StageTests tests={tests} onOpen={onTest} all />
      <section className="card">
        <div className="eyebrow">Skill map</div>
        <p className="legend-row">
          <span className="sm-chip solid">R</span> solid
          <span className="sm-chip learning">R</span> learning
          <span className="sm-chip stale">R</span> due a refresh
          <span className="sm-chip">R</span> open, not started
          <span className="sm-chip locked">R</span> locked
          <span className="muted"> · R, L, B = right hand, left hand, both; ♪ = by ear. Click a skill to practise it.</span>
        </p>
        {session.active ? <p className="muted small">A session is in progress. Picking a skill here ends it; drills already played are kept.</p> : null}
        <div className="map-scroll">
          <SkillMap columns={columns} groups={groups} onSelect={onOpen} current={current} />
        </div>
      </section>
    </main>
  );
}
