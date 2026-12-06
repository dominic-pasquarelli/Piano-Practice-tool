import { expect, test } from './fixtures';

const DAY = 24 * 3600 * 1000;
const solid = (skill: string, daysAgo: number) => {
  const at = Date.now() - daysAgo * DAY;
  return { skill, attempts: 3, recent: [1, 1, 1], best: 1, bestBpm: null, lastPlayed: at, step: 1, due: at + 3 * DAY };
};

test.describe('Skill map', () => {
  test('a new player has exactly one open skill', async ({ app, page }) => {
    await page.getByRole('button', { name: 'Open the skill map' }).click();
    const open = page.locator('.skill-map .sm-chip:not(.locked)');
    await expect(open).toHaveCount(1);
    await expect(open).toHaveAttribute('title', 'Finger numbers in C position, right hand: not started');
    await expect(page.locator('.skill-map .sm-chip.locked').first()).toBeDisabled();
    await expect(app.page.locator('.skill-map thead th')).toHaveCount(13);
  });

  test('shows mastery and opens a skill in Practice', async ({ app, page }) => {
    // Stage 1's skills open once the stage 0 test has been passed.
    await page.evaluate(() => localStorage.setItem('ppt.gates.v1', JSON.stringify({ gates: { 0: { stage: 0, passes: [1, 2], passed: true, passedAt: 2, strikes: [], history: [] } }, refresh: [] })));
    await app.seedProgress({ 'five.major.C.R': solid('five.major.C.R', 1), 'five.major.G.R': solid('five.major.G.R', 1) });
    await app.screen('Home');
    await page.getByRole('navigation', { name: 'Screen' }).getByRole('button', { name: 'Skill map' }).click();
    await expect(page.getByRole('button', { name: 'C major five-finger pattern, right hand: solid' })).toHaveClass(/solid/);
    await page.getByRole('button', { name: 'G major five-finger pattern, left hand: not started' }).click();
    await expect(page.locator('.top .card .eyebrow').last()).toHaveText('G major five-finger pattern · Left hand · up and down');
    await expect(app.drill('Major five-finger pattern')).toHaveAttribute('aria-pressed', 'true');
  });
});
