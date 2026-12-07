import type { ReactElement } from 'react';
import { skillTitle } from '@ppt/curriculum';
import { stageOpen } from '@ppt/gates';
import { type SkillTreeModel, type TreeNode, lineage } from '@ppt/session';
import { BAND_WORD, listWords, shownBand, trendWay } from '@ppt/ui';
import { useGateBook } from './useStageTest';

const BAND_TEXT = {
  strong: 'Strong: well kept.',
  fading: 'Fading: some of it has gone unplayed past its review. A run or two brings it back.',
  weak: 'Weak: much of it has gone unplayed for weeks. What is built on it is at risk until it is refreshed.',
} as const;

const upWord = (u: TreeNode): string => {
  const band = shownBand(u.band, u.learned);
  return band ? BAND_WORD[band] : u.state === 'started' ? 'learning' : u.state === 'locked' ? 'locked' : 'not started';
};

/** The selected node of the skill tree: how it stands, what it is built on and what on it, and what to play. */
export function TreePanel({ model, node, onOpen, onSelect }: { model: SkillTreeModel; node?: TreeNode; onOpen: (skill: string) => void; onSelect: (id: string) => void }): ReactElement {
  const book = useGateBook();
  const byId = new Map(model.nodes.map((n) => [n.id, n]));
  const nameOf = (id: string): string => byId.get(id)?.title ?? id;
  const link = (id: string): ReactElement => <button className="link" onClick={() => onSelect(id)}>{nameOf(id)}</button>;
  if (!node) {
    // Nothing selected: the weak node with the most built on it, as the place to start.
    const weak = model.nodes.filter((n) => n.band === 'weak').map((n) => ({ n, below: lineage(model, n.id, 'downstream').length })).sort((a, b) => b.below - a.below);
    return (
      <aside className="tree-panel card" aria-label="Selected skill">
        <p className="muted">Select a node to see how it stands, what it is built on, and what is built on it.</p>
        {weak.length ? (
          <p>
            <b>Refresh first:</b> {link(weak[0].n.id)} is weak{weak[0].below ? `, and ${weak[0].below} drills and pieces are built on it` : ''}.
            {weak[0].n.weakest ? <><br /><button className="btn" onClick={() => onOpen(weak[0].n.weakest!)}>Refresh it</button></> : null}
          </p>
        ) : null}
      </aside>
    );
  }
  const column = model.columns.find((c) => c.id === node.column)?.title ?? node.column;
  const below = lineage(model, node.id, 'downstream');
  const unit = node.kind === 'piece' ? 'hands' : 'keys and hands';
  const way = trendWay(node.trend), band = shownBand(node.band, node.learned);
  const locked = node.state === 'locked'
    ? node.kind === 'piece' ? `Opens when you pass the stage ${node.stage} test, or once you are playing it.`
      : `Opens once ${listWords(node.upstream.map(nameOf))} ${node.upstream.length > 1 ? 'are' : 'is'} learned in ${node.upstream.length > 1 ? 'their' : 'its'} first key${stageOpen(node.stage, book) ? '' : `, and stage ${node.stage} is open (pass the test before it)`}.`
    : null;
  return (
    <aside className="tree-panel card" aria-label="Selected skill">
      <h3>{node.title}</h3>
      <p className="muted small">{column} · stage {node.stage}{node.kind === 'piece' ? ' · piece' : ''}</p>
      {locked ? <p>{locked}</p> : band ? <p className={`tp-band ${band}`}>{BAND_TEXT[band]}</p> : <p>{node.started ? 'Being learned.' : 'Open, not started yet.'}</p>}
      {node.state !== 'locked' ? (
        <p>Learned: {node.learned} of {node.total} {unit}{node.started > node.learned ? `; ${node.started - node.learned} more being learned` : ''}.{way ? ` ${way === 'up' ? 'Growing' : 'Fading'} this week.` : ''}</p>
      ) : null}
      {node.risk.length ? <p className="tp-band weak">At risk: built on {listWords(node.risk.map(nameOf))}, which {node.risk.length > 1 ? 'are' : 'is'} weak.</p> : null}
      <div className="tp-actions">
        {node.weakest && (node.band === 'fading' || node.band === 'weak') ? <button className="btn primary" onClick={() => onOpen(node.weakest!)}>Refresh: {skillTitle(node.weakest)}</button> : null}
        {node.next ? <button className="btn" onClick={() => onOpen(node.next!)}>Practise: {skillTitle(node.next)}</button> : null}
      </div>
      {node.upstream.length ? (
        <>
          <h4>Built on</h4>
          <ul className="tp-list">{node.upstream.map((id) => { const u = byId.get(id); return <li key={id}>{link(id)} <span className="muted">{u ? upWord(u) : ''}</span></li>; })}</ul>
        </>
      ) : null}
      {below.length ? (
        <>
          <h4>Built on this</h4>
          <p className="muted small">{below.length === node.downstream.length ? '' : `${below.length} drills and pieces in all; these directly:`}</p>
          <ul className="tp-list">{node.downstream.map((id) => <li key={id}>{link(id)}</li>)}</ul>
        </>
      ) : null}
    </aside>
  );
}
