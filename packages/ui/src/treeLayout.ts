/**
 * Where the skill tree's nodes and edges go (docs/09-tracks.md): one column per track, one band per stage, top to
 * bottom; nodes stacked in their cell in the order given. Pure, so it is tested without a browser.
 */
export interface TreeLayoutInput {
  columns: string[];
  stages: number[];
  nodes: { id: string; column: string; stage: number; upstream: string[] }[];
}

export interface TreeEdge {
  from: string;
  to: string;
  /** SVG path data. */
  d: string;
  /** Between two columns, rather than down one. */
  across: boolean;
}

export interface TreeLayout {
  width: number;
  height: number;
  /** Left edge of each column. */
  columns: { id: string; x: number }[];
  /** Each stage's band: its top (where its heading goes) and height. */
  bands: { stage: number; y: number; h: number }[];
  /** Top left of each node. */
  nodes: Record<string, { x: number; y: number }>;
  edges: TreeEdge[];
}

/** Sizes in px: node width and height, gaps between columns and between nodes, a band's heading and its padding. */
export const TREE_SIZE = { nodeW: 126, nodeH: 56, gapX: 18, gapY: 8, head: 24, pad: 8 };

export function treeLayout({ columns, stages, nodes }: TreeLayoutInput, size = TREE_SIZE): TreeLayout {
  const { nodeW: w, nodeH: h, gapX, gapY, head, pad } = size;
  // The left gutter holds the curves of edges down a column.
  const colX = new Map(columns.map((c, i) => [c, gapX + i * (w + gapX)]));
  const cell = (c: string, s: number): typeof nodes => nodes.filter((n) => n.column === c && n.stage === s);
  const at: TreeLayout['nodes'] = {};
  const bands: TreeLayout['bands'] = [];
  let y = 0;
  for (const s of stages) {
    const rows = Math.max(1, ...columns.map((c) => cell(c, s).length));
    for (const c of columns) cell(c, s).forEach((n, i) => { at[n.id] = { x: colX.get(c)!, y: y + head + i * (h + gapY) }; });
    const bh = head + rows * (h + gapY) - gapY + pad;
    bands.push({ stage: s, y, h: bh });
    y += bh + pad;
  }

  const edges: TreeEdge[] = [];
  for (const n of nodes) {
    const b = at[n.id];
    if (!b) continue;
    for (const u of n.upstream) {
      const a = at[u];
      if (!a) continue;
      if (a.x === b.x) {
        // Down one column: a curve out into the gutter on its left, between the two nodes' left edges.
        const y1 = a.y + h / 2, y2 = b.y + h / 2, g = gapX * 0.75;
        edges.push({ from: u, to: n.id, across: false, d: `M${a.x},${y1} C${a.x - g},${y1} ${b.x - g},${y2} ${b.x},${y2}` });
      } else {
        // Across: from the side facing the other node, to the side facing back.
        const right = b.x > a.x, x1 = right ? a.x + w : a.x, x2 = right ? b.x : b.x + w, y1 = a.y + h / 2, y2 = b.y + h / 2;
        const dx = Math.max(gapX / 2, Math.abs(x2 - x1) / 2) * (right ? 1 : -1);
        edges.push({ from: u, to: n.id, across: true, d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}` });
      }
    }
  }
  return { width: gapX + columns.length * (w + gapX), height: Math.max(0, y - pad), columns: columns.map((id) => ({ id, x: colX.get(id)! })), bands, nodes: at, edges };
}

/** What selecting a node lights: everything it is built on, at any depth, and what is built on it directly. */
export function litFrom(nodes: { id: string; upstream: string[] }[], selected?: string): { up: Set<string>; down: Set<string> } {
  const up = new Set<string>(), down = new Set<string>();
  if (!selected) return { up, down };
  const byId = new Map(nodes.map((n) => [n.id, n])), queue = [...(byId.get(selected)?.upstream ?? [])];
  while (queue.length) {
    const id = queue.shift()!;
    if (up.has(id)) continue;
    up.add(id);
    queue.push(...(byId.get(id)?.upstream ?? []));
  }
  for (const n of nodes) if (n.upstream.includes(selected)) down.add(n.id);
  return { up, down };
}
