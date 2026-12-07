import { markedSteps, playMarked } from './marks';
import { expect, test } from './fixtures';
import { fakeMidi } from './midi';

test.describe('Touch drills', () => {
  test('a scale legato up and staccato down: the marks on the staff, then judged from the keys', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('Scale: legato up, staccato down').click();
    const staff = page.locator('svg.staff');
    await expect(staff).toHaveAttribute('aria-label', /: C 4 \(slur begins\), D 4, .*C 5 \(slur ends\), B 4 staccato, .*D 4 staccato, C 4\./);
    await expect(staff.locator('path.slur')).toHaveCount(1);
    await expect(staff.locator('circle.stacc')).toHaveCount(6);
    await expect(page.locator('.marks-key')).toContainText('a dot over or under a note: short (staccato)');
    await expect(page.locator('.prompt, .card').getByText(/legato up, staccato down/).first()).toBeVisible();

    await playMarked(page, await markedSteps(page), true);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    const touch = page.locator('.touch');
    await expect(touch).toContainText('Staccato: 6 of 6 short.');
    await expect(touch).toContainText('Legato: 7 of 7 joined.');
    await expect(touch.locator('li.todo')).toHaveCount(0);
  });

  test('a scale in threes, both hands: an accent on the first of each three, heard in each hand', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('Scale in threes, accented').click();
    await page.getByRole('group', { name: 'Hand' }).getByRole('button', { name: 'Both' }).click();
    const staff = page.locator('svg.staff');
    await expect(staff).toHaveAttribute('aria-label', /: chord C 3 C 4 \(both hands accented\) \(slur begins\), chord D 3 D 4, /);
    await expect(staff.locator('path.accent')).toHaveCount(10);
    const steps = await markedSteps(page);

    await playMarked(page, steps, true);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    const touch = page.locator('.touch');
    await expect(touch).toContainText('Accents: 10 of 10 stood out.');
    await expect(touch).toContainText('Legato: 28 of 28 joined.');

    // Every note alike: no accent stands out.
    await page.getByRole('button', { name: 'Restart' }).click();
    await playMarked(page, steps.map((s) => ({ ...s, accent: false })), true);
    await expect(touch).toContainText(/Accents: 0 of 10 stood out\. Play a note marked > harder than the notes either side of it\. Not heard: steps 1, 4, 7, 10 and 13\./);
  });

  test('a scale with a crescendo up and a diminuendo down: louder to the top and softer back, or told to', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('Scale: crescendo up, diminuendo down').click();
    const staff = page.locator('svg.staff');
    await expect(staff).toHaveAttribute('aria-label', /: piano C 4, D 4 \(crescendo begins\), .*B 4 \(crescendo ends\), forte C 5, B 4 \(diminuendo begins\), .*D 4 \(diminuendo ends\), piano C 4\./);
    await expect(staff.locator('path.hairpin')).toHaveCount(2);
    await expect((await staff.locator('text.dyn').allTextContents())).toEqual(['p', 'f', 'p']);
    const steps = await markedSteps(page);

    await playMarked(page, steps, true);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    const touch = page.locator('.touch');
    await expect(touch).toContainText('Piano to forte: louder, as marked');
    await expect(touch).toContainText('Forte to piano: softer, as marked');
    await expect(touch).toContainText('Crescendo and diminuendo: 2 of 2 heard.');

    await page.getByRole('button', { name: 'Restart' }).click();
    await playMarked(page, steps, false);
    await expect(touch).toContainText('Piano to forte at step 8: play it clearly louder (key speed 80 to 80 of 127).');
    await expect(touch).toContainText('Crescendo and diminuendo: 0 of 2 heard.');
  });
});
