import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** Save practice days, given as minutes by days before today (0 = today), and reload. */
async function seedDays(page: Page, minutesAgo: Record<number, number>, goal = 0): Promise<void> {
  await page.evaluate(([m, g]) => {
    const now = new Date(), DAY = 86_400_000;
    const today = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / DAY);
    const days = Object.fromEntries(Object.entries(m).map(([ago, min]) => [today - Number(ago), { ms: min * 60_000, notes: min * 30, areas: {}, runs: 1, good: 1 }]));
    localStorage.setItem('ppt.practice.v1', JSON.stringify(days));
    localStorage.setItem('ppt.dailyGoal', String(g));
  }, [minutesAgo, goal] as const);
  await page.reload();
}

test.describe('Practice time', () => {
  test('Home shows the streak, today against yesterday and the goal, and the calendar', async ({ app, page }) => {
    void app;                                                          // the fixture opens the app
    await seedDays(page, { 0: 3, 1: 10, 2: 5, 4: 20 }, 15);
    await expect(page.locator('.pill.streak')).toHaveText('3 days in a row · 3 of 15 min');
    const card = page.getByRole('region', { name: 'Practice time' });
    await expect(card.locator('.tile').nth(0)).toContainText('Streak3 daysBest: 3 days');
    await expect(card.locator('.tile').nth(1)).toContainText('Today3 min▼ 7 min less than yesterday');
    await expect(card.getByRole('meter', { name: 'Daily goal' })).toHaveAttribute('aria-valuetext', '3 of 15 min');
    await expect(card.getByRole('img', { name: /4 days with practice, 38 min in all/ })).toBeVisible();
    await expect(card.locator('.pcal-cell.goal:not(.pcal-legend *)')).toHaveCount(1);   // the 20-minute day
    await card.getByText('The same days as a table').click();
    await expect(card.locator('.pt-table tbody tr')).toHaveCount(4);
  });

  test('a missed day ends the streak, but today keeps it open until played', async ({ app, page }) => {
    void app;
    await seedDays(page, { 1: 6, 2: 6, 4: 6 });
    const card = page.getByRole('region', { name: 'Practice time' });
    await expect(card.locator('.tile').nth(0)).toContainText('2 daysPlay today to keep it going');
    await expect(page.locator('.pill.streak')).toHaveText('2 days in a row · 0 min today');
  });

  test('playing in Practice counts, and the goal is set in Settings', async ({ app, page }) => {
    await app.screen('Practice');
    for (let i = 0; i < 6; i++) { await app.tap('asdf'); await page.waitForTimeout(150); }
    await app.screen('Settings');
    await page.getByRole('group', { name: 'Daily goal' }).getByRole('button', { name: '10 min' }).click();
    await app.screen('Home');
    const card = page.getByRole('region', { name: 'Practice time' });
    await expect(card.locator('.tile').nth(1)).toContainText('Todayunder a minute');
    await expect(card.getByRole('meter', { name: 'Daily goal' })).toHaveAttribute('aria-valuetext', '0 of 10 min');
    await card.getByText('The same days as a table').click();
    await expect(card.locator('.pt-table tbody tr td').nth(1)).toHaveText('24');                // notes played
  });
});
