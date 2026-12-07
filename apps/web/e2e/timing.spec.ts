import { expect, test } from './fixtures';
import { recordSound, started } from './sound';

test.describe('Sound is scheduled ahead on the audio clock', () => {
  test('tempo mode clicks are exactly a beat apart, and none starts late', async ({ app, page }) => {
    await recordSound(page);
    await app.screen('Practice');
    await page.getByRole('group', { name: 'Timing' }).getByRole('button', { name: 'Tempo' }).click();
    const bpm = Number((await page.locator('.tempo output').textContent())!.replace(' bpm', ''));
    await page.getByRole('button', { name: 'Start' }).click();
    await expect.poll(async () => (await started(page)).filter((s) => s.kind === 'click').length, { timeout: 8000 }).toBeGreaterThanOrEqual(5);
    const clicks = (await started(page)).filter((s) => s.kind === 'click');
    for (let i = 1; i < clicks.length; i++) expect(clicks[i].when - clicks[i - 1].when).toBeCloseTo(60 / bpm, 3);
    for (const c of clicks) expect(c.when).toBeGreaterThan(c.now);
  });

  test('Jam chords and call notes fall exactly on beats of the click', async ({ app, page }) => {
    await recordSound(page);
    await app.screen('Jam');
    for (let i = 0; i < 8; i++) await page.getByRole('button', { name: 'Faster', exact: true }).click();   // 160 bpm
    await page.getByRole('group', { name: 'Call and response' }).getByRole('button', { name: 'Echo' }).click();
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('.call-phase')).toHaveText('Your turn: play it back', { timeout: 8000 });
    await page.getByRole('button', { name: 'Stop' }).click();
    const all = await started(page);
    const clicks = all.filter((s) => s.kind === 'click'), notes = all.filter((s) => s.kind === 'note');
    const beat = 60 / 160, first = clicks[0].when;
    expect(notes.length).toBeGreaterThan(4);                            // the first chord and the call
    for (const n of notes) {
      const at = (n.when - first) / beat - 4;                          // beats after the count-in
      // Within 0.005 of a beat (2 ms here), as each time is turned into the audio clock's on its own.
      expect(at).toBeGreaterThanOrEqual(-0.005);
      expect(Math.abs(at * 2 - Math.round(at * 2))).toBeLessThan(0.01);   // on a beat or half beat
      expect(n.when).toBeGreaterThan(n.now);
    }
  });
});
