import { type CSSProperties, type ReactElement, memo, useMemo } from 'react';
import { TREE_SIZE, litFrom, treeLayout } from './treeLayout';

/** How well a node is kept: its colour and border (docs/09-tracks.md). */
export type TreeBand = 'strong' | 'fading' | 'weak';
/** Locked: not yet open. New: open, never played. Started: played. Done: every skill of it learned. */
export type TreeNodeState = 'locked' | 'new' | 'started' | 'done';

export interface SkillTreeNode {
  id: string;
  kind: 'drill' | 'piece' | 'lesson';
  title: string;
  column: string;
  stage: number;
  /** Nodes it is built on: the edges into it. */
  upstream: string[];
  state: TreeNodeState;
  band: TreeBand | null;
  /** How much of it is learned, 0 to 1: the bar along its foot. */
  level: number;
  /** The short line under the title, e.g. "fading · 4 of 24 learned". */
  status: string;
  /** Its full description: the tooltip and the accessible name. */
  label: string;
  trend?: 'up' | 'down';
  /** Built on a weak node: the marker shows. */
  atRisk?: boolean;
}

export interface SkillTreeProps {
  columns: { id: string; title: string; note?: string }[];
  stages: { n: number; title: string }[];
  nodes: SkillTreeNode[];
  /** The selected node: it is lit with all it is built on and what is built on it directly; the rest are dimmed. */
  selected?: string;
  onSelect: (id: string) => void;
}

const TREND = { up: '▲', down: '▼' } as const;

/**
 * The skill tree: a column per track, a band per stage, each node coloured by how well it is kept and filled by how
 * much of it is learned. Edges down a column are faint; edges across columns show for the selected node; edges that
 * carry a weak node's risk to what is built on it are drawn in the weak style, so a forgotten base shows where it
 * matters. State, band and kind are data attributes, so they never meet other class names in the app.
 */
export const SkillTree = memo(function SkillTree({ columns, stages, nodes, selected, onSelect }: SkillTreeProps): ReactElement {
  const layout = useMemo(() => treeLayout({ columns: columns.map((c) => c.id), stages: stages.map((s) => s.n), nodes }), [columns, stages, nodes]);
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const { up, down } = useMemo(() => litFrom(nodes, selected), [nodes, selected]);
  const on = useMemo(() => new Set(selected ? [selected, ...up, ...down] : []), [selected, up, down]);
  const { nodeW: w, nodeH: h } = TREE_SIZE;
  // An edge carries the risk when it runs into a node at risk from a weak node, or from a node at risk that is not strong.
  const carries = (from: string, to: string): boolean => {
    const a = byId.get(from), b = byId.get(to);
    return !!a && !!b?.atRisk && (a.band === 'weak' || (!!a.atRisk && a.band !== 'strong'));
  };
  return (
    <div className="tree" style={{ width: layout.width }}>
      <div className="tree-heads" style={{ width: layout.width }}>
        {columns.map((c, i) => (
          <div key={c.id} className="tree-head" style={{ left: layout.columns[i].x, width: w }}>
            <b>{c.title}</b>{c.note ? <span className="tree-note">{c.note}</span> : null}
          </div>
        ))}
      </div>
      <div className="tree-body" style={{ height: layout.height }}>
        {layout.bands.map((b) => {
          const s = stages.find((x) => x.n === b.stage)!;
          return <div key={b.stage} className="tree-band" style={{ top: b.y, height: b.h }}><span>Stage {s.n} · {s.title}</span></div>;
        })}
        <svg className="tree-edges" width={layout.width} height={layout.height} aria-hidden="true">
          {layout.edges.map((e) => {
            const weak = carries(e.from, e.to), shown = (up.has(e.from) && (e.to === selected || up.has(e.to))) || (e.from === selected && down.has(e.to));
            if (e.across && !weak && !shown) return null;
            return <path key={`${e.from}>${e.to}`} d={e.d} className={`te${e.across ? ' across' : ''}${weak ? ' weak' : ''}${shown ? ' lit' : ''}`} />;
          })}
        </svg>
        {nodes.map((n) => {
          const p = layout.nodes[n.id];
          const cls = ['tree-node', n.id === selected ? 'sel' : '', on.size && !on.has(n.id) ? 'dim' : ''].filter(Boolean).join(' ');
          return (
            <button key={n.id} className={cls} data-kind={n.kind} data-state={n.state} data-band={n.band ?? 'none'}
              style={{ left: p.x, top: p.y, width: w, height: h, '--level': n.level } as CSSProperties}
              title={n.label} aria-label={n.label} aria-pressed={n.id === selected} onClick={() => onSelect(n.id)}>
              <span className="tn-title">{n.title}</span>
              {/* The status is drawn from data-text (styles.css), not written in the button: the label says it in full, and
                  starts with the title, which is the only text inside, so the name and what is seen agree. */}
              <span className="tn-status" data-text={n.status} aria-hidden="true">{n.trend ? <span className={`tn-trend ${n.trend}`}>{TREND[n.trend]}</span> : null}</span>
              <span className="tn-level" aria-hidden="true" />
              {n.atRisk ? <span className="tn-risk" aria-hidden="true">!</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
});

/** The same tree as lists, a column at a time, every node's state in words: for screen readers and narrow screens. */
export const SkillTreeList = memo(function SkillTreeList({ columns, nodes, selected, onSelect }: SkillTreeProps): ReactElement {
  return (
    <div className="tree-lists">
      {columns.map((c) => (
        <section key={c.id} className="tree-list" aria-label={c.title}>
          <h3>{c.title}{c.note ? <span className="tree-note"> · {c.note}</span> : null}</h3>
          <ul>
            {nodes.filter((n) => n.column === c.id).map((n) => (
              <li key={n.id}>
                <button className="tl-node" data-state={n.state} data-band={n.band ?? 'none'} aria-pressed={n.id === selected} onClick={() => onSelect(n.id)}>{n.label}</button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
});
