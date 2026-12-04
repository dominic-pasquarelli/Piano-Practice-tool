import { expect, test } from './fixtures';

test.describe('Explore screen', () => {
  test('names the chord being held', async ({ app, page }) => {
    await app.screen('Explore');
    const name = page.locator('.readout .name');
    await app.chord('adg', async () => {       // C E G
      await expect(name).toHaveText('C');
      await expect(page.locator('.readout .fn')).toContainText('I in C major');
    });
    await expect(name).toHaveText('—');
  });
});

test.describe('App shell', () => {
  test('theme and screen choice survive a reload', async ({ app, page }) => {
    const theme = page.getByRole('button', { name: /^Theme/ });
    await theme.click();                        // auto → light
    await theme.click();                        // light → dark
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await app.screen('Explore');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('.readout')).toBeVisible();
  });
});
