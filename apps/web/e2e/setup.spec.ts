import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { fakeMidi, sendMidi } from './midi';

test.describe('Get set up', () => {
  test('Home lists four steps and ticks each as it is done; the list hides itself when all are', async ({ app: _app, page }) => {
    await fakeMidi(page);
    const card = page.getByRole('region', { name: 'Get set up' });
    const step = (title: string) => card.getByRole('listitem').filter({ hasText: title });
    await expect(card).toContainText('0 of 4 done');
    await expect(step('Your keyboard sends notes')).toContainText('Found Test keys. Play any key on it.');
    expect((await new AxeBuilder({ page }).include('.checklist').analyze()).violations).toEqual([]);

    await sendMidi(page, [0x90, 60, 90]);
    await sendMidi(page, [0x80, 60, 0]);
    await expect(step('Your keyboard sends notes')).toContainText('Test keys works.');
    await expect(step('Your keyboard sends notes')).toContainText(': done');

    await expect(step('The app knows its size')).toContainText('Set to 49 keys, C2 to C6.');
    await step('The app knows its size').getByRole('button', { name: "That's right" }).click();
    await step('You can hear it').getByRole('button', { name: 'Play a test chord' }).click();
    await expect(card).toContainText('3 of 4 done');
    await expect(step('You can hear it').getByRole('button')).toHaveCount(0);

    // The latency step opens Settings at the timing card, its first button focused; using a result ticks it.
    await step('Timing is fair').getByRole('button', { name: 'Run the latency test' }).click();
    await expect(page.locator('.settings')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start the latency test' })).toBeFocused();
    await expect(page.getByRole('region', { name: 'Timing' })).toBeInViewport();
    await page.evaluate(() => localStorage.setItem('ppt.timingOffset', '20'));
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'Screen' })).toBeVisible();
    await goHome(page);
    await expect(page.getByRole('region', { name: 'Get set up' })).toHaveCount(0);   // a correction already set counts
  });

  test('can be hidden, and stays hidden', async ({ app: _app, page }) => {
    const card = page.getByRole('region', { name: 'Get set up' });
    await card.getByRole('button', { name: 'Hide this' }).click();
    await expect(card).toHaveCount(0);
    await page.reload();
    await expect(page.locator('.today')).toBeVisible();
    await expect(card).toHaveCount(0);
  });

  test('the size step opens Settings at the keyboard size; choosing one ticks it', async ({ app: _app, page }) => {
    const card = page.getByRole('region', { name: 'Get set up' });
    await card.getByRole('button', { name: 'Change it' }).click();
    const size = page.getByLabel('Keys');
    await expect(size).toBeFocused();
    await size.selectOption('61');
    await page.getByRole('navigation', { name: 'Screen' }).getByRole('button', { name: 'Home', exact: true }).click();
    await expect(card.getByRole('listitem').filter({ hasText: 'The app knows its size' })).toContainText(': done');
  });
});

async function goHome(page: Page): Promise<void> {
  await page.getByRole('navigation', { name: 'Screen' }).getByRole('button', { name: 'Home', exact: true }).click();
  await expect(page.locator('.today')).toBeVisible();
}
