import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures';

// Automated accessibility check of every screen, in light and dark: no serious or critical axe violations.
const SCREENS = ['Home', 'Practice', 'Skill map', 'Explore', 'Jam', 'Stats', 'Settings'] as const;

for (const theme of ['light', 'dark'] as const) {
  test.describe(`Accessibility (${theme})`, () => {
    for (const screen of SCREENS) {
      test(`${screen} has no serious violations`, async ({ app, page }) => {
        await page.evaluate((t) => localStorage.setItem('ppt.theme', JSON.stringify(t)), theme);
        await page.reload();
        await app.screen(screen);
        const { violations } = await new AxeBuilder({ page }).analyze();
        const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
      });
    }

    test('A lesson has no serious violations, read and then asked', async ({ app }) => {
      const page = app.page;
      await page.evaluate((t) => {
        localStorage.setItem('ppt.theme', JSON.stringify(t)); localStorage.setItem('ppt.screen', '"lesson"'); localStorage.setItem('ppt.lesson', '"lesson.keysig"');
      }, theme);
      await page.reload();
      const check = async (): Promise<void> => {
        const { violations } = await new AxeBuilder({ page }).analyze();
        const serious = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
      };
      await check();
      await page.getByRole('button', { name: 'Now the questions (4)' }).click();
      await check();
    });
  });
}
