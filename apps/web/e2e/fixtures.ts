import { type Locator, type Page, expect, test as base } from '@playwright/test';

/**
 * Shared fixture: every test starts on a fresh page (empty localStorage) and fails if the
 * page logs a console error or throws.
 *
 * The Practice tests were written on I – V – vi – IV in C, the app's first default drill, so a test starts there
 * unless it opens another. A new player's default is now stage 0's first drill: `test.use({ firstRun: true })`
 * starts from the app's own defaults, as a new player sees them.
 */
export const test = base.extend<{ app: App; firstRun: boolean }>({
  firstRun: [false, { option: true }],
  app: async ({ page, firstRun }, use) => {
    const errors: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    if (!firstRun) {
      await page.addInitScript(() => { if (localStorage.getItem('ppt.drill') == null) localStorage.setItem('ppt.drill', JSON.stringify('prog.1564')); });
    }
    await page.goto('/');
    await expect(page.getByRole('navigation', { name: 'Screen' })).toBeVisible();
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

  /** Switch screen from the header. Waits for the screen to be drawn, since input listeners attach after render. */
  async screen(name: 'Home' | 'Practice' | 'Skill map' | 'Pieces' | 'Explore' | 'Jam' | 'Stats' | 'Settings'): Promise<void> {
    await this.page.getByRole('navigation', { name: 'Screen' }).getByRole('button', { name, exact: true }).click();
    const drawn = { Home: '.home', 'Skill map': '.skills', Pieces: '.pieces', Stats: '.stats-screen', Settings: '.settings' }[name as string] ?? '.kb .key';
    await expect(this.page.locator(drawn).first()).toBeVisible();
  }

  /** The Skill map screen's Keys view: every drill by key and hand. */
  async skillKeys(): Promise<void> {
    await this.screen('Skill map');
    await this.page.getByRole('group', { name: 'Show the skills as' }).getByRole('button', { name: 'Keys' }).click();
    await expect(this.page.locator('.skill-map')).toBeVisible();
  }

  /** Replace saved progress (ProgressStore's storage format) and reload. */
  async seedProgress(records: Record<string, object>): Promise<void> {
    await this.page.evaluate((r) => localStorage.setItem('ppt.progress.v1', JSON.stringify(r)), records);
    await this.page.reload();
  }

  /** A drill in the Practice library, matched on its exact title (the button also says its mastery to screen readers). */
  drill(title: string): Locator {
    return this.page.locator('button.drill').filter({ hasText: new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}, (new|learning|solid|stale)$`) });
  }

  /** Open a drill from the Practice library, unfolding its stage first if it is folded. */
  async openDrill(title: string): Promise<void> {
    const drill = this.drill(title);
    if (!(await drill.isVisible())) {
      await this.page.locator('.library .stage').filter({ has: drill }).locator('.disclosure-head button').click();
    }
    await drill.click();
  }

  get prompt(): Locator { return this.page.locator('.prompt .name'); }
  get stats(): Locator { return this.page.locator('.stats'); }
  get summary(): Locator { return this.page.locator('.summary'); }
  get overlay(): Locator { return this.page.locator('.lane-overlay'); }
}
