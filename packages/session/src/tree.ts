import {
  CURRICULUM, type DrillTemplate, PIECES, type Piece, SKILL_ORDER, STAGES, type SkillRef, TRACKS, type TrackId, drillRequires, keysOf,
  pieceDrillId, pieceHands, skillOf, trackOf,
} from '@ppt/curriculum';
import { type HealthBand, type HealthDays, type ProgressView, TREND_SHOWN, bandOf, groupHealth, healthTrend, isStarted, localDay, skillLevel } from '@ppt/progress';
import { type StageOpen, isUnlocked } from './map';

/**
 * The skill tree (docs/09-tracks.md): every drill as a node in its track's column, over the stages, with edges from
 * what unlocking needs, and pieces in a column of their own. Each node carries how much of it is learned (level) and
 * how well that is kept (health); a weak node puts everything built on it at risk. Pure: progress, time and what is
 * open are passed in.
 */
export type TreeColumn = TrackId | 'pieces';
/** Locked: not yet open. New: open, never played. Started: played. Done: every skill of it learned. */
export type NodeState = 'locked' | 'new' | 'started' | 'done';

export interface TreeNode {
  /** A drill's id, or a piece's. */
  id: string;
  kind: 'drill' | 'piece';
  title: string;
  column: TreeColumn;
  stage: number;
  state: NodeState;
  /** Mean level of its skills, 0 to 1: how much of it is learned. */
  level: number;
  /** Mean health of the skills started, 0 to 1: how well it is kept. Null when none is. */
  health: number | null;
  band: HealthBand | null;
  /** Skills learned (solid or stale), started, and in all. */
  learned: number;
  started: number;
  total: number;
  /** The started skill with the least health: what Refresh opens. */
  weakest?: string;
  /** The first open skill not yet learned, in the order new skills are offered: what Practise opens. */
  next?: string;
  /** Change in level and health over the last week, where the health log has it and it is big enough to show. */
  trend?: { level: number; health: number };
  /** Nodes it is built on, and nodes built on it (direct edges). */
  upstream: string[];
  downstream: string[];
  /**
   * The weak nodes that put it at risk, nearest first: a weak node it is built on, or one that puts a node it is built
   * on at risk while that node is not strong. Never a locked node.
   */
  risk: string[];
}

export interface TreeColumnInfo {
  id: TreeColumn;
  title: string;
  blurb: string;
  /** Its nodes that are weak, and those at risk from a weak node (in any column). */
  weak: number;
  atRisk: number;
}

export interface SkillTreeModel {
  columns: TreeColumnInfo[];
  stages: { n: number; title: string }[];
  nodes: TreeNode[];
}

export interface TreeOptions {
  stageOpen?: StageOpen;
  /** Whether a piece is open to play (its stage test passed). */
  pieceOpen?: (p: Piece) => boolean;
  /** The health log, for each node's trend over the last week. */
  log?: HealthDays;
  dayOf?: (ms: number) => number;
}

const PIECES_COLUMN = { id: 'pieces' as const, title: 'Pieces', blurb: 'Real music, opened by the steps it needs.' };

/** Each drill's skills in the order new ones are offered. */
const ORDER_BY_DRILL = new Map<string, SkillRef[]>();
for (const r of SKILL_ORDER) ORDER_BY_DRILL.set(r.drill, [...(ORDER_BY_DRILL.get(r.drill) ?? []), r]);

const skillsOf = (d: DrillTemplate): string[] => keysOf(d).flatMap((key) => d.hands.map((hand) => skillOf({ drill: d.id, key, hand })));

