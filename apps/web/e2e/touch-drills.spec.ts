import { markedSteps, playMarked, playPages } from './marks';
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

  test('a five-finger pattern, both hands, forte up and piano down: each half under its own slur', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('Five-finger pattern: forte up, piano down').click();
    await page.getByRole('group', { name: 'Hand' }).getByRole('button', { name: 'Both' }).click();
    const staff = page.locator('svg.staff');
    await expect(staff).toHaveAttribute('aria-label', /: forte chord C 3 C 4 \(slur begins\), .*chord G 3 G 4 \(slur ends\), piano chord F 3 F 4 \(slur begins\), .*chord C 3 C 4 \(slur ends\)\./);
    await expect(staff.locator('path.slur')).toHaveCount(4);
    await expect((await staff.locator('text.dyn').allTextContents())).toEqual(['f', 'p']);
    const steps = await markedSteps(page);

    await playMarked(page, steps, true);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    const touch = page.locator('.touch');
    await expect(touch).toContainText('Forte to piano: softer, as marked');
    await expect(touch).toContainText('Legato: 14 of 14 joined.');

    await page.getByRole('button', { name: 'Restart' }).click();
    await playMarked(page, steps, false);
    await expect(touch).toContainText('Forte to piano at step 6: play it clearly softer (key speed 80 to 80 of 127).');
  });

  test('broken chords in the left hand: each chord under its own slur, its root accented', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('Broken chords, roots accented: I – IV – V – I').click();
    const staff = page.locator('svg.staff');
    await expect(staff).toHaveAttribute('aria-label', /: C 3 accented \(slur begins\), G 3, C 4, G 3 \(slur ends\), F 2 accented \(slur begins\), /);
    await expect(staff.locator('path.slur')).toHaveCount(4);
    await expect(staff.locator('path.accent')).toHaveCount(4);

    await playMarked(page, await markedSteps(page), true);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    const touch = page.locator('.touch');
    await expect(touch).toContainText('Accents: 4 of 4 stood out.');
    await expect(touch).toContainText('Legato: 12 of 12 joined.');
    await expect(touch.locator('li.todo')).toHaveCount(0);
  });

  test('legato pedal on I – IV – V – I: the line under the staff, and the pedal judged from the keyboard\'s CC 64', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('I – IV – V – I with legato pedal').click();
    const staff = page.locator('svg.staff');
    await expect(staff).toHaveAttribute('aria-label', /: chord [^,]+ \(pedal down\), chord [^,]+ \(pedal changed\), chord [^,]+ \(pedal changed\), chord [^,]+ \(pedal changed\)\./);
    await expect(staff.locator('text.ped')).toHaveText(['Ped.']);
    // One stretch from Ped. to each notch, and on to the end.
    await expect(staff.locator('path.pedal')).toHaveCount(4);
    await expect(page.locator('.marks-key')).toContainText('a notch in the line: let the pedal up as the note sounds and press it straight down again');
    const steps = await markedSteps(page);
    const touch = page.locator('.touch');

    // No pedal plugged in: said so.
    await playMarked(page, steps, false);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    await expect(touch).toContainText('No sustain pedal was heard');

    await page.getByRole('button', { name: 'Restart' }).click();
    await playMarked(page, steps, true);
    await expect(touch).toContainText('Pedal: 4 of 4 in time.');

    // Held down all through, from the last pass: the changes are missed.
    await page.getByRole('button', { name: 'Restart' }).click();
    await playMarked(page, steps, false);
    await expect(touch).toContainText('Pedal: 1 of 4 in time. Follow the line under the staff: down at Ped., up and straight down again at each notch, as its note sounds. Not in time at: steps 2, 3 and 4.');
  });

  test('a two-octave swell over two pages: the diminuendo drawn open where the page turns, and played as one', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('Two-octave scale: crescendo up, diminuendo down').click();
    const staff = page.locator('svg.staff');
    await expect(staff).toHaveAttribute('aria-label', /Steps 1 to 16 of 29: piano C 4, D 4 \(crescendo begins\), .*B 5 \(crescendo ends\), forte C 6, B 5 \(diminuendo begins\)\./);
    // The crescendo is whole on this page, closed at its start; the diminuendo runs on, so it is two open lines.
    const wedges = staff.locator('path.hairpin');
    await expect(wedges).toHaveCount(2);
    expect((await wedges.nth(0).getAttribute('d'))!.match(/M/g)).toHaveLength(1);
    expect((await wedges.nth(1).getAttribute('d'))!.match(/M/g)).toHaveLength(2);

    await playPages(page, true);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    const touch = page.locator('.touch');
    await expect(touch).toContainText('Piano to forte: louder, as marked');
    await expect(touch).toContainText('Forte to piano: softer, as marked');
    await expect(touch).toContainText('Crescendo and diminuendo: 2 of 2 heard.');

    await page.getByRole('button', { name: 'Restart' }).click();
    await playPages(page, false);
    await expect(touch).toContainText('Crescendo and diminuendo: 0 of 2 heard.');
  });
});
