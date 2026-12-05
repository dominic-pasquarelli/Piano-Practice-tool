import { expect, test } from './fixtures';

// Stage 0, 6 and 8 drills: finding notes, left hand alone, four-note chords, harmonic minor. Played in Wait mode.

test.describe('Curriculum drills', () => {
  test.beforeEach(async ({ app }) => { await app.screen('Practice'); });

  test('finding notes hides the keys and the staff, whatever the mode', async ({ app, page }) => {
    await app.drill('Find the notes').click();
    await expect(page.getByRole('group', { name: 'Mode' }).getByRole('button', { name: 'Wait' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.kb .key.target')).toHaveCount(0);
    await expect(page.locator('.staff')).toHaveCount(0);
    await expect(app.prompt).toHaveText('C');
    await app.tap('agdhsfjk');                               // C G E A D F B C
    await expect(app.summary).toContainText('8 of 8 steps clean');
  });

  test('left-hand roots switch to the left hand and play F2 to C3', async ({ app, page }) => {
    await app.drill('Left-hand roots: I – IV – V – I').click();
    await expect(page.locator('.hand.idle')).toHaveCount(1);       // right hand rests
    await expect(app.key(48)).toHaveClass(/target/);
    await expect(app.key(48).locator('.fg')).toHaveText('5');
    await app.click(48, 41, 43, 48);                                // C F G C
    await expect(app.summary).toContainText('4 of 4 steps clean');
  });

  test('ii7 – V7 – Imaj7 asks for four-note chords', async ({ app }) => {
    await app.drill('ii7 – V7 – Imaj7').click();
    const steps: [string, number[]][] = [['Dm7/C', [60, 62, 65, 69]], ['G7/B', [59, 62, 65, 67]], ['Cmaj7/B', [59, 60, 64, 67]]];
    for (const [name, chord] of steps) {
      await expect(app.prompt).toHaveText(name);
      await app.click(...chord);
    }
    await expect(app.summary).toContainText('3 of 3 steps clean');
  });

  test('harmonic minor in D♭ is spelled as C♯ minor with B♯', async ({ app, page }) => {
    await app.drill('Harmonic minor scale, up').click();
    await page.getByRole('group', { name: 'Key' }).getByRole('button', { name: 'D♭' }).click();
    await expect(app.prompt).toHaveText('C♯');
    await expect(page.locator('.strip .chip').nth(6)).toContainText('B♯');
    // Written in E major's four sharps: only the raised seventh (B♯) carries an accidental.
    await expect(page.locator('.staff text.sig')).toHaveCount(4);
    await expect(page.locator('.staff text.acc')).toHaveText(['♯']);
    await app.click(61, 63, 64, 66, 68, 69, 72, 73);
    await expect(app.summary).toContainText('8 of 8 steps clean');
  });

  test('both-hands lines show left-hand fingers under the bass staff', async ({ app, page }) => {
    await app.drill('Major scale, up').click();
    await page.getByRole('group', { name: 'Hand' }).getByRole('button', { name: 'Both' }).click();
    await expect(page.locator('.staff .h-R text.lab')).toHaveCount(8);
    await expect(page.locator('.staff .h-L text.lab').first()).toHaveText('5');
  });
});
