import { expect, test } from './fixtures';
import { fakeMidi, sendMidi } from './midi';

test.describe('Settings', () => {
  test.beforeEach(async ({ app }) => { await app.screen('Settings'); });

  test('shows the last note played and where it came from', async ({ page }) => {
    await expect(page.locator('.last-note')).toHaveText('Play a key to check that it arrives.');
    await page.keyboard.press('d');                                        // E above middle C
    await expect(page.locator('.last-note')).toContainText('E4');
    await expect(page.locator('.last-note')).toContainText('from computer keyboard');
  });

  test('timing correction can be nudged, survives a reload and resets', async ({ page }) => {
    const offset = page.locator('.offset');
    await expect(offset).toHaveText('0 ms');
    await page.getByRole('button', { name: /more correction/ }).click();
    await page.getByRole('button', { name: /more correction/ }).click();
    await expect(offset).toHaveText('+10 ms');
    await page.reload();
    await expect(offset).toHaveText('+10 ms');
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(offset).toHaveText('0 ms');
  });

  test('the latency test counts in and can be stopped', async ({ page }) => {
    await page.getByRole('button', { name: 'Start the latency test' }).click();
    await expect(page.locator('.taptest')).toContainText('Get ready');
    await expect(page.locator('.tap-dots span')).toHaveCount(16);
    await page.getByRole('button', { name: 'Stop', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Start the latency test' })).toBeVisible();
  });

  test('shows the sustain pedal as it arrives, and turns one that works the other way round', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Settings');
    const state = page.locator('.pedal-state');
    await expect(state).toHaveText('Press the pedal to check that it arrives.');
    await sendMidi(page, [0xb0, 64, 127]);
    await expect(state).toHaveText('The pedal is down.');
    await sendMidi(page, [0xb0, 64, 0]);
    await expect(state).toHaveText('The pedal is up.');
    await page.getByLabel('My pedal works the other way round').check();
    await sendMidi(page, [0xb0, 64, 0]);
    await expect(state).toHaveText('The pedal is down.');
    await page.reload();
    await expect(page.getByLabel('My pedal works the other way round')).toBeChecked();
  });

  test('theme and volume settings persist', async ({ page }) => {
    await page.getByRole('group', { name: 'Theme' }).getByRole('button', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByLabel('Metronome click').fill('40');
    await page.reload();
    await expect(page.getByLabel('Metronome click')).toHaveValue('40');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});

test.describe('Piano sound', () => {
  test.beforeEach(async ({ app }) => { await app.screen('Settings'); });

  test('loads the recorded piano when sound starts, and can switch to the synth', async ({ page }) => {
    const group = page.getByRole('group', { name: 'Piano sound' });
    await expect(group.getByRole('button', { name: 'Recorded piano' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Play a test chord' }).click();
    await expect(page.getByText(/^Recording loaded\. The recording is Upright Piano KW\. .* Licence: CC0 1\.0/)).toBeVisible({ timeout: 10_000 });
    await group.getByRole('button', { name: 'Synthesised' }).click();
    await expect(page.getByText(/Upright Piano KW/)).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('group', { name: 'Piano sound' }).getByRole('button', { name: 'Synthesised' })).toHaveAttribute('aria-pressed', 'true');
  });
});
