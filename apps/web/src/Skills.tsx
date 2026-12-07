import { type ReactElement, useMemo, useState } from 'react';
import { drillById, handFree, lessonsOpening, prerequisites, skillOf, skillTitle } from '@ppt/curriculum';
import { stageOpen } from '@ppt/gates';
import { type MapCell, type SkillTreeModel, type TreeNode, buildSkillMap } from '@ppt/session';
import { noteName, parseNote } from '@ppt/theory';
import { type SkillChip, SkillMap, SkillTree, SkillTreeList, type SkillTreeNode, shownBand, treeLabel, treeStatus, trendWay } from '@ppt/ui';
import { useProgressVersion, usePersistent } from './hooks';
import { progress } from './services';
import type { SessionControls } from './useSession';
import { StageTests } from './StageTests';
import { TreePanel } from './TreePanel';
import { useSkillTree } from './useSkillTree';
import { doneIn, useLessonBook } from './useLessons';
import { type StageTestControls, useGateBook } from './useStageTest';

const STATE_TEXT = { new: 'not started', learning: 'learning', solid: 'solid', stale: 'solid, due a refresh', locked: 'locked' } as const;

const name = (c: Pick<MapCell, 'drill' | 'key' | 'hand'>): string => skillTitle(skillOf(c));

/** A skill as a chip on the map; a locked one says what it waits for: skills to make solid, lessons to read. */
function chip(c: MapCell, done: (lesson: string) => boolean): SkillChip {
  const needs = prerequisites(c), unread = lessonsOpening(c.drill).filter((l) => !done(l.id));
  const why = c.state !== 'locked' ? '' : ` until ${[
    ...(needs.length ? [`${needs.map(name).join(' and ')} is solid`] : []),
    ...unread.map((l) => `the lesson ${l.title} is done`),
  ].join(' and ')}`;
  const d = drillById(c.drill);
  return { id: c.skill, label: d && handFree(d) ? '♪' : c.hand, state: c.state, title: `${name(c)}: ${STATE_TEXT[c.state]}${why}` };
}

type View = 'tree' | 'lists' | 'keys';
const VIEWS: [View, string][] = [['tree', 'Tree'], ['lists', 'Lists'], ['keys', 'Keys']];

/**
 * Skill map screen: where the player stands. Tree (the default): every drill in its track over the stages, coloured
 * by how well it is kept, with weak branches shown downstream (docs/09-tracks.md); Lists: the same in words; Keys:
 * every drill by key and hand. Click a skill or a node to practise it.
 */
export interface SkillsProps {
  session: SessionControls;
  current: string;
  /** Open a skill in Practice. */
  onOpen: (skill: string) => void;
  /** Open a lesson. */
  onLesson: (id: string) => void;
  tests: StageTestControls;
  onTest: () => void;
}

export function Skills({ session, current, onOpen, onLesson, tests, onTest }: SkillsProps): ReactElement {
  const [view, setView] = usePersistent<View>('ppt.skills.view', 'tree');
  return (
    <main id="main" className="skills">
      <StageTests tests={tests} onOpen={onTest} all />
      <section className="card">
        <div className="skills-top">
          <div className="eyebrow">Skill map</div>
          <div className="seg" role="group" aria-label="Show the skills as">
            {VIEWS.map(([v, label]) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)}>{label}</button>)}
          </div>
        </div>
        {session.active ? <p className="muted small">A session is in progress. Picking a skill here ends it; drills already played are kept.</p> : null}
        {view === 'keys' ? <KeysView current={current} onOpen={onOpen} /> : <TreeView lists={view === 'lists'} onOpen={onOpen} onLesson={onLesson} />}
      </section>
    </main>
  );
}

/** The tree's nodes as the ui draws them: words from the model. */
function nodeViews(m: SkillTreeModel): SkillTreeNode[] {
  const title = new Map(m.nodes.map((n) => [n.id, n.title]));
  return m.nodes.map((n): SkillTreeNode => {
    const facts = { ...n, risk: n.risk.map((r) => title.get(r) ?? r) };
    const trend = trendWay(n.trend);
    return {
      id: n.id, kind: n.kind, title: n.title, column: n.column, stage: n.stage, upstream: n.upstream, state: n.state, band: shownBand(n.band, n.learned), level: n.level,
      status: treeStatus(facts), label: treeLabel(facts), ...(trend ? { trend } : {}), ...(n.risk.length ? { atRisk: true } : {}),
    };
  });
}

function TreeView({ lists, onOpen, onLesson }: { lists: boolean; onOpen: (skill: string) => void; onLesson: (id: string) => void }): ReactElement {
  const model = useSkillTree();
  const [selected, setSelected] = useState<string | undefined>();
  const nodes = useMemo(() => nodeViews(model), [model]);
  const columns = useMemo(() => model.columns.map((c) => ({
    id: c.id, title: c.title, note: [c.weak ? `${c.weak} weak` : '', c.atRisk ? `${c.atRisk} at risk` : ''].filter(Boolean).join(' · ') || undefined,
  })), [model]);
  const node: TreeNode | undefined = model.nodes.find((n) => n.id === selected);
  const props = { columns, stages: model.stages, nodes, selected, onSelect: (id: string) => setSelected((s) => (s === id ? undefined : id)) };
  return (
    <>
      <p className="legend-row tree-legend">
        <span className="tl-swatch strong" /> strong
        <span className="tl-swatch fading" /> fading: due a refresh
        <span className="tl-swatch weak" /> weak
        <span className="tl-swatch learning" /> learning
        <span className="tl-swatch" /> new
      </p>
      <p className="muted small">
        4/24: skills learned (keys × hands); the bar along each node's foot shows it too. <b className="tn-risk-inline" aria-hidden="true">!</b> built on
        something weak. Select a node to see what it is built on.
      </p>
      <div className="tree-wrap">
        <div className={lists ? '' : 'tree-scroll'} tabIndex={lists ? undefined : 0} aria-label={lists ? undefined : 'Skill tree'} role={lists ? undefined : 'region'}>
          {lists ? <SkillTreeList {...props} /> : <SkillTree {...props} />}
        </div>
        <TreePanel model={model} node={node} onOpen={onOpen} onLesson={onLesson} onSelect={setSelected} />
      </div>
    </>
  );
}

function KeysView({ current, onOpen }: { current: string; onOpen: (skill: string) => void }): ReactElement {
  const version = useProgressVersion();
  const book = useGateBook(), read = useLessonBook();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const model = useMemo(() => buildSkillMap(progress, Date.now(), (n) => stageOpen(n, book), doneIn(read)), [version, book, read]);
  const groups = useMemo(() => model.stages.map((s) => ({
    title: `${s.n} · ${s.title}`,
    rows: s.rows.map((r) => ({ id: r.drill, label: r.title, cells: r.cells.map((hands) => hands.map((c) => chip(c, doneIn(read)))) })),
  })), [model, read]);
  const columns = useMemo(() => model.keys.map((k) => noteName(parseNote(k))), [model]);
  return (
    <>
      <p className="legend-row">
        <span className="sm-chip solid">R</span> solid
        <span className="sm-chip learning">R</span> learning
        <span className="sm-chip stale">R</span> due a refresh
        <span className="sm-chip">R</span> open, not started
        <span className="sm-chip locked">R</span> locked
        <span className="muted"> · R, L, B = right hand, left hand, both; ♪ = by ear. Click a skill to practise it.</span>
      </p>
      <div className="map-scroll">
        <SkillMap columns={columns} groups={groups} onSelect={onOpen} current={current} />
      </div>
    </>
  );
}
