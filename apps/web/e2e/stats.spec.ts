import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** Three weeks of practice: two skills that improve, runs by skill, a solid count, time in each area. */
async function seedLog(page: Page): Promise<void> {
  await page.evaluate(() => {
    const now = new Date(), DAY = 86_400_000, MIN = 60_000;
    const today = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);
    const day = (ms: number, skills: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
      ({ ms, notes: Math.round(ms / 2000), areas: { practice: ms * 0.75, jam: ms * 0.25 }, runs: 4, good: 2, skills, ...extra });
    const log = {
      [today - 15]: day(20 * MIN, { 'scale.up.C.R': { runs: 4, total: 2.8, best: 0.8 } }, { solid: 1 }),
      [today - 8]: day(30 * MIN, { 'scale.up.C.R': { runs: 2, total: 1.8, best: 0.95, bestBpm: 60 }, 'prog.1564.G.L': { runs: 2, total: 1.6, best: 0.85 } }, { solid: 2 }),
      [today - 1]: day(40 * MIN, { 'scale.up.C.R': { runs: 3, total: 2.94, best: 1, bestBpm: 80 }, 'prog.1564.G.L': { runs: 1, total: 0.7, best: 0.7 } }, { solid: 3 }),
    };
    localStorage.setItem('ppt.practice.v1', JSON.stringify(log));
  });
  await page.reload();
}

test.describe('Stats', () => {
  test('starts empty, with a way to start practising', async ({ app, page }) => {
    await app.screen('Stats');
    await expect(page.locator('.stats-screen')).toContainText('Your practice will show up here');
    await page.getByRole('button', { name: 'Start practising' }).click();
    await expect(page.getByRole('navigation', { name: 'Screen' }).getByRole('button', { name: 'Practice' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('shows totals, weekly charts with a table, and how each skill has come along', async ({ app, page }) => {
    await seedLog(page);
    await app.screen('Stats');
    const kpis = page.getByRole('region', { name: 'The last 12 weeks' });
    await expect(kpis.locator('.tile').nth(0)).toContainText('Time played1 h 30 min');
    await expect(kpis.locator('.tile').nth(1)).toContainText('Days played3 days');
    await expect(kpis.locator('.tile').nth(2)).toContainText('Drill runs1250% were good runs');

    await expect(page.getByRole('img', { name: /Time played per week over the last 12 weeks: 1 h 30 min in all/ })).toBeVisible();
    await expect(page.locator('.trend-mark')).toHaveCount(3);                      // one column per week played
    await expect(page.getByRole('img', { name: /Share of notes right per week/ })).toBeVisible();

    // Pointing at a week reads it out under the chart.
    const chart = page.getByRole('region', { name: 'Time per week' });
    const box = (await chart.locator('svg').boundingBox())!;
    await page.mouse.move(box.x + box.width - 20, box.y + box.height / 2);
    await expect(chart.locator('.trend-readout')).toHaveText(/^Week of .*: (40 min on 1 day|no practice)$/);

    await page.getByText('The same weeks as a table').click();
    await expect(page.locator('.stats-screen .pt-table tbody tr')).toHaveCount(12);

    const skills = page.getByRole('region', { name: 'How each skill has come along' });
    await expect(skills.locator('tbody tr')).toHaveCount(2);
    await expect(skills.locator('tbody tr').first()).toContainText('right hand');
    await expect(skills.locator('tbody tr').first()).toContainText('70%98% ▲ 28%80 bpm (from 60)');
    await expect(skills.locator('tbody tr').nth(1)).toContainText('▼ 10%');

    const areas = page.getByRole('region', { name: 'Where the time went' });
    await expect(areas).toContainText('Practice1 h 8 min · 75%');

    await page.getByRole('group', { name: 'Time range' }).getByRole('button', { name: '26 weeks' }).click();
    await expect(page.getByRole('region', { name: 'The last 26 weeks' })).toBeVisible();
  });

  test('personal bests: the best day, week and streak of all time, and milestones of hours', async ({ app, page }) => {
    await seedLog(page);
    await app.screen('Stats');
    const bests = page.getByRole('region', { name: 'Personal bests, all time' });
    await expect(bests.locator('.tile').nth(0)).toContainText('Best day40 min');
    await expect(bests.locator('.tile').nth(1)).toContainText(/^Best week40 min/);
    await expect(bests.locator('.tile').nth(2)).toContainText('Longest streak1 dayNow: 1 day');
    await expect(bests.locator('.tile').nth(3)).toContainText('Time in all1 h 30 minNext: 5 hours in all, 3 h 30 min to go');
    const milestones = bests.getByRole('list', { name: 'Milestones of time in all' }).getByRole('listitem');
    await expect(milestones).toHaveCount(9);
    await expect(milestones.nth(0)).toHaveText('1 h, reached');
    await expect(milestones.nth(1)).toHaveText('5 h, next');
    await expect(milestones.nth(2)).toHaveText('10 h, not yet');
    await expect(bests.locator('.pb-new')).toHaveCount(0);                         // nothing played today
  });

  test('Home marks the records today set: a best day and week, and an hour in all', async ({ app, page }) => {
    await page.evaluate(() => {
      const now = new Date(), DAY = 86_400_000, MIN = 60_000;
      const today = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);
      const day = (ms: number) => ({ ms, notes: 10, areas: { practice: ms }, runs: 0, good: 0 });
      // Two weeks ago is always another week, whatever today's weekday.
      localStorage.setItem('ppt.practice.v1', JSON.stringify({ [today - 14]: day(40 * MIN), [today]: day(45 * MIN) }));
    });
    await page.reload();
    void app;
    const card = page.getByRole('region', { name: 'Practice time' });
    // One day is not a longer streak than the one before: no streak record.
    await expect(card.locator('.pb-new')).toHaveText('New today: best day (45 min) · best week (45 min) · 1 hour in all');
    await expect(card).toContainText('Next milestone: 5 hours in all, 3 h 35 min to go.');
  });

  for (const theme of ['light', 'dark'] as const) {
    test(`with data, has no serious accessibility violations (${theme})`, async ({ app, page }) => {
      await page.evaluate((t) => localStorage.setItem('ppt.theme', JSON.stringify(t)), theme);
      await seedLog(page);
      await app.screen('Stats');
      await page.getByText('The same weeks as a table').click();
      const { violations } = await new AxeBuilder({ page }).analyze();
      const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
    });
  }

  test('Home links to the stats from the practice-time card', async ({ app, page }) => {
    void app;
    await page.getByRole('region', { name: 'Practice time' }).getByRole('button', { name: 'See your stats' }).click();
    await expect(page.locator('.stats-screen')).toBeVisible();
  });
});
