import { expect, test } from './fixtures';

const DAY = 24 * 3600 * 1000;

test.describe('Home and today\'s session', () => {
  test('a first session is five new drills in curriculum order', async ({ app: _app, page }) => {
    const plan = page.getByRole('list', { name: "Today's drills" }).getByRole('listitem');
    await expect(plan).toHaveCount(5);
    await expect(plan.nth(0)).toContainText('Finger numbers in C position');
    await expect(plan.nth(0)).toContainText('Right hand');
    await expect(plan.nth(1)).toContainText('Left hand');
    await expect(page.locator('.today h2')).toHaveText('5 new');
    // Progress counts the stages open now (stage 0 for a new player), with the whole course apart.
    const progress = page.getByRole('region', { name: 'Progress' });
    await expect(progress).toContainText(/0 of (\d+) started/);
    await expect(progress).toContainText('In stage 0, open to you now.');
    const [, open] = (await progress.textContent())?.match(/0 of (\d+) started/) ?? [];
    const [, course] = (await progress.textContent())?.match(/whole course has ([\d,]+) skills/) ?? [];
    expect(Number(open)).toBeGreaterThan(0);
    expect(Number(open)).toBeLessThan(Number(course.replace(/,/g, '')));
  });

  test('plays through a session, then summarises it', async ({ app, page }) => {
    await page.getByRole('button', { name: "Start today's session" }).click();
    await expect(page.locator('.library .eyebrow')).toHaveText("Today's session · drill 1 of 5");
    await expect(page.getByRole('group', { name: 'Hand' }).getByRole('button', { name: 'L', exact: true })).toBeDisabled();

    // Fingers 1 3 5 2 4 1 5 3 2 4 in C position: right hand from middle C, then left hand from C3 (thumb on G).
    await app.tap('adgsfagdsf');
    await page.getByRole('button', { name: 'Next: Finger numbers in C position, left hand' }).click();
    await expect(page.locator('.library .eyebrow')).toHaveText("Today's session · drill 2 of 5");
    await expect(app.stats).toContainText('Step 1 of 10');
    await app.tap('gdafsgadfs');                          // the A key is now C3
    await expect(app.summary).toContainText('10 of 10 steps clean');

    await page.getByRole('button', { name: 'End session' }).click();
    const done = page.getByRole('region', { name: 'Session complete' });
    await expect(done).toContainText('2 drills · under a minute played · 100% clean');
    await expect(done).toContainText('new → learning');
    await expect(page.locator('.today h2')).toHaveText('3 new · 2 to practise');
  });

  test('after the last drill, Keep going adds drills not yet played, and the summary counts them all', async ({ app, page }) => {
    // A session of one drill, as if the others had been played.
    await page.evaluate(() => localStorage.setItem('ppt.session', JSON.stringify({
      items: [{ drill: 'orient.fingers', key: 'C', hand: 'R', skill: 'orient.fingers.C.R', reason: 'new', before: 'new' }],
      index: 0, results: [null], startedAt: Date.now(), playedBefore: 0,
    })));
    await page.reload();
    await page.getByRole('button', { name: 'Resume session' }).click();
    await app.tap('adgsfagdsf');
    await expect(app.summary).toContainText('10 of 10 steps clean');
    await expect(page.getByRole('button', { name: 'Finish session' })).toBeVisible();
    await page.getByRole('button', { name: 'Keep going' }).click();
    await expect(page.locator('.library .eyebrow')).toHaveText("Today's session · drill 2 of 6");
    const list = page.getByRole('list', { name: "Today's session" }).getByRole('listitem');
    await expect(list).toHaveCount(6);
    await expect(list.nth(0)).toContainText('100%');
    await expect(list.filter({ hasText: 'Finger numbers in C position' }).filter({ hasText: 'Right hand' })).toHaveCount(1);   // not planned again

    await page.getByRole('button', { name: 'End session' }).click();
    const done = page.getByRole('region', { name: 'Session complete' });
    await expect(done).toContainText(/^Session complete1 drill · under a minute played · 100% clean/);
    // From the summary, the same session opens again with more drills.
    await done.getByRole('button', { name: 'Keep going' }).click();
    await expect(page.locator('.library .eyebrow')).toHaveText("Today's session · drill 2 of 6");
  });

  test('a session survives a reload and can be resumed', async ({ app, page }) => {
    await page.getByRole('button', { name: "Start today's session" }).click();
    await page.getByRole('button', { name: 'Skip drill' }).click();
    await page.reload();
    await expect(page.locator('.library .eyebrow')).toHaveText("Today's session · drill 2 of 5");
    await app.screen('Home');
    await expect(page.locator('.today h2')).toHaveText('Drill 2 of 5');
    await page.getByRole('button', { name: 'Resume session' }).click();
    await expect(app.prompt).toHaveText('1');                   // finger 1
  });

  test('due reviews come first, followed by the skill they unlock', async ({ app, page }) => {
    const now = Date.now();
    await app.seedProgress({
      'orient.fingers.C.R': { skill: 'orient.fingers.C.R', attempts: 3, recent: [1, 1, 1], best: 1, bestBpm: null, lastPlayed: now - 3 * DAY, step: 1, due: now - DAY },
    });
    const plan = page.getByRole('list', { name: "Today's drills" }).getByRole('listitem');
    await expect(plan.nth(0)).toContainText('Review');
    await expect(plan.nth(0)).toContainText('Right hand');
    await expect(plan.nth(1)).toContainText('New');
    await expect(plan.nth(1)).toContainText('Left hand');
    await expect(page.getByRole('region', { name: 'Progress' })).toContainText('1 skill due for review now');
  });
});