export function buildSkillTree(progress: ProgressView, now: number, opts: TreeOptions = {}): SkillTreeModel {
  const { stageOpen = () => true, pieceOpen = () => true, log, dayOf = localDay } = opts;
  const today = dayOf(now);

  const node = (id: string, kind: TreeNode['kind'], title: string, column: TreeColumn, stage: number, skills: string[], open: boolean, upstream: string[], next?: string): TreeNode => {
    const g = groupHealth(skills, progress, now, dayOf);
    const state: NodeState = g.total && g.learned === g.total ? 'done' : g.started ? 'started' : open ? 'new' : 'locked';
    const t = log ? healthTrend(log, id, today, g) : undefined;
    return {
      id, kind, title, column, stage, state, level: g.level, health: g.health, band: g.health == null ? null : bandOf(g.health),
      learned: g.learned, started: g.started, total: g.total, ...(g.weakest ? { weakest: g.weakest } : {}), ...(next ? { next } : {}),
      ...(t && (Math.abs(t.level) >= TREND_SHOWN || Math.abs(t.health) >= TREND_SHOWN) ? { trend: t } : {}),
      upstream, downstream: [], risk: [],
    };
  };

  const nodes: TreeNode[] = [];
  for (const d of CURRICULUM) {
    const column = trackOf(d);
    if (!column) continue;
    const refs = ORDER_BY_DRILL.get(d.id) ?? [];
    const next = refs.find((r) => skillLevel(progress.get(skillOf(r)), dayOf) < 1 && isUnlocked(r, progress, now, stageOpen));
    nodes.push(node(d.id, 'drill', d.title, column, d.stage, skillsOf(d), !!next, drillRequires(d), next && skillOf(next)));
  }
  for (const p of PIECES) {
    const skills = pieceHands(p).map((hand) => skillOf({ drill: pieceDrillId(p.id), key: p.key, hand }));
    const open = pieceOpen(p) || skills.some((s) => isStarted(progress.get(s)));
    const next = open ? skills.find((s) => skillLevel(progress.get(s), dayOf) < 1) : undefined;
    nodes.push(node(p.id, 'piece', p.title, 'pieces', p.stage, skills, open, p.uses, next));
  }

  // Edges both ways.
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const n of nodes) {
    n.upstream = n.upstream.filter((u) => byId.has(u));
    for (const u of n.upstream) byId.get(u)!.downstream.push(n.id);
  }
  // At risk: open (or played), and built on a weak node, or on a node at risk that is not strong itself. A strong node
  // in between shows the base is holding up, so the risk stops there rather than running through the whole tree.
  const riskOf = new Map<string, string[]>();
  const risk = (n: TreeNode): string[] => {
    const known = riskOf.get(n.id);
    if (known) return known;
    riskOf.set(n.id, []);                                       // guards against a cycle in the data
    const found = n.state === 'locked' ? [] : [...new Set(n.upstream.flatMap((id) => {
      const u = byId.get(id)!;
      return u.band === 'weak' ? [id] : u.band !== 'strong' ? risk(u) : [];
    }))];
    riskOf.set(n.id, found);
    return found;
  };
  for (const n of nodes) n.risk = risk(n);

  const columns = [...TRACKS, PIECES_COLUMN].map((c): TreeColumnInfo => {
    const mine = nodes.filter((n) => n.column === c.id);
    return { id: c.id, title: c.title, blurb: c.blurb, weak: mine.filter((n) => n.band === 'weak').length, atRisk: mine.filter((n) => n.risk.length).length };
  });
  const stages = STAGES.filter((s) => nodes.some((n) => n.stage === s.n)).map((s) => ({ n: s.n, title: s.title }));
  return { columns, stages, nodes };
}

/** Every node's level and health, for the health log. */
export const treeHealth = (m: SkillTreeModel): Record<string, { level: number; health: number | null }> =>
  Object.fromEntries(m.nodes.map((n) => [n.id, { level: n.level, health: n.health }]));

/** Every node a node is built on, at any depth, or built on it: what selecting it lights up. */
export function lineage(m: SkillTreeModel, id: string, way: 'upstream' | 'downstream'): string[] {
  const byId = new Map(m.nodes.map((n) => [n.id, n])), seen = new Set<string>(), queue = [...(byId.get(id)?.[way] ?? [])];
  while (queue.length) {
    const next = queue.shift()!;
    if (seen.has(next)) continue;
    seen.add(next);
    queue.push(...(byId.get(next)?.[way] ?? []));
  }
  return [...seen];
}
