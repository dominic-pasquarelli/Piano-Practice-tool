import { expect, test } from './fixtures';

const DAY = 86_400_000;
const record = (skill: string, accuracy: number) => {
  const at = Date.now() - 2 * DAY;
  return { skill, attempts: 3, recent: [accuracy, accuracy, accuracy], best: accuracy, bestBpm: null, lastPlayed: at, step: 1, due: at + 3 * DAY };
};
const PLAYED = ['orient.fingers.C.R', 'orient.fingers.C.L', 'five.major.C.R', 'five.major.C.L', 'five.major.G.R', 'five.minor.C.R'];

test.describe('Practice mix', () => {
  test('mixes one stage as a session, each item played the way the mix chose', async ({ app, page }) => {
    await app.seedProgress(Object.fromEntries(PLAYED.map((s) => [s, record(s, s === 'five.major.C.L' ? 0.6 : 1)])));
    const card = page.getByRole('region', { name: 'Practice mix' });
    await expect(card.getByRole('group', { name: 'Stage to mix' }).getByRole('button')).toHaveText(['0', '1']);
    await expect(card.getByRole('button', { name: 'Global practice' })).toBeDisabled();
    await expect(card).toContainText('Opens once you have taken a stage test.');
    await expect(card.locator('.pm-weak li')).toHaveText(['Stage 1 · Major five-finger pattern, left hand: 60%']);
    await card.getByRole('button', { name: 'Mix stage 1: Five-finger patterns' }).click();
    const list = page.getByRole('list', { name: "Today's session" });
    await expect(list.locator('.sl-tag.mix')).toHaveCount(4);
    await expect(page.getByRole('group', { name: 'Show' }).locator('button:disabled')).toHaveCount(2);
    await expect(page.getByRole('group', { name: 'Timing' }).locator('button:disabled')).toHaveCount(1);
  });

  test('global practice covers the stages whose test was taken', async ({ app, page }) => {
    await page.evaluate(() => localStorage.setItem('ppt.gates.v1', JSON.stringify({ gates: { 0: { stage: 0, passes: [], passed: false, strikes: [], history: [{ at: 1, kind: 'test', items: [], passed: false }] } }, refresh: [] })));
    await app.seedProgress(Object.fromEntries(PLAYED.map((s) => [s, record(s, 1)])));
    const card = page.getByRole('region', { name: 'Practice mix' });
    await expect(card).toContainText('Everything from stage 0, where your stage tests were taken.');
    await card.getByRole('button', { name: 'Global practice' }).click();
    const list = page.getByRole('list', { name: "Today's session" });
    await expect(list.locator('li')).toHaveCount(2);
    await expect(list).toContainText('Finger numbers');
    await expect(list).not.toContainText('five-finger');
  });
});
