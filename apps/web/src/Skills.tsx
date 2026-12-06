import { type ReactElement, useMemo } from 'react';
import { HAND_LABEL, describeSkill, drillById, prerequisites } from '@ppt/curriculum';
import { buildSkillMap, type MapCell } from '@ppt/session';
import { noteName, parseNote } from '@ppt/theory';
import { type SkillChip, SkillMap } from '@ppt/ui';
import { useProgressVersion } from './hooks';
import { progress } from './services';
import type { SessionControls } from './useSession';

const STATE_TEXT = { new: 'not started', learning: 'learning', solid: 'solid', stale: 'solid, due a refresh', locked: 'locked' } as const;

function name(c: Pick<MapCell, 'drill' | 'key' | 'hand'>): string {
  const d = drillById(c.drill);
  return d ? `${describeSkill(d, c.key, c.hand).title}, ${HAND_LABEL[c.hand].toLowerCase()}` : c.drill;
}

function chip(c: MapCell): SkillChip {
  const why = c.state === 'locked' ? ` until ${prerequisites(c).map(name).join(' and ')} is solid` : '';
  return { id: c.skill, label: c.hand, state: c.state, title: `${name(c)}: ${STATE_TEXT[c.state]}${why}` };
}

/** Skill map screen: where the player stands across drills and keys; click a skill to practise it. */
export function Skills({ session, current, onOpen }: { session: SessionControls; current: string; onOpen: (skill: string) => void }): ReactElement {
  const version = useProgressVersion();
  const model = useMemo(() => buildSkillMap(progress, Date.now()), [version]);
  const groups = useMemo(() => model.stages.map((s) => ({
    title: `${s.n} · ${s.title}`,
    rows: s.rows.map((r) => ({ id: r.drill, label: r.title, cells: r.cells.map((hands) => hands.map(chip)) })),
  })), [model]);
  const columns = useMemo(() => model.keys.map((k) => noteName(parseNote(k))), [model]);
  return (
    <main id="main" className="skills">
      <section className="card">
        <div className="eyebrow">Skill map</div>
        <p className="legend-row">
          <span className="sm-chip solid">R</span> solid
          <span className="sm-chip learning">R</span> learning
          <span className="sm-chip stale">R</span> due a refresh
          <span className="sm-chip">R</span> open, not started
          <span className="sm-chip locked">R</span> locked
          <span className="muted"> · R, L, B = right hand, left hand, both. Click a skill to practise it.</span>
        </p>
        {session.active ? <p className="muted small">A session is in progress. Picking a skill here ends it; drills already played are kept.</p> : null}
        <div className="map-scroll">
          <SkillMap columns={columns} groups={groups} onSelect={onOpen} current={current} />
        </div>
      </section>
    </main>
  );
}
