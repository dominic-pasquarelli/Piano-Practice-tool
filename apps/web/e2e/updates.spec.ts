import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';

type Update = { state: string; current: string; version?: string; percent?: number; canInstall: boolean };

/** Stand in for the desktop shell's preload (apps/desktop/preload.cjs): a starting state, a way to change it, and a log of calls. */
async function fakeDesktop(page: Page, start: Update): Promise<void> {
  await page.addInitScript((s) => {
    const w = window as unknown as Record<string, unknown>;
    let state = s;
    const listeners = new Set<(u: unknown) => void>();
    const calls: string[] = [];
    w.__desktopCalls = calls;
    w.__setUpdate = (u: typeof s) => { state = u; listeners.forEach((l) => l(u)); };
    w.desktop = {
      getUpdate: async () => state,
      onUpdate: (l: (u: unknown) => void) => { listeners.add(l); return () => listeners.delete(l); },
      checkForUpdates: async () => { calls.push('check'); return state; },
      restartToUpdate: async () => { calls.push('restart'); },
      openRelease: async () => { calls.push('open'); },
    };
  }, start);
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Screen' })).toBeVisible();
}
const setUpdate = (page: Page, u: Update) => page.evaluate((x) => (window as unknown as { __setUpdate(u: unknown): void }).__setUpdate(x), u);
const calls = (page: Page) => page.evaluate(() => (window as unknown as { __desktopCalls: string[] }).__desktopCalls);
const banner = (page: Page) => page.locator('.update-banner');

test.describe('Desktop updates', () => {
  test('a browser shows neither the banner nor the version card', async ({ app }) => {
    await expect(banner(app.page)).toHaveCount(0);
    await app.screen('Settings');
    await expect(app.page.getByRole('region', { name: 'App version' })).toHaveCount(0);
  });

  test('an update ready to install shows a banner; Restart now installs it, Later puts it off', async ({ app, page }) => {
    await fakeDesktop(page, { state: 'none', current: '0.1.0', canInstall: true });
    await expect(banner(page)).toHaveCount(0);
    await setUpdate(page, { state: 'ready', current: '0.1.0', version: '0.1.1', canInstall: true });
    await expect(banner(page)).toContainText('Version 0.1.1 is ready to install.');
    expect((await new AxeBuilder({ page }).include('.update-banner').analyze()).violations).toEqual([]);
    await banner(page).getByRole('button', { name: 'Restart now' }).click();
    expect(await calls(page)).toEqual(['restart']);
    await banner(page).getByRole('button', { name: 'Later' }).click();
    await expect(banner(page)).toHaveCount(0);
    await app.screen('Settings');
    await expect(banner(page)).toHaveCount(0);   // put off for this run of the app
  });

  test('on a Mac copy a new version opens its download page', async ({ app: _app, page }) => {
    await fakeDesktop(page, { state: 'available', current: '0.1.0', version: '0.1.1', canInstall: false });
    await expect(banner(page)).toContainText('Version 0.1.1 is out.');
    await banner(page).getByRole('button', { name: 'Download' }).click();
    expect(await calls(page)).toEqual(['open']);
  });

  test('Settings shows the version and checks for updates', async ({ app, page }) => {
    await fakeDesktop(page, { state: 'none', current: '0.1.0', canInstall: true });
    await app.screen('Settings');
    const card = page.getByRole('region', { name: 'App version' });
    await expect(card).toContainText('Piano Practice Tool 0.1.0');
    await expect(card).toContainText('Up to date.');
    await card.getByRole('button', { name: 'Check for updates' }).click();
    expect(await calls(page)).toEqual(['check']);
    await setUpdate(page, { state: 'downloading', current: '0.1.0', version: '0.1.1', percent: 40, canInstall: true });
    await expect(card).toContainText('Version 0.1.1 is downloading (40%).');
    await expect(card.getByRole('button')).toHaveCount(0);
    await setUpdate(page, { state: 'ready', current: '0.1.0', version: '0.1.1', canInstall: true });
    await card.getByRole('button', { name: 'Restart to update' }).click();
    expect(await calls(page)).toEqual(['check', 'restart']);
  });
});
