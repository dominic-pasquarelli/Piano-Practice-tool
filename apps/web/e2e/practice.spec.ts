import { expect, test } from './fixtures';

// Default drill on a fresh profile: I – V – vi – IV in C, right hand, Wait mode.
// The computer keyboard's A key is middle C (MIDI 60) for every drill used here.

test.describe('Practice screen', () => {
  test.beforeEach(async ({ app }) => { await app.screen('Practice'); });

  test('opens on the default drill with no MIDI device', async ({ app, page }) => {
    await expect(page.getByRole('button', { name: /using mouse/ })).toBeVisible();
    await expect(app.prompt).toHaveText('C');
    await expect(app.stats).toContainText('Step 1 of 4');
    for (const [midi, finger] of [[60, '1'], [64, '3'], [67, '5']] as const) {
      await expect(app.key(midi)).toHaveClass(/target/);
      await expect(app.key(midi).locator('.fg')).toHaveText(finger);
    }
  });

  test('plays I – V – vi – IV with on-screen keys and records progress', async ({ app, page }) => {
    const steps: [string, number[]][] = [['C', [60, 64, 67]], ['G/B', [59, 62, 67]], ['Am/C', [60, 64, 69]], ['F/C', [60, 65, 69]]];
    for (const [name, chord] of steps) {
      await expect(app.prompt).toHaveText(name);
      await app.click(...chord);
    }
    await expect(app.summary).toContainText('Drill complete');
    await expect(app.summary).toContainText('4 of 4 steps clean');
    await expect(page.locator('.strip .chip.hit')).toHaveCount(4);

    const dot = app.drill('I – V – vi – IV').locator('.mastery');
    await expect(dot).toHaveClass(/learning/);
    await page.reload();
    await expect(dot).toHaveClass(/learning/);
  });

  test('plays a C major scale from the computer keyboard', async ({ app }) => {
    await app.drill('Major scale, up').click();
    await expect(app.prompt).toHaveText('C');
    await app.tap('asdfghjk');
    await expect(app.summary).toContainText('8 of 8 steps clean');
  });

  test('counts a wrong note and holds the step until it is played', async ({ app }) => {
    await app.tap('w');                       // C♯, not in a C chord
    await expect(app.stats).toContainText('1 wrong note');
    await expect(app.prompt).toHaveText('C');
    await app.chord('adg');                   // C E G together
    await expect(app.prompt).toHaveText('G/B');
  });

  test('Loop repeats the drill and reports the last pass', async ({ app, page }) => {
    await app.drill('Major five-finger pattern').click();
    await page.getByRole('button', { name: /Loop/ }).click();
    await app.tap('asdfgfdsa');               // C D E F G F E D C
    await expect(app.stats).toContainText('Pass 2 (last: 9/9 clean)');
    await expect(app.summary).toHaveCount(0);
  });

  test('Both hands shows two staves and two active hands', async ({ app, page }) => {
    await app.drill('Major scale, up').click();
    await page.getByRole('group', { name: 'Hand' }).getByRole('button', { name: 'Both' }).click();
    await expect(page.locator('.staff .clef')).toHaveCount(2);
    await expect(page.locator('.hand.idle')).toHaveCount(0);
    await expect(app.key(48)).toHaveClass(/target/);
    await expect(app.key(60)).toHaveClass(/target/);
  });

  test('Tempo mode waits for Start, then counts in', async ({ app, page }) => {
    await page.getByRole('group', { name: 'Mode' }).getByRole('button', { name: 'Tempo' }).click();
    await expect(app.overlay).toHaveText('Press Start or Space');
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(app.overlay).toHaveText(/^[1-4]$/);
  });
});
