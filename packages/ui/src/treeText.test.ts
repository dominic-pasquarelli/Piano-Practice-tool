import { describe, expect, it } from 'vitest';
import { type TreeNodeFacts, listWords, shownBand, treeLabel, treeStatus, trendWay } from './treeText';

const facts = (f: Partial<TreeNodeFacts>): TreeNodeFacts => ({ title: 'Major scale, up', kind: 'drill', state: 'started', band: 'fading', learned: 4, started: 6, total: 24, risk: [], ...f });

describe('tree words', () => {
  it('says a node\'s health and how much of it is learned, short and in full', () => {
    expect(treeStatus(facts({}))).toBe('fading · 4/24');
    expect(treeLabel(facts({}))).toBe('Major scale, up: fading, 4 of 24 learned, 2 being learned');
    expect(treeStatus(facts({ state: 'done', band: 'strong', learned: 24, started: 24 }))).toBe('strong · all learned');
    expect(treeStatus(facts({ state: 'new', band: null, learned: 0, started: 0 }))).toBe('new');
    expect(treeLabel(facts({ state: 'locked', band: null }))).toBe('Major scale, up: locked');
    expect(treeLabel(facts({ state: 'new', band: null }))).toBe('Major scale, up: open, not started');
    expect(treeStatus(facts({ kind: 'piece', learned: 1, total: 3 }))).toBe('fading · 1/3');
    expect(treeLabel(facts({ kind: 'piece', learned: 1, started: 1, total: 3 }))).toBe('Major scale, up: fading, 1 of 3 hands learned');
    expect(treeStatus(facts({ kind: 'lesson', state: 'done' }))).toBe('read');
  });

  it('shows a node only being learned, and kept up, as learning, not strong', () => {
    expect([shownBand('strong', 0), shownBand('strong', 1), shownBand('weak', 0)]).toEqual([null, 'strong', 'weak']);
    expect(treeStatus(facts({ band: 'strong', learned: 0, started: 1, total: 36 }))).toBe('learning · 0/36');
    expect(treeLabel(facts({ band: 'strong', learned: 0, started: 1, total: 36 }))).toBe('Major scale, up: learning, 0 of 36 learned, 1 being learned');
  });

  it('says what it is built on that is weak, and how it went this week', () => {
    expect(treeLabel(facts({ risk: ['Finger numbers'], trend: { level: 0, health: -0.1 } })))
      .toBe('Major scale, up: fading, 4 of 24 learned, 2 being learned, fading this week; built on Finger numbers, which is weak');
    expect(treeLabel(facts({ risk: ['A', 'B'], trend: { level: 0.1, health: -0.1 } }))).toMatch(/, growing this week; built on A and B, which are weak$/);
    expect([trendWay(undefined), trendWay({ level: 0.01, health: 0.02 }), trendWay({ level: 0, health: 0.06 })]).toEqual([undefined, undefined, 'up']);
    expect(listWords(['A', 'B', 'C'])).toBe('A, B and C');
  });
});
