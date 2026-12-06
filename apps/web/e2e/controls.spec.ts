import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

/** A stand-in MIDI keyboard: Web MIDI is replaced before the page loads, so messages go through the app's real MIDI path. */
async function fakeMidi(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const input = { name: 'Test keys', state: 'connected', onmidimessage: null as null | ((m: { data: Uint8Array; timeStamp: number }) => void) };
    (window as unknown as { midiIn: typeof input }).midiIn = input;
    Object.defineProperty(navigator, 'requestMIDIAccess', { value: async () => ({ inputs: new Map([['1', input]]), onstatechange: null }) });
  });
  await page.reload();
}
const send = (page: Page, ...bytes: number[]): Promise<void> =>
  page.evaluate((data) => (window as unknown as { midiIn: { onmidimessage: (m: { data: Uint8Array; timeStamp: number }) => void } }).midiIn.onmidimessage({ data: new Uint8Array(data), timeStamp: performance.now() }), bytes);

test.describe('Keys and buttons for actions', () => {
  test('N goes to the next drill, and − and + change the tempo', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('Major five-finger pattern').click();
    await page.getByRole('group', { name: 'Timing' }).getByRole('button', { name: 'Tempo' }).click();
    await expect(page.locator('.tempo output')).toHaveText('60 bpm');
    await page.keyboard.press('+');
    await page.keyboard.press('=');
    await expect(page.locator('.tempo output')).toHaveText('80 bpm');
    await page.keyboard.press('-');
    await expect(page.locator('.tempo output')).toHaveText('70 bpm');
    await page.keyboard.press('n');
    await expect(app.drill('Minor five-finger pattern')).toHaveAttribute('aria-pressed', 'true');
  });

  test('a button on the MIDI keyboard is assigned in Settings and then does its action, and drum pads play nothing', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Settings');
    await expect(page.getByRole('region', { name: 'Keyboard input' })).toContainText('Connected: Test keys');
    const card = page.getByRole('region', { name: 'Buttons on your keyboard' });
    await card.getByRole('button', { name: 'Assign loop on or off' }).click();
    await expect(card).toContainText('Press a button, pad or pedal…');
    await send(page, 0xb0, 115, 127);
    await send(page, 0xb0, 115, 0);
    await expect(card.getByRole('row', { name: /Loop on or off/ })).toContainText('Button 115 (channel 1)');
    await card.getByRole('button', { name: 'Assign next drill' }).click();
    await send(page, 0x99, 40, 100);
    await expect(card.getByRole('row', { name: /Next drill/ })).toContainText('Pad 40 (channel 10)');

    await app.screen('Practice');
    const loop = page.getByRole('button', { name: /Loop/ });
    await expect(loop).toHaveAttribute('aria-pressed', 'false');
    await send(page, 0xb0, 115, 127);
    await expect(loop).toHaveAttribute('aria-pressed', 'true');
    await send(page, 0xb0, 115, 0);
    const first = await page.locator('button.drill[aria-pressed="true"]').textContent();
    await send(page, 0x99, 40, 100);
    await expect(page.locator('button.drill[aria-pressed="true"]')).not.toHaveText(first ?? '');

    // An unassigned pad plays nothing; a key on channel 1 does.
    await send(page, 0x99, 60, 100);
    await expect(page.locator('.kb .key.down, .kb .key.held, .kb .key.wrong')).toHaveCount(0);
    await send(page, 0x90, 62, 100);
    await expect(page.locator('.kb [data-midi="62"]')).toHaveClass(/down|held|wrong/);
  });

  test('the drum-pad switch is saved', async ({ app, page }) => {
    await app.screen('Settings');
    const box = page.getByRole('checkbox', { name: 'Play drum pads as notes (channel 10)' });
    await expect(box).not.toBeChecked();
    await box.check();
    await page.reload();
    await app.screen('Settings');
    await expect(page.getByRole('checkbox', { name: 'Play drum pads as notes (channel 10)' })).toBeChecked();
  });
});
