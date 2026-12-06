import { drillById, expand } from '@ppt/curriculum';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** Computer keys for the C position from middle C, by the names the staff gives screen readers. */
const KEY_FOR: Record<string, string> = { 'C 4': 'a', 'D 4': 's', 'E 4': 'd', 'F 4': 'f', 'G 4': 'g' };

/** The notes on the staff, read from its description for screen readers ("…: C 4, E 4, D 4."). */
async function staffNotes(page: Page): Promise<string[]> {
  const label = (await page.locator('svg.staff').getAttribute('aria-label')) ?? '';
  return label.match(/ steps?: ([^.]+)\./)![1].split(', ');
}

test.describe('Sight-reading', () => {
  test('a new tune on the staff each run, read with nothing on the keys, in bars with a time signature', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('Sight-reading: five-finger tunes').click();
    const show = page.getByRole('group', { name: 'Show' });
    await expect(show.getByRole('button', { name: 'Staff only' })).toHaveAttribute('aria-pressed', 'true');
    await expect(show.getByRole('button', { name: 'Keys' })).toBeDisabled();
    await expect(show.getByRole('button', { name: 'Memory' })).toBeDisabled();
    await expect(page.locator('.prompt .fn')).toHaveText('A new tune: read it through first, then play');
    await expect(page.locator('svg.staff')).toHaveAttribute('aria-label', /^Treble staff, no key signature, 4\/4 time\. \d+ steps: /);
    await expect(page.locator('svg.staff text.time')).toHaveText(['4', '4']);
    await expect(page.locator('svg.staff line.bar')).toHaveCount(3);              // four bars
    await expect(page.locator('.kb .key.target')).toHaveCount(0);

    // Read it, play it.
    const notes = await staffNotes(page);
    await app.tap(notes.map((n) => KEY_FOR[n]).join(''));
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    await expect(page.locator('.summary')).toContainText(`${notes.length} of ${notes.length} steps clean`);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(saved['sight.five.C.R']).toMatchObject({ attempts: 1, recent: [1] });

    // Again brings a different tune (new tunes can repeat one, so try a few).
    const before = await page.locator('svg.staff').getAttribute('aria-label');
    let changed = false;
    await page.getByRole('button', { name: 'Again, a new tune' }).click();
    for (let i = 0; i < 4 && !changed; i++) {
      changed = (await page.locator('svg.staff').getAttribute('aria-label')) !== before;
      if (!changed) await page.getByRole('button', { name: 'New tune' }).click();
    }
    expect(changed).toBe(true);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toHaveCount(0);
  });

  test('minor tunes: read in the minor key signature and played in the minor position', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('Sight-reading: minor tunes').click();
    await page.getByRole('group', { name: 'Key' }).getByRole('button', { name: 'D', exact: true }).click();
    await expect(page.locator('svg.staff')).toHaveAttribute('aria-label', /^Treble staff, key signature of 1 flat: B flat, [34]\/4 time\. \d+ steps: /);
    await expect(page.locator('.kb .key.target')).toHaveCount(0);

    // D minor's five notes, D E F G A, from middle C's octave.
    const keyFor: Record<string, string> = { 'D 4': 's', 'E 4': 'd', 'F 4': 'f', 'G 4': 'g', 'A 4': 'h' };
    const notes = await staffNotes(page);
    expect(notes.every((n) => n in keyFor)).toBe(true);
    await app.tap(notes.map((n) => keyFor[n]).join(''));
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(saved['sight.minor.D.R']).toMatchObject({ attempts: 1, recent: [1] });
  });

  test('in a stage test, a sight-reading item is an unseen tune, the same one if the test is resumed', async ({ app, page }) => {
    const startedAt = 1_765_200_000_000;
    const item = { drill: 'sight.five', key: 'C', hand: 'R', skill: 'sight.five.C.R', see: 'staff', stage: 1, timing: 'wait' };
    await page.evaluate(([it, at]) => {
      localStorage.setItem('ppt.test', JSON.stringify({ stage: 1, kind: 'test', items: [it], results: [null], startedAt: at }));
      localStorage.setItem('ppt.screen', JSON.stringify('test'));
    }, [item, startedAt] as const);
    await page.reload();
    await expect(page.locator('.test-read')).toHaveText('Right hand. A tune you have not seen: read it through, then play it.');
    const tune = expand(drillById('sight.five')!, 'C', 'R', { variant: startedAt }).steps.map((s) => s.expect[0].midi);
    const letter: Record<number, string> = { 60: 'a', 62: 's', 64: 'd', 65: 'f', 67: 'g' };
    await page.reload();                                                          // resumed: the same tune
    await expect(page.locator('svg.staff')).toHaveAttribute('aria-label', /Now step 1:/);
    await expect(page.locator('.test-read')).toBeVisible();
    await app.tap(tune.map((m) => letter[m]).join(''));
    await expect(page.getByRole('heading', { name: 'Test passed' })).toBeVisible();
    await expect(page.locator('.tr-sections tbody')).toContainText('From the staff100%✓ passed');
  });
});

