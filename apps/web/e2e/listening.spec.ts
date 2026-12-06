import AxeBuilder from '@axe-core/playwright';
import { type TuneQuestion, drillById, earRound } from '@ppt/curriculum';
import { seeded } from '@ppt/gates';
import { expect, test } from './fixtures';

/** Computer keys for the C position from middle C (the keyboard's base for these drills). */
const LETTER: Record<number, string> = { 60: 'a', 62: 's', 64: 'd', 65: 'f', 67: 'g' };

test.describe('Listening', () => {
  test('major or minor: each answer is marked, and a round is saved like a run of a drill', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('Major or minor? (by ear)').click();
    await expect(page.locator('.ear-heading')).toHaveText('Major or minor?');
    await expect(page.locator('.ear-dots li')).toHaveCount(6);
    await expect(page.getByRole('group', { name: 'Show' })).toHaveCount(0);       // nothing to show or hide: it is heard
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (let i = 0; i < 6; i++) {
      await page.getByRole('group', { name: 'Your answer' }).getByRole('button', { name: 'Major' }).click();
      await expect(page.locator('.ear-status')).toContainText(/^(✓ Right: C major five-finger pattern\.|✗ It was minor: C minor five-finger pattern\.)/);
      await page.getByRole('button', { name: i < 5 ? 'Next question' : 'Finish' }).click();
    }
    // As many majors as minors are asked, so answering major every time scores half.
    await expect(page.getByRole('heading', { name: 'Round complete' })).toBeVisible();
    await expect(page.locator('.summary')).toContainText('50% right.');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(saved['hear.five.C.R']).toMatchObject({ attempts: 1, recent: [0.5] });
    const axe = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(axe.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
    await page.getByRole('button', { name: 'Again, new questions' }).click();
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  });

  test('play it back: the tune is shown on the keys after a miss, and the drill sits on the skill map as a listening skill', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('Play it back: 3 notes').click();
    await expect(page.locator('.ear-heading')).toHaveText('Play it back');
    await expect(page.locator('.ear-what')).toContainText('it starts on the key note, C');
    await page.clock.install();
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.clock.runFor(20_000);
    await expect(page.locator('.ear-status')).toHaveText('Your turn: play it back.');
    await app.tap('kkk');                                                       // three high Cs: right in any octave, but only where the tune has a C
    await expect(page.locator('.ear-status')).toContainText(/^✗ [12] of 3 notes\. The tune was C \w \w; you played C C C\.$/);
    expect(await page.locator('.kb .key.target').count()).toBeGreaterThanOrEqual(2);
    await app.screen('Skill map');
    await expect(page.getByRole('button', { name: 'Major or minor? Five-finger patterns on C: locked until C minor five-finger pattern, right hand is solid' })).toHaveText('♪');
  });

  test('a listening item in a stage test: heard after the key chord, once more if wanted, and scored in its own section', async ({ app, page }) => {
    const startedAt = 1_765_000_000_000;
    const item = { drill: 'echo.3', key: 'C', hand: 'R', skill: 'echo.3.C.R', see: 'listening', stage: 1, timing: 'wait' };
    await page.evaluate(([it, at]) => {
      localStorage.setItem('ppt.test', JSON.stringify({ stage: 1, kind: 'test', items: [it], results: [null], startedAt: at }));
      localStorage.setItem('ppt.screen', JSON.stringify('test'));
    }, [item, startedAt] as const);
    await page.clock.install();
    await page.reload();
    await expect(page.locator('.ear .eyebrow')).toHaveText('Item 1 of 1 · Listening');
    // The same seed as the app: the test is rebuilt from when it started and the item's place.
    const tunes = (earRound(drillById('echo.3')!, 'C', 'R', seeded(startedAt)) as TuneQuestion[]).map((q) => q.tune.map((n) => LETTER[n.midi]).join(''));
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (const [i, tune] of tunes.entries()) {
      await page.clock.runFor(20_000);
      await expect(page.locator('.ear-status')).toHaveText('Your turn: play it back.');
      if (i === 0) {
        await page.getByRole('button', { name: 'Hear it once more' }).click();
        await page.clock.runFor(10_000);
        await expect(page.getByRole('button', { name: 'Heard again' })).toBeDisabled();
      }
      await app.tap(tune);
      if (i < tunes.length - 1) await expect(page.locator('.ear-dots li.done')).toHaveCount(i + 1);   // no marks in a test
    }
    await expect(page.getByRole('heading', { name: 'Test passed' })).toBeVisible();
    await expect(page.locator('.tr-sections tbody')).toContainText('Listening100%✓ passed');
  });
});
