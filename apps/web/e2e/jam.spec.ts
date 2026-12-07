import { expect, test } from './fixtures';

test.describe('Jam', () => {
  test.beforeEach(async ({ app, page }) => {
    await app.screen('Jam');
    for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Faster', exact: true }).click();   // 160 bpm: a chord every 1.5 s
    await expect(page.locator('.tempo output')).toHaveText('160 bpm');
  });

  test('lights the scale and the first chord before starting', async ({ app, page }) => {
    await expect(page.locator('.jam-now .name')).toHaveText('—');
    for (const m of [60, 64, 67]) await expect(app.key(m)).toHaveClass(/tone.*strong|strong.*tone/);
    await expect(app.key(62)).toHaveClass(/tone/);               // D: in C major pentatonic
    await expect(app.key(62)).not.toHaveClass(/strong/);
    await expect(app.key(65)).not.toHaveClass(/tone/);           // F: not in the pentatonic scale
    await app.tap('d');
    await expect(page.locator('.jam-now')).toContainText('Last note E: chord tone');
  });

  test('counts in, then loops the progression', async ({ page }) => {
    const name = page.locator('.jam-now .name');
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('.jam-now .fn')).toHaveText('Count-in');
    await expect(name).toHaveText('C', { timeout: 5000 });
    await expect(page.locator('.jam-now .chip.now')).toContainText('C');
    await expect(name).toHaveText('G', { timeout: 5000 });
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByRole('button', { name: 'Start' })).toBeVisible();
  });

  test('lights can be turned off', async ({ page }) => {
    await page.getByRole('button', { name: 'Scale tones' }).click();
    await expect(page.locator('.kb .key.tone')).toHaveCount(13);   // C ×5, E ×4, G ×4 on keys C2 to C6
    await page.getByRole('button', { name: 'Chord tones' }).click();
    await expect(page.locator('.kb .key.tone')).toHaveCount(0);
  });
});

test.describe('Jam in minor and call and response', () => {
  test.beforeEach(async ({ app, page }) => {
    await app.screen('Jam');
    for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Faster', exact: true }).click();
  });

  test('a minor progression plays in the parallel minor with minor scales', async ({ page }) => {
    await page.getByRole('group', { name: 'Minor progressions' }).getByRole('button', { name: 'i – iv – V – i' }).click();
    await expect(page.locator('.jam-now .eyebrow')).toHaveText('Jam · i – iv – V – i in C minor');
    await expect(page.locator('.jam-now .chip b')).toHaveText(['Cm', 'Fm', 'G', 'Cm']);
    const scales = page.getByRole('group', { name: 'Scale' }).getByRole('button');
    await expect(scales).toHaveText(['harmonic minor', 'minor pentatonic', 'blues']);
    await expect(scales.first()).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('group', { name: 'Key' }).getByRole('button', { name: 'D♭' }).click();
    await expect(page.locator('.jam-now .eyebrow')).toHaveText('Jam · i – iv – V – i in C♯ minor');
  });

  test('over the major V, the scale dots swap the minor seventh for the leading note', async ({ page }) => {
    await page.getByRole('group', { name: 'Minor progressions' }).getByRole('button', { name: 'i – iv – V – i' }).click();
    await page.getByRole('group', { name: 'Scale' }).getByRole('button', { name: 'minor pentatonic' }).click();
    const bFlat = page.locator('.kb .key[data-midi="70"]'), b = page.locator('.kb .key[data-midi="71"]');
    await expect(bFlat).toHaveClass(/\btone\b/);
    await expect(b).not.toHaveClass(/\btone\b/);
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('.jam-now .name')).toHaveText('G', { timeout: 10000 });
    await expect(b).toHaveClass(/\btone\b/);
    await expect(bFlat).not.toHaveClass(/\btone\b/);
    await page.getByRole('button', { name: 'Stop' }).click();
  });

  test('echo: the app plays a call, then judges the answer', async ({ app, page }) => {
    await page.getByRole('group', { name: 'Call and response' }).getByRole('button', { name: 'Echo' }).click();
    const phase = page.locator('.call-phase');
    await expect(phase).toHaveText('Calls start with the first chord');
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(phase).toHaveText('Listen', { timeout: 5000 });
    await expect(page.locator('.kb .key.held').first()).toBeAttached();   // the call lights its keys
    await expect(phase).toHaveText('Your turn: play it back', { timeout: 5000 });
    await app.tap('adg');
    await expect(page.locator('.call-feedback')).toHaveText(/^Echo: (all \d notes, in order|\d of \d notes\. The call was .+)\.$/, { timeout: 5000 });
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(phase).toHaveText('Calls start with the first chord');
  });

  test('answer: says whether the answer landed on a chord tone', async ({ page }) => {
    await page.getByRole('group', { name: 'Call and response' }).getByRole('button', { name: 'Answer' }).click();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('.call-phase')).toHaveText('Your turn: answer', { timeout: 8000 });
    await expect(page.locator('.call-feedback')).toHaveText('No answer heard. Play anything while it says "Your turn".', { timeout: 5000 });
  });

  test("answer: also says how the answer's rhythm compares with the call's", async ({ page }) => {
    await page.getByRole('group', { name: 'Call and response' }).getByRole('button', { name: 'Answer' }).click();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('.call-phase')).toHaveText('Your turn: answer', { timeout: 8000 });
    for (const key of ['a', 'd', 'g']) {                                   // a beat apart at 160 bpm
      await page.keyboard.down(key);
      await page.waitForTimeout(300);
      await page.keyboard.up(key);
      await page.waitForTimeout(75);
    }
    await expect(page.locator('.call-feedback'))
      .toHaveText(/ (Same rhythm as the call\.|The call went [1-4& ]+; you played [1-4& ]+\. Answering in the call's rhythm is a good start\.)$/, { timeout: 5000 });
    await page.getByRole('button', { name: 'Stop' }).click();
  });
});

test.describe('Jam stats', () => {
  test.beforeEach(async ({ app, page }) => {
    await app.screen('Jam');
    for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Faster', exact: true }).click();
  });

  test('saves time played, dots-off time and calls, per progression and key', async ({ app, page }) => {
    const stats = page.locator('.jam-stats .v');
    const name = page.locator('.jam-now .name');
    await expect(stats).toHaveText('Not played in this key yet.');

    // Stopping during the count-in does not count as a run.
    await page.getByRole('button', { name: 'Start' }).click();
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(stats).toHaveText('Not played in this key yet.');

    // With both kinds of dots off, the time counts as dots-off time.
    await page.getByRole('button', { name: 'Scale tones' }).click();
    await page.getByRole('button', { name: 'Chord tones' }).click();
    await page.getByRole('group', { name: 'Call and response' }).getByRole('button', { name: 'Echo' }).click();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('.call-phase')).toHaveText('Your turn: play it back', { timeout: 8000 });
    await app.tap('d');
    await expect(page.locator('.call-feedback')).toHaveText(/^Echo:/, { timeout: 5000 });
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(stats).toHaveText('Played under a minute, under a minute of it with the dots off · 1 of 1 calls answered');

    // Kept after a reload, and separate for another key.
    await page.reload();
    await expect(stats).toContainText('1 of 1 calls answered');
    await page.getByRole('group', { name: 'Key' }).getByRole('button', { name: 'G', exact: true }).click();
    await expect(stats).toHaveText('Not played in this key yet.');
    await expect(name).toHaveText('—');
  });
});
