import { expect, test } from './fixtures';

// The drill these tests start on: I – V – vi – IV in C, right hand, Wait mode (see fixtures.ts; a new player's own
// default is tested under "Practice for a new player"). The computer keyboard's A key is middle C (MIDI 60) for every
// drill used here.

test.describe('Practice for a new player', () => {
  test.use({ firstRun: true });

  test('opens on stage 0\'s first drill; stages not open yet are marked, and still playable', async ({ app, page }) => {
    await app.screen('Practice');
    const stage = (n: RegExp) => page.locator('.library .disclosure-head button').filter({ hasText: n });
    await expect(app.drill('Finger numbers')).toHaveAttribute('aria-pressed', 'true');
    await expect(stage(/^0 · Orientation/)).toHaveAttribute('aria-expanded', 'true');
    await expect(stage(/^0 · Orientation/)).not.toContainText('not open yet');
    await expect(stage(/^0 · Orientation/).locator('.lock-mark')).toHaveCount(0);
    for (const n of [/^1 · /, /^5 · /, /^8 · /]) {
      await expect(stage(n)).toContainText('not open yet');
      await expect(stage(n).locator('.lock-mark')).toHaveCount(1);
    }
    await expect(stage(/^1 · /)).toHaveAttribute('title', /^Opens once the stage 0 test is passed\./);

    await app.openDrill('Major scale, up');
    await expect(page.locator('.library .stage').filter({ has: app.drill('Major scale, up') }).locator('.stage-note')).toHaveText(/^Opens once the stage 1 test is passed\. You can try these now/);
    await expect(app.prompt).toHaveText('C');
    await app.tap('asdfghjk');
    await expect(app.summary).toContainText('8 of 8 steps clean');
  });
});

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
    // The summary takes the waterfall's place, in view without scrolling.
    await expect(page.locator('.lane')).toHaveCount(0);
    await expect(app.summary.getByRole('button', { name: /^Next:/ })).toBeInViewport();

    const dot = app.drill('I – V – vi – IV').locator('.mastery');
    await expect(dot).toHaveClass(/learning/);
    await page.reload();
    await expect(dot).toHaveClass(/learning/);
  });

  test('the drill library folds by stage, with the open drill\'s stage unfolded', async ({ app, page }) => {
    const stage = (n: RegExp) => page.locator('.library .disclosure-head button').filter({ hasText: n });
    await expect(stage(/^5 · Progressions/)).toHaveAttribute('aria-expanded', 'true');
    await expect(stage(/^2 · Scales/)).toHaveAttribute('aria-expanded', 'false');
    await expect(app.drill('Major scale, up')).toBeHidden();
    // Each heading counts the stage's solid drills in this key.
    await expect(stage(/^2 · Scales/)).toContainText(/0\/\d+/);

    await stage(/^2 · Scales/).click();
    await expect(stage(/^2 · Scales/)).toHaveAttribute('aria-expanded', 'true');
    await app.drill('Major scale, up').click();
    await expect(app.prompt).toHaveText('C');
    // Space on a focused heading folds it rather than restarting the drill.
    await stage(/^5 · Progressions/).focus();
    await page.keyboard.press('Space');
    await expect(stage(/^5 · Progressions/)).toHaveAttribute('aria-expanded', 'false');
    await expect(app.drill('I – V – vi – IV')).toBeHidden();
  });

  test('plays a C major scale from the computer keyboard', async ({ app }) => {
    await app.openDrill('Major scale, up');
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
    await app.openDrill('Major five-finger pattern');
    await page.getByRole('button', { name: /Loop/ }).click();
    await app.tap('asdfgfdsa');               // C D E F G F E D C
    await expect(app.stats).toContainText('Pass 2 (last: 9/9 clean)');
    await expect(app.summary).toHaveCount(0);
  });

  test('Both hands shows two staves and two active hands', async ({ app, page }) => {
    await app.openDrill('Major scale, up');
    await page.getByRole('group', { name: 'Hand' }).getByRole('button', { name: 'Both' }).click();
    await expect(page.locator('.staff .clef')).toHaveCount(2);
    await expect(page.locator('.hand.idle')).toHaveCount(0);
    await expect(app.key(48)).toHaveClass(/target/);
    await expect(app.key(60)).toHaveClass(/target/);
  });

  test('Tempo mode waits for Start, then counts in', async ({ app, page }) => {
    await page.getByRole('group', { name: 'Timing' }).getByRole('button', { name: 'Tempo' }).click();
    await expect(app.overlay).toHaveText('Press Start or Space');
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(app.overlay).toHaveText(/^[1-4]$/);
  });

  test('Memory hides the lit keys, staff and waterfall until the drill is done', async ({ app, page }) => {
    await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Memory' }).click();
    await expect(page.locator('.kb .key.target')).toHaveCount(0);
    await expect(page.locator('.staff')).toHaveCount(0);
    await expect(page.locator('.lane')).toHaveCount(0);
    await expect(app.key(60).locator('.nm')).toHaveCount(0);
    await app.chord('adg');                   // C
    await expect(app.prompt).toHaveText('G/B');
    await app.click(59, 62, 67);
    await app.click(60, 64, 69);
    await app.click(60, 65, 69);
    await expect(app.summary).toContainText('4 of 4 steps clean');
    await expect(page.locator('.staff')).toBeVisible();
  });

  test('Staff only shows the notes on the staff and nothing else', async ({ app, page }) => {
    await page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Staff only' }).click();
    await expect(page.locator('.kb .key.target')).toHaveCount(0);
    await expect(page.locator('.lane')).toHaveCount(0);
    await expect(app.key(60).locator('.nm')).toHaveCount(0);
    await expect(page.locator('.staff')).toBeVisible();
    await expect(page.locator('.staff .lab')).toHaveCount(0);                 // no chord names over the notes
    await expect(app.prompt).toHaveText('Step 1');
    await app.chord('adg');                                                   // C, read from the staff
    await expect(app.prompt).toHaveText('Step 2');
    await page.reload();
    await expect(page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Staff only' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('a practice mode saved as Recall opens as Memory with Wait timing', async ({ app, page }) => {
    await page.evaluate(() => { localStorage.setItem('ppt.mode', JSON.stringify('recall')); localStorage.removeItem('ppt.see'); });
    await page.reload();
    await app.screen('Practice');
    await expect(page.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Memory' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('group', { name: 'Timing' }).getByRole('button', { name: 'Wait' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('three good runs in one sitting ask for another day before the drill is solid', async ({ app, page }) => {
    const chords = [[60, 64, 67], [59, 62, 67], [60, 64, 69], [60, 65, 69]];
    for (let run = 0; run < 3; run++) {
      for (const chord of chords) await app.click(...chord);
      await expect(app.summary).toContainText('4 of 4 steps clean');
      if (run < 2) await page.getByRole('button', { name: 'Again' }).click();
    }
    await expect(page.locator('.another-day')).toContainText('on another day');
    await expect(app.drill('I – V – vi – IV').locator('.mastery')).toHaveClass(/learning/);
  });

  test('loops just a part of the drill and saves it as practice, not as a solid run', async ({ app, page }) => {
    const chips = page.locator('.strip .chip');
    await chips.nth(1).click();               // G/B
    await chips.nth(2).click();               // Am/C
    await expect(app.stats).toContainText('Steps 2–3 only');
    await expect(page.getByRole('button', { name: /Loop/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(app.prompt).toHaveText('G/B');
    await app.click(59, 62, 67);
    await app.click(60, 64, 69);
    await expect(app.stats).toContainText('Pass 2 (last: 2/2 clean)');
    await expect(app.prompt).toHaveText('G/B');
    await expect(app.drill('I – V – vi – IV').locator('.mastery')).toHaveClass(/learning/);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}')['prog.1564.C.R']);
    expect(saved).toMatchObject({ attempts: 0, recent: [], partPractice: 0.5 });   // 2 of 4 steps
    await page.getByRole('button', { name: 'Whole drill' }).click();
    await expect(app.prompt).toHaveText('C');
  });

  test('changing the tempo does not restart a running drill', async ({ app, page }) => {
    await page.getByRole('group', { name: 'Timing' }).getByRole('button', { name: 'Tempo' }).click();
    await expect(page.getByRole('button', { name: 'Speed up' })).toBeVisible();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(app.overlay).toHaveText(/^[1-4]$/);
    await page.getByRole('button', { name: 'Faster', exact: true }).click();
    await expect(page.locator('.tempo output')).toHaveText('70 bpm');
    await expect(app.overlay).not.toHaveText('Press Start or Space');
    await expect(page.getByRole('button', { name: 'Restart' })).toBeVisible();
  });
});
