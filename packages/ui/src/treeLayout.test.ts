import { describe, expect, it } from 'vitest';
import { TREE_SIZE, litFrom, treeLayout } from './treeLayout';

const { nodeW: w, nodeH: h, gapX, gapY, head, pad } = TREE_SIZE;

describe('treeLayout', () => {
  const input = {
    columns: ['a', 'b'],
    stages: [1, 2],
    nodes: [
      { id: 'a1', column: 'a', stage: 1, upstream: [] },
      { id: 'a2', column: 'a', stage: 1, upstream: ['a1'] },
      { id: 'b1', column: 'b', stage: 1, upstream: [] },
      { id: 'b2', column: 'b', stage: 2, upstream: ['a2', 'b1', 'gone'] },
    ],
  };
  const l = treeLayout(input);

  it('puts each column side by side, after a gutter, and stacks a cell\'s nodes in order', () => {
    expect(l.columns).toEqual([{ id: 'a', x: gapX }, { id: 'b', x: 2 * gapX + w }]);
    expect(l.nodes.a1).toEqual({ x: gapX, y: head });
    expect(l.nodes.a2).toEqual({ x: gapX, y: head + h + gapY });
    expect(l.nodes.b1).toEqual({ x: 2 * gapX + w, y: head });
    expect(l.width).toBe(3 * gapX + 2 * w);
  });

  it('makes each stage\'s band as tall as its fullest cell', () => {
    const first = head + 2 * (h + gapY) - gapY + pad;
    expect(l.bands).toEqual([{ stage: 1, y: 0, h: first }, { stage: 2, y: first + pad, h: head + h + pad }]);
    expect(l.nodes.b2.y).toBe(first + pad + head);
    expect(l.height).toBe(first + pad + head + h + pad);
  });

  it('draws edges down a column through its gutter, and across from the facing sides; unknown nodes have none', () => {
    expect(l.edges.map((e) => [e.from, e.to, e.across])).toEqual([['a1', 'a2', false], ['a2', 'b2', true], ['b1', 'b2', false]]);
    const down = l.edges[0].d, across = l.edges[1].d;
    expect(down.startsWith(`M${gapX},${head + h / 2} C${gapX - gapX * 0.75},`)).toBe(true);
    expect(across.startsWith(`M${gapX + w},`)).toBe(true);                    // from a's right side
    expect(across.endsWith(` ${2 * gapX + w},${l.nodes.b2.y + h / 2}`)).toBe(true);   // to b's left side
  });
});

describe('litFrom', () => {
  it('lights all a node is built on, at any depth, and what is built on it directly', () => {
    const nodes = [{ id: 'a', upstream: [] }, { id: 'b', upstream: ['a'] }, { id: 'c', upstream: ['b'] }, { id: 'd', upstream: ['c'] }, { id: 'e', upstream: ['d'] }];
    const { up, down } = litFrom(nodes, 'c');
    expect([[...up].sort(), [...down]]).toEqual([['a', 'b'], ['d']]);
    expect(litFrom(nodes).up.size).toBe(0);
  });
});
