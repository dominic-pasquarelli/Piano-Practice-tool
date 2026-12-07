import { expect, test } from './fixtures';

const DAY = 24 * 3600 * 1000;
const solid = (skill: string, daysAgo: number) => {
  const at = Date.now() - daysAgo * DAY;
  return { skill, attempts: 3, recent: [1, 1, 1], best: 1, bestBpm: null, lastPlayed: at, step: 1, due: at + 3 * DAY };
};

test.describe('Lessons', () => {
  test('Home offers the lesson a drill waits for; read it, answer on the keys, and the drill opens', async ({ app, page }) => {
    await app.seedProgress({ 'orient.fingers.C.R': solid('orient.fingers.C.R', 1), 'orient.fingers.C.L': solid('orient.fingers.C.L', 1) });
    await page.getByRole('region', { name: 'Lessons ready' }).getByRole('button', { name: 'Read: Notes on the keyboard' }).click();
    await expect(page.locator('.lesson-head h2')).toHaveText('Notes on the keyboard');
    await expect(page.locator('.lesson-page .lit-keys')).toHaveCount(2);
    await page.getByRole('button', { name: 'Now the questions (4)' }).click();

    const status = page.locator('.ear-status');
    await expect(page.locator('.lesson-prompt')).toHaveText('Play any C.');
    await app.click(62);                                                          // D: wrong
    await expect(status).toHaveText('Not quite. C is the white key just left of a group of two black keys.');
    await app.click(48);                                                          // any C will do
    await expect(status).toHaveText(/^Right\./);
    await page.keyboard.press('Space');                                           // Space goes on
    await expect(page.locator('.lesson-prompt')).toHaveText('Play any F.');
    await app.click(77);
    await page.getByRole('button', { name: 'Next' }).click();
    await app.click(62, 64);
    await expect(status).toHaveText('2 of 3 notes played.');
    await app.click(67);
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Show me' }).click();                  // lights the answer, named
    await expect(app.key(69)).toHaveText('A');
    await app.click(69);
    await page.getByRole('button', { name: 'Finish the lesson' }).click();

    const done = page.getByRole('region', { name: 'Lesson done' });
    await expect(done).toContainText('It opens Find the notes.');
    await expect(done.getByRole('button', { name: 'Practise: Find the notes of C major, right hand' })).toBeVisible();
    await expect.poll(() => page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('ppt.lessons.v1') ?? '{}')))).toEqual(['lesson.keys']);
    await done.getByRole('button', { name: 'Back' }).click();
    await expect(page.getByRole('region', { name: 'Lessons ready' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Open the skill map' }).click();
    const tree = page.getByRole('region', { name: 'Skill tree' });
    await expect(tree.getByRole('button', { name: 'Notes on the keyboard: lesson, read' })).toHaveAttribute('data-state', 'done');
    await expect(tree.getByRole('button', { name: 'Find the notes: open, not started' })).toBeVisible();
  });

  test('The skill tree opens a lesson, and leaving it goes back to the tree', async ({ app, page }) => {
    await app.screen('Skill map');
    const tree = page.getByRole('region', { name: 'Skill tree' });
    await tree.getByRole('button', { name: 'Notes on the keyboard: lesson, not yet read' }).click();
    const panel = page.getByRole('complementary', { name: 'Selected skill' });
    await expect(panel).toContainText('A short page to read, then 4 questions to answer on the keys.');
    await expect(panel.getByRole('listitem')).toHaveText(['Find the notes']);
    await panel.getByRole('button', { name: 'Read the lesson' }).click();
    await page.getByRole('button', { name: 'Back' }).click();
    await expect(tree).toBeVisible();
    await tree.getByRole('button', { name: 'Inversions: lesson, locked' }).click();
    await expect(panel).toContainText('Opens once you have done Triads: root, third and fifth and stage 3 is open (pass the test before it).');
  });

  test('A chord is answered with its notes held together, and an inversion needs the right note at the bottom', async ({ app, page }) => {
    await page.evaluate(() => { localStorage.setItem('ppt.screen', '"lesson"'); localStorage.setItem('ppt.lesson', '"lesson.inversions"'); });
    await page.reload();
    await page.getByRole('button', { name: 'Now the questions (4)' }).click();
    const status = page.locator('.ear-status');
    await app.chord('dgk');                                                       // E4 G4 C5: first inversion
    await expect(status).toHaveText(/^Right\./);
    await page.getByRole('button', { name: 'Next' }).click();
    await app.chord('adg');                                                       // C E G: root position, not the second inversion
    await expect(status).toHaveText('Not quite. G at the bottom: G, C, E.');
  });
});
