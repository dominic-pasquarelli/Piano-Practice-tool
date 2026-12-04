import { expect, test } from './fixtures';

const DAY = 24 * 3600 * 1000;

test.describe('Home and today\'s session', () => {
  test('a first session is five new drills in curriculum order', async ({ app: _app, page }) => {
    const plan = page.getByRole('list', { name: "Today's drills" }).getByRole('listitem');
    await expect(plan).toHaveCount(5);
    await expect(plan.nth(0)).toContainText('C major five-finger pattern');
    await expect(plan.nth(0)).toContainText('Right hand');
    await expect(plan.nth(1)).toContainText('Left hand');
    await expect(page.locator('.today h2')).toHaveText('5 new');
  });

  test('plays through a session, then summarises it', async ({ app, page }) => {
    await page.getByRole('button', { name: "Start today's session" }).click();
    await expect(page.locator('.library .eyebrow')).toHaveText("Today's session · drill 1 of 5");
    await expect(page.getByRole('group', { name: 'Hand' }).getByRole('button', { name: 'L', exact: true })).toBeDisabled();

    await app.tap('asdfgfdsa');                          // right hand, C D E F G F E D C from middle C
    await page.getByRole('button', { name: 'Next: C major five-finger pattern, left hand' }).click();
    await expect(page.locator('.library .eyebrow')).toHaveText("Today's session · drill 2 of 5");
    await expect(app.stats).toContainText('Step 1 of 9');
    await app.tap('asdfgfdsa');                          // left hand: the A key is now C3
    await expect(app.summary).toContainText('9 of 9 steps clean');

    await page.getByRole('button', { name: 'End session' }).click();
    const done = page.getByRole('region', { name: 'Session complete' });
    await expect(done).toContainText('2 drills · 100% clean');
    await expect(done).toContainText('new → learning');
    await expect(page.locator('.today h2')).toHaveText('3 new · 2 to practise');
  });

  test('a session survives a reload and can be resumed', async ({ app, page }) => {
    await page.getByRole('button', { name: "Start today's session" }).click();
    await page.getByRole('button', { name: 'Skip drill' }).click();
    await page.reload();
    await expect(page.locator('.library .eyebrow')).toHaveText("Today's session · drill 2 of 5");
    await app.screen('Home');
    await expect(page.locator('.today h2')).toHaveText('Drill 2 of 5');
    await page.getByRole('button', { name: 'Resume session' }).click();
    await expect(app.prompt).toHaveText('C');
  });

  test('due reviews come first, followed by the skill they unlock', async ({ app, page }) => {
    const now = Date.now();
    await app.seedProgress({
      'five.major.C.R': { skill: 'five.major.C.R', attempts: 3, recent: [1, 1, 1], best: 1, bestBpm: null, lastPlayed: now - 3 * DAY, step: 1, due: now - DAY },
    });
    const plan = page.getByRole('list', { name: "Today's drills" }).getByRole('listitem');
    await expect(plan.nth(0)).toContainText('Review');
    await expect(plan.nth(0)).toContainText('Right hand');
    await expect(plan.nth(1)).toContainText('New');
    await expect(plan.nth(1)).toContainText('Left hand');
    await expect(page.getByRole('region', { name: 'Progress' })).toContainText('1 skill due for review now');
  });
});
