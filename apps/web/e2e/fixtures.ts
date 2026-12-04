import { type Locator, type Page, expect, test as base } from '@playwright/test';

/**
 * Shared fixture: every test starts on a fresh page (empty localStorage) and fails if the
 * page logs a console error or throws.
 */
export const test = base.extend<{ app: App }>({
  app: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    // Input listeners attach in an effect after the first render; wait for the keyboard to be drawn.
    await expect(page.locator('.kb .key').first()).toBeVisible();
    await use(new App(page));
    expect(errors, 'console errors').toEqual([]);
  },
});
export { expect };

/** Small page object: the parts of the app the smoke tests touch. */
export class App {
  constructor(readonly page: Page) {}

  /** A key on the on-screen keyboard. */
  key(midi: number): Locator { return this.page.locator(`.kb [data-midi="${midi}"]`); }

  /** Click on-screen keys one after another. In Wait mode clicked notes latch, so this builds chords. */
  async click(...midis: number[]): Promise<void> {
    for (const m of midis) await this.key(m).click();
  }

  /** Tap computer keys (A S D F G H J K = white keys from the drill's base C). */
  async tap(keys: string): Promise<void> {
    for (const k of keys) await this.page.keyboard.press(k);
  }

  /** Hold computer keys down together, then release them. */
  async chord(keys: string, check?: () => Promise<void>): Promise<void> {
    for (const k of keys) await this.page.keyboard.down(k);
    await check?.();
    for (const k of keys) await this.page.keyboard.up(k);
  }

  async screen(name: string): Promise<void> {
    await this.page.getByRole('navigation', { name: 'Screen' }).getByRole('button', { name, exact: true }).click();
  }

  /** A drill in the Practice library, matched on its exact title. */
  drill(title: string): Locator {
    return this.page.locator('button.drill').filter({ hasText: new RegExp(`^${title.replace(/[()]/g, '\\$&')}$`) });
  }

  get prompt(): Locator { return this.page.locator('.prompt .name'); }
  get stats(): Locator { return this.page.locator('.stats'); }
  get summary(): Locator { return this.page.locator('.summary'); }
  get overlay(): Locator { return this.page.locator('.lane-overlay'); }
}
