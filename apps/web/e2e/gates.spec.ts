import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

const STAGE0 = ['orient.find.C.R', 'orient.find.G.R', 'orient.fingers.C.R', 'orient.fingers.C.L', 'orient.octaves.C.B'];

/** Make skills solid (good runs on two days, two days ago) and optionally save stage test results, then reload. */
async function seed(page: Page, skills: string[], gates?: unknown): Promise<void> {
  await page.evaluate(([list, book]) => {
    const now = Date.now(), DAY = 86_400_000, records: Record<string, unknown> = {};
    for (const skill of list as string[]) {
      records[skill] = { skill, attempts: 3, recent: [1, 1, 1], recentAt: [now - 3 * DAY, now - 3 * DAY, now - 2 * DAY], best: 1, bestBpm: null, lastPlayed: now - 2 * DAY, step: 1, due: now + 5 * DAY };
    }
    localStorage.setItem('ppt.progress.v1', JSON.stringify(records));
    if (book) localStorage.setItem('ppt.gates.v1', JSON.stringify(book));
  }, [skills, gates] as const);
  await page.reload();
}

test.describe('Stage tests', () => {
  test('stay shut until the stage’s skills are solid, and later stages offer no new skills until then', async ({ app, page }) => {
    void app;
    const card = page.getByRole('region', { name: 'Stage tests' });
    await expect(card).toContainText('Stage 0 · Orientation');
    await expect(card).toContainText('Opens when 5 more of its 5 skills are solid.');
    await expect(card.getByRole('button', { name: 'Take the test' })).toHaveCount(0);
    await seed(page, STAGE0);
    await app.skillKeys();
    await expect(page.getByRole('button', { name: /^C major five-finger pattern, right hand: locked/ }).first()).toBeVisible();
  });

  test('a test shows nothing on the keys; missed items come back in sessions the way they were tested', async ({ app, page }) => {
    await seed(page, STAGE0);
    const card = page.getByRole('region', { name: 'Stage tests' });
    await expect(card).toContainText('Ready. 2 passes on different days needed.');
    await card.getByRole('button', { name: 'Take the test' }).click();
    await expect(page.locator('.test-screen')).toContainText('Item 1 of 5');
    await expect(page.locator('.kb .key.target')).toHaveCount(0);
    await expect(page.locator('.kb .nm')).toHaveCount(0);
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Skip this item' }).click();
    await expect(page.getByRole('heading', { name: 'Not this time' })).toBeVisible();
    await expect(page.locator('.tr-sections tbody tr')).toHaveCount(2);
    await expect(page.locator('.tr-missed li')).toHaveCount(5);
    await page.getByRole('button', { name: 'Done' }).click();

    await expect(card).toContainText('Ready tomorrow. One attempt a day.');
    const today = page.getByRole('list', { name: "Today's drills" });
    await expect(today.locator('.sl-tag.refresh')).toHaveCount(2);
    await expect(today).toContainText(/from (memory|the staff)/);
    await page.getByRole('button', { name: "Start today's session" }).click();
    const show = page.getByRole('group', { name: 'Show' });
    await expect(show.locator('button[aria-pressed="true"]')).toHaveCount(1);
    await expect(show.locator('button:disabled')).toHaveCount(2);                // the refresh item sets how it is shown
  });

  test('a test left half way carries on with the same items, and stopping counts the rest as missed', async ({ app, page }) => {
    await seed(page, STAGE0);
    await page.getByRole('region', { name: 'Stage tests' }).getByRole('button', { name: 'Take the test' }).click();
    await page.getByRole('button', { name: 'Skip this item' }).click();
    const second = (await page.locator('.test-prompt').textContent()) ?? '';
    await app.screen('Home');
    await expect(page.getByRole('region', { name: 'Stage tests' })).toContainText('1 of 5 played');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.locator('.test-prompt')).toHaveText(second);
    await page.getByRole('button', { name: 'Stop…' }).click();
    await page.getByRole('button', { name: 'Stop the test' }).click();
    await expect(page.getByRole('heading', { name: 'Not this time' })).toBeVisible();
  });

  test('an item played right from memory passes, and the screens have no serious accessibility problems', async ({ app, page }) => {
    await page.evaluate(() => {
      const item = { drill: 'five.major', key: 'C', hand: 'R', skill: 'five.major.C.R', see: 'memory', stage: 1, timing: 'wait' };
      localStorage.setItem('ppt.test', JSON.stringify({ stage: 1, kind: 'test', items: [item], results: [null], startedAt: Date.now() }));
      localStorage.setItem('ppt.screen', JSON.stringify('test'));
    });
    await page.reload();
    await expect(page.locator('.test-name')).toHaveText('C major five-finger pattern');
    const axe = async (): Promise<string[]> => (await new AxeBuilder({ page }).analyze()).violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`);
    expect(await axe()).toEqual([]);
    for (const k of 'asdfgfdsa') { await app.tap(k); }
    await expect(page.getByRole('heading', { name: 'Test passed' })).toBeVisible();
    await expect(page.locator('.tr-sections tbody')).toContainText('From memory100%✓ passed');
    expect(await axe()).toEqual([]);
  });

  test('once passed on two days, the next stage opens and a spot check is booked', async ({ app, page }) => {
    const now = Date.now(), DAY = 86_400_000;
    await seed(page, STAGE0, { gates: { 0: { stage: 0, passes: [now - 2 * DAY, now - DAY], passed: true, passedAt: now - DAY, strikes: [], check: { step: 0, due: now + 29 * DAY }, history: [] } }, refresh: [] });
    const card = page.getByRole('region', { name: 'Stage tests' });
    await expect(card).toContainText('Stage 1 · Five-finger patterns');
    await expect(card).toContainText('Opens when 44 more of its 44 skills are solid.');
    await app.skillKeys();
    const map = page.getByRole('region', { name: 'Stage tests' });
    await expect(map).toContainText(/Passed .*Next spot check/);
    await expect(page.getByRole('button', { name: /^C major five-finger pattern, right hand: not started/ }).first()).toBeVisible();
    // The skill map shows the passed stage and the next in full; the six after them are folded.
    await expect(map.locator('.st-row:visible')).toHaveCount(2);
    const later = map.getByRole('button', { name: /^Later stages: 6/ });
    await expect(later).toHaveAttribute('aria-expanded', 'false');
    await later.click();
    await expect(map.locator('.st-row:visible')).toHaveCount(8);
    await expect(map).toContainText('Stage 8 · Widening');
  });
});
