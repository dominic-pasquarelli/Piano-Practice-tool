import { expect, test } from './fixtures';

test.describe('Your keyboard', () => {
  test('a bigger keyboard widens the on-screen one; a smaller one stripes the keys it lacks', async ({ app, page }) => {
    await app.screen('Settings');
    const size = page.getByRole('combobox', { name: 'Keys' });
    await expect(size).toHaveValue('49');
    await size.selectOption('88');
    await expect(page.getByRole('region', { name: 'Your keyboard', exact: true })).toContainText('Now from A0 to C8.');
    await app.screen('Practice');
    await expect(page.locator('.kb .key')).toHaveCount(88);
    await expect(page.locator('.kb .key.off')).toHaveCount(0);
    await app.screen('Settings');
    await size.selectOption('25');
    await app.screen('Practice');
    await expect(page.locator('.kb .key')).toHaveCount(49);                      // the drills' 49 keys are always shown
    await expect(page.locator('.kb .key.off')).toHaveCount(24);
  });

  test('a drill off the keyboard says which octave button reaches it', async ({ app, page }) => {
    await page.evaluate(() => localStorage.setItem('ppt.keyRange', JSON.stringify({ lo: 60, hi: 84 })));
    await page.reload();
    await app.screen('Practice');
    await app.drill('Major five-finger pattern').click();
    await page.getByRole('group', { name: 'Hand' }).getByRole('button', { name: 'R' }).click();
    await expect(page.locator('.kb-hint')).toHaveCount(0);
    await page.getByRole('group', { name: 'Hand' }).getByRole('button', { name: 'L' }).click();
    await expect(page.locator('.kb-hint')).toHaveText("This needs C3 to G3. Press your keyboard's octave down (−) button once.");
    await app.drill('Every octave').click();
    await expect(page.locator('.kb-hint')).toContainText('cannot reach all of it at once');
  });

  test('Find my keyboard takes the lowest and the highest key played', async ({ app, page }) => {
    await app.screen('Settings');
    const card = page.getByRole('region', { name: 'Your keyboard', exact: true });
    await card.getByRole('button', { name: 'Find my keyboard' }).click();
    await expect(card).toContainText('Play the lowest key');
    await app.tap('ad');
    await expect(card).toContainText('less than an octave apart');
    await app.tap('ak');
    await expect(card).toContainText('Now from C4 to C5.');
    await expect(page.getByRole('combobox', { name: 'Keys' })).toHaveValue('found');
    await expect(page.getByRole('combobox', { name: 'Keys' }).locator('option:checked')).toHaveText('13 keys (found)');
  });
});
