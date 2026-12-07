import { expect, test } from './fixtures';

// Using the app from the computer keyboard alone.

test.describe('Keyboard navigation', () => {
  test('number keys switch screens', async ({ app: _app, page }) => {
    const nav = page.getByRole('navigation', { name: 'Screen' });
    await page.keyboard.press('3');
    await expect(nav.getByRole('button', { name: 'Skill map' })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('4');
    await expect(nav.getByRole('button', { name: 'Pieces' })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('7');
    await expect(page.locator('.stats-screen')).toBeVisible();
    await page.keyboard.press('8');
    await expect(page.locator('.settings')).toBeVisible();
    await expect(page.locator('.shortcuts dt').first()).toHaveText('1 to 8');      // the list says so too
    await page.keyboard.press('1');
    await expect(nav.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('the first Tab offers a skip link past the header, with a visible focus ring', async ({ app: _app, page }) => {
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to the screen' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    const inMain = await page.evaluate(() => !!document.activeElement?.closest('main'));
    expect(inMain).toBe(true);
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineWidth);
    expect(ring).toBe('3px');
  });

  test('Space presses a focused button instead of the screen shortcut', async ({ app: _app, page }) => {
    await page.keyboard.press('6');                                             // Jam
    const faster = page.getByRole('button', { name: 'Faster', exact: true });
    await faster.focus();
    await page.keyboard.press('Space');
    await expect(page.locator('.tempo output')).toHaveText('90 bpm');
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();     // the jam did not start
  });

  test('after a mouse click, Space works as the shortcut at once', async ({ app: _app, page }) => {
    await page.keyboard.press('6');
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    await page.keyboard.press('Space');                                          // not a second click on the button
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  });

  test('the computer keyboard still plays after a slider is used', async ({ app: _app, page }) => {
    await page.keyboard.press('8');
    await page.getByRole('slider').first().focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('a');
    await expect(page.locator('.last-note')).toContainText('Last note: C4');
  });
});

test.describe('Arrow keys in button groups', () => {
  test('move focus along a group and wrap, without pressing anything', async ({ app: _app, page }) => {
    const nav = page.getByRole('navigation', { name: 'Screen' });
    await nav.getByRole('button', { name: 'Home' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(nav.getByRole('button', { name: 'Practice' })).toBeFocused();
    await expect(nav.getByRole('button', { name: 'Home' })).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(nav.getByRole('button', { name: 'Settings' })).toBeFocused();
    await page.keyboard.press('Home');
    await expect(nav.getByRole('button', { name: 'Home' })).toBeFocused();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(page.locator('.settings')).toBeVisible();
  });

  test('stay inside their own group', async ({ app: _app, page }) => {
    await page.keyboard.press('8');
    const theme = page.getByRole('group', { name: 'Theme' });
    const buttons = theme.getByRole('button');
    await buttons.last().focus();
    await page.keyboard.press('ArrowRight');
    await expect(buttons.first()).toBeFocused();
  });
});

test.describe('Reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the waterfall starts hidden and can still be turned on', async ({ app, page }) => {
    await app.screen('Practice');
    const toggle = page.getByRole('button', { name: 'Waterfall' });
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.lane')).toHaveCount(0);
    await toggle.click();
    await expect(page.locator('.lane')).toHaveCount(1);
  });
});
