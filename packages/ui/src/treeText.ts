import type { TreeBand, TreeNodeState } from './SkillTree';

/** What the words for a tree node are made from. */
export interface TreeNodeFacts {
  title: string;
  kind: 'drill' | 'piece' | 'lesson';
  state: TreeNodeState;
  band: TreeBand | null;
  learned: number;
  started: number;
  total: number;
  /** Change in level and health over the last week. */
  trend?: { level: number; health: number };
  /** Titles of the weak nodes it is built on. */
  risk: string[];
}

export const BAND_WORD: Record<TreeBand, string> = { strong: 'strong', fading: 'fading', weak: 'weak' };
/** A change this big in a week shows as growing or fading. */
const SHOWN = 0.05;

/** Growing: more of it learned, or kept better, this week. Fading: kept less well. */
export function trendWay(t: TreeNodeFacts['trend']): 'up' | 'down' | undefined {
  if (!t) return undefined;
  if (t.level >= SHOWN) return 'up';
  if (t.health <= -SHOWN) return 'down';
  return t.health >= SHOWN ? 'up' : undefined;
}

/**
 * The band to show: strong only once some of it is learned. A node only being learned, and kept up, shows as
 * learning rather than strong; one left to fade shows its band, so an abandoned start still shows.
 */
export const shownBand = (band: TreeBand | null, learned: number): TreeBand | null => (band === 'strong' && learned === 0 ? null : band);

const unit = (f: TreeNodeFacts): string => (f.kind === 'piece' ? (f.total === 1 ? ' hand' : ' hands') : '');

/** The short line under a node's title: "fading · 4/24", "learning · 0/36", "new", "locked". */
export function treeStatus(f: TreeNodeFacts): string {
  if (f.kind === 'lesson') return f.state === 'done' ? 'read' : f.state === 'locked' ? 'locked' : 'to read';
  if (f.state === 'locked' || f.state === 'new') return f.state;
  const band = shownBand(f.band, f.learned);
  return `${band ? BAND_WORD[band] : 'learning'} · ${f.state === 'done' ? 'all learned' : `${f.learned}/${f.total}`}`;
}

/** A node in full, for its tooltip and accessible name. */
export function treeLabel(f: TreeNodeFacts): string {
  let state: string;
  if (f.kind === 'lesson') state = f.state === 'done' ? 'lesson, read' : f.state === 'locked' ? 'lesson, locked' : 'lesson, not yet read';
  else if (f.state === 'locked') state = 'locked';
  else if (f.state === 'new') state = 'open, not started';
  else {
    const band = shownBand(f.band, f.learned), learning = f.started - f.learned;
    state = `${band ? BAND_WORD[band] : 'learning'}, ${f.state === 'done' ? `all ${f.total}${unit(f)}` : `${f.learned} of ${f.total}${unit(f)}`} learned${learning > 0 ? `, ${learning} being learned` : ''}`;
  }
  const way = trendWay(f.trend);
  const trend = way === 'up' ? ', growing this week' : way === 'down' ? ', fading this week' : '';
  const risk = f.risk.length ? `; built on ${listWords(f.risk)}, which ${f.risk.length === 1 ? 'is' : 'are'} weak` : '';
  return `${f.title}: ${state}${trend}${risk}`;
}

/** "A", "A and B", "A, B and C". */
export const listWords = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
