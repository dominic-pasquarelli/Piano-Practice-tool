import { expect, test } from './fixtures';

test.describe('Jam', () => {
  test.beforeEach(async ({ app, page }) => {
    await app.screen('Jam');
    for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Faster' }).click();   // 160 bpm: a chord every 1.5 s
    await expect(page.locator('.tempo output')).toHaveText('160 bpm');
  });

  test('lights the scale and the first chord before starting', async ({ app, page }) => {
    await expect(page.locator('.jam-now .name')).toHaveText('—');
    for (const m of [60, 64, 67]) await expect(app.key(m)).toHaveClass(/tone.*strong|strong.*tone/);
    await expect(app.key(62)).toHaveClass(/tone/);               // D: in C major pentatonic
    await expect(app.key(62)).not.toHaveClass(/strong/);
    await expect(app.key(65)).not.toHaveClass(/tone/);           // F: not in the pentatonic scale
    await app.tap('d');
    await expect(page.locator('.jam-now')).toContainText('Last note E: chord tone');
  });

  test('counts in, then loops the progression', async ({ page }) => {
    const name = page.locator('.jam-now .name');
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('.jam-now .fn')).toHaveText('Count-in');
    await expect(name).toHaveText('C', { timeout: 5000 });
    await expect(page.locator('.jam-now .chip.now')).toContainText('C');
    await expect(name).toHaveText('G', { timeout: 5000 });
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  });

  test('lights can be turned off', async ({ page }) => {
    await page.getByRole('button', { name: 'Scale tones' }).click();
    await expect(page.locator('.kb .key.tone')).toHaveCount(13);   // C ×5, E ×4, G ×4 on keys C2 to C6
    await page.getByRole('button', { name: 'Chord tones' }).click();
    await expect(page.locator('.kb .key.tone')).toHaveCount(0);
  });
});
