import AxeBuilder from '@axe-core/playwright';
import { pageSteps, playPages } from './marks';
import { expect, test } from './fixtures';
import { fakeMidi, sendMidi } from './midi';

/** Saved stage test results with these stages passed. */
const passed = (stages: number[]) => JSON.stringify({
  gates: Object.fromEntries(stages.map((stage) => [stage, { stage, passes: [], passed: true, passedAt: Date.now(), strikes: [], history: [] }])),
  refresh: [],
});

test.describe('Pieces', () => {
  test('are listed by stage, locked until its test is passed, with their sources and licences', async ({ app, page }) => {
    await app.screen('Pieces');
    await expect(page.getByRole('heading', { name: 'After stage 0: Orientation' })).toBeVisible();
    await expect(page.getByText('Opens when you pass the stage 0 test.')).toBeVisible();
    await expect(page.locator('.piece-hands')).toHaveCount(0);                  // nothing to practise yet
    await expect(page.locator('.piece.locked').first()).toContainText('Hot Cross Buns');
    const credits = page.locator('.credits');
    await expect(credits).toContainText('Joy to the World: The hymn tune "Antioch" (1839), from the Mutopia Project edition');
    const links = credits.getByRole('link', { name: 'source' });
    await expect(links).toHaveCount(19);                                           // Joy to the World, four famous openings and the fourteen real pieces
    for (const href of await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')))) expect(href).toMatch(/^https:\/\/www\.mutopiaproject\.org\//);
    const axe = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(axe.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
  });

  test('open when the test is passed: one hand, then hands together, played from the staff, progress shown', async ({ app, page }) => {
    await page.evaluate((book) => localStorage.setItem('ppt.gates.v1', book), passed([0, 1]));
    await fakeMidi(page);
    await app.screen('Pieces');
    await expect(page.getByText('Opens when you pass the stage 2 test.')).toBeVisible();
    await expect(page.getByText('Opens when you pass the stage 1 test.')).toHaveCount(0);
    const buns = page.getByRole('group', { name: 'Practise Hot Cross Buns' });
    await expect(buns.getByRole('button')).toHaveText(['Right hand', 'Left hand']);
    await expect(buns.getByRole('button', { name: 'Right hand, new' })).toBeVisible();        // a tune for each hand alone
    await buns.getByRole('button', { name: 'Left hand' }).click();

    await expect(page.locator('.staff-wrap, .card').getByText('Hot Cross Buns', { exact: false }).first()).toBeVisible();
    await expect(page.locator('svg.staff')).toHaveAttribute('aria-label', /E 3, D 3, C 3/);
    await playPages(page, false);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();

    await expect(page.locator('.another-day')).toHaveText(/learned after clean runs in Tempo mode at 90 bpm or faster, on two different days/);

    await app.screen('Pieces');
    await expect(buns.getByRole('button', { name: 'Left hand, learning' })).toBeVisible();
    const ode = page.getByRole('group', { name: 'Practise Ode to Joy' });
    await expect(ode.getByRole('button')).toHaveText(['Right hand', 'Left hand', 'Hands together']);
    await ode.getByRole('button', { name: 'Hands together' }).click();
    const staff = page.locator('svg.staff');
    await expect(staff).toHaveAttribute('aria-label', /mezzo forte chord C 3 E 4/);
    await playPages(page, true);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    await expect(page.locator('.touch')).toBeVisible();                        // how it was played, as marked
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(Object.keys(saved).sort()).toEqual(['piece.hot-cross-buns.C.L', 'piece.ode-to-joy.C.B']);
  });

  test('a piece is learned once played cleanly at its marked tempo on two days', async ({ app, page }) => {
    const now = Date.now(), day = 24 * 3600 * 1000;
    const record = (skill: string, from: number | undefined) => ({
      skill, attempts: 2, recent: [1, 1], recentAt: [now - day, now], best: 1, bestBpm: 90, lastPlayed: now, target: 90,
      ...(from ? { targetFrom: from, targetTo: now } : {}),
    });
    await page.evaluate(([book, saved]) => { localStorage.setItem('ppt.gates.v1', book); localStorage.setItem('ppt.progress.v1', saved); }, [
      passed([0]),
      JSON.stringify({ 'piece.hot-cross-buns.C.R': record('piece.hot-cross-buns.C.R', now - day), 'piece.hot-cross-buns.C.L': record('piece.hot-cross-buns.C.L', undefined) }),
    ]);
    await page.reload();
    await app.screen('Pieces');
    const buns = page.getByRole('group', { name: 'Practise Hot Cross Buns' });
    await expect(buns.getByRole('button', { name: 'Right hand, learned' })).toBeVisible();
    await expect(buns.getByRole('button', { name: 'Left hand, learning' })).toBeVisible();     // good runs, but never at 90 bpm
  });

  test("a chord's fingers stack, the top note's on top, as printed music writes them", async ({ app, page }) => {
    await page.evaluate((book) => localStorage.setItem('ppt.gates.v1', book), passed([3]));
    await page.reload();
    await app.screen('Pieces');
    await page.getByRole('group', { name: 'Practise Au clair de la lune' }).getByRole('button', { name: 'Hands together' }).click();
    await expect(page.locator('.staff .h-L text.lab').first().locator('tspan')).toHaveText(['1', '3', '5']);   // G, E, C
    await expect(page.locator('.staff .h-R text.lab').first()).toHaveText('1');
  });

  test('a real piece says how it is played differently from its edition, and plays in its own time', async ({ app, page }) => {
    await page.evaluate((book) => localStorage.setItem('ppt.gates.v1', book), passed([8]));
    await page.reload();
    await app.screen('Pieces');
    const row = page.locator('.piece').filter({ hasText: 'Sonatina in C major, first movement' });
    await expect(row.locator('.piece-facts')).toContainText('C major · 2/2 · 120 bpm');
    const changes = row.locator('details.piece-changes');
    await expect(changes.locator('li').first()).toBeHidden();                       // folded away until asked for
    await changes.locator('summary').click();
    await expect(changes.locator('li')).toContainText(['Each half is played once, not repeated.', 'On a keyboard of fewer than 61 keys, the right hand plays bar 12 an octave lower, and the left hand plays bars 28 and 38 an octave higher.']);
    await expect(page.locator('.credits')).toContainText('Sonatina in C major, first movement: Sonatinas op. 36 (1797), no. 1');
    const axe = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(axe.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
    await row.getByRole('button', { name: 'Hands together' }).click();
    await expect(page.locator('svg.staff')).toHaveAttribute('aria-label', /no key signature, 2\/2 time\. Steps 1 to 16 of \d+: chord C 3 C 5, E 5 \(left hand rests\)/);
    // Cut time beams by the half note, or by the quarter when the eighths fill only that: bars 1 and 2 have a pair
    // each, bar 3 four and then two more before the page ends.
    await expect(page.locator('svg.staff line.beam')).toHaveCount(4);
  });

  test('a hand playing two voices: stems up and down, each voice its own rests, read out voice by voice', async ({ app, page }) => {
    await fakeMidi(page);
    await page.evaluate((book) => localStorage.setItem('ppt.gates.v1', book), passed([4]));
    await page.reload();
    await app.screen('Pieces');
    await page.getByRole('group', { name: 'Practise Minuet in G major' }).getByRole('button', { name: 'Left hand' }).click();
    const staff = page.locator('svg.staff');
    // Play a page at a time until bar 25, where the left hand has two voices.
    for (let turns = 0; !/upper voice/.test((await staff.getAttribute('aria-label')) ?? ''); turns++) {
      expect(turns).toBeLessThan(8);
      const [, to] = ((await staff.getAttribute('aria-label')) ?? '').match(/Steps \d+ to (\d+) of/)!;
      for (const notes of await pageSteps(page)) {
        for (const n of notes) await sendMidi(page, [0x90, n, 80]);
        for (const n of notes) await sendMidi(page, [0x80, n, 0]);
      }
      await expect(staff).toHaveAttribute('aria-label', new RegExp(`Steps ${Number(to) + 1} to`));
    }
    await expect(staff).toHaveAttribute('aria-label',
      /B 3 \(lower voice\) \(upper voice rests\), D 4 \(upper voice\), B 3 \(lower voice\), C 4 \(lower voice\) \(upper voice rests\), E 4 \(upper voice\), C 4 \(lower voice\)/);
    // The upper voice's stems go up, the lower voice's down.
    const stems = async (voice: 1 | 2) => staff.locator(`g.v${voice} line.stem`).evaluateAll((ls) => ls.map((l) => Number(l.getAttribute('y2')) - Number(l.getAttribute('y1'))));
    expect((await stems(1)).length).toBeGreaterThan(0);
    expect((await stems(1)).every((d) => d < 0)).toBe(true);
    expect((await stems(2)).every((d) => d > 0)).toBe(true);
    await expect(staff.locator('g.v1 .restp')).not.toHaveCount(0);                  // the upper voice's rests, raised
  });

  test('triplets: a 3 over each group, said in words; a group the page break cuts is bracketed open at the break', async ({ app, page }) => {
    await fakeMidi(page);
    await page.evaluate((book) => localStorage.setItem('ppt.gates.v1', book), passed([4]));
    await page.reload();
    await app.screen('Pieces');
    await page.getByRole('group', { name: 'Practise Minuet in F major' }).getByRole('button', { name: 'Right hand' }).click();
    const staff = page.locator('svg.staff');
    await expect(staff).toHaveAttribute('aria-label', /F 5 \(triplet begins\) \(slur begins\), E 5, D 5 \(triplet ends\) \(slur ends\), C 5, /);
    // Bar 2's triplet and bar 3's three: the page ends inside the last, which goes on over the page.
    await expect(staff).toHaveAttribute('aria-label', /B flat 4 \(triplet begins\)\. /);
    await expect(staff.locator('text.tuplet')).toHaveCount(4);
    for (const notes of await pageSteps(page)) {
      for (const n of notes) await sendMidi(page, [0x90, n, 80]);
      for (const n of notes) await sendMidi(page, [0x80, n, 0]);
    }
    await expect(staff).toHaveAttribute('aria-label', /Steps 17 to \d+ of \d+: C 5, B flat 4 \(triplet ends\), grace note B flat 4 before A 4/);
    await expect(staff.locator('text.tuplet')).toHaveCount(1);
    await expect(staff.locator('.head.grace')).toHaveCount(1);                    // bar 4's grace note, small, before its A
  });

  test('ornaments: shown over their notes and said in words, with the piece; playing them, or grace notes, is never wrong', async ({ app, page }) => {
    await fakeMidi(page);
    await page.evaluate((book) => localStorage.setItem('ppt.gates.v1', book), passed([4]));
    await page.reload();
    await app.screen('Pieces');
    const row = page.locator('.piece').filter({ has: page.locator('.piece-title b', { hasText: /^Minuet in G major$/ }) });
    await row.locator('summary').click();
    await expect(row.locator('.piece-changes')).toContainText('Its ornaments (a short trill, 4 mordents and a grace note) are shown on the staff but not checked');
    await page.getByRole('group', { name: 'Practise Minuet in G major', exact: true }).getByRole('button', { name: 'Right hand' }).click();
    const staff = page.locator('svg.staff');
    await expect(staff).toHaveAttribute('aria-label', /, C 5 \(mordent\), /);
    await expect(staff.locator('path.orn')).toHaveCount(1);
    await playPages(page, false);                                                // each grace note and ornament played as well
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    await expect(page.getByText(/126 of 126 steps clean · 0 wrong notes/)).toBeVisible();
  });

  test('a piece wider than 49 keys is played as written on a 61-key keyboard', async ({ app, page }) => {
    await fakeMidi(page);
    await page.evaluate((book) => { localStorage.setItem('ppt.gates.v1', book); localStorage.setItem('ppt.keyRange', JSON.stringify({ lo: 36, hi: 96 })); }, passed([8]));
    await page.reload();
    await app.screen('Pieces');
    await page.getByRole('group', { name: 'Practise Sonatina in C major, first movement' }).getByRole('button', { name: 'Left hand' }).click();
    const staff = page.locator('svg.staff');
    // Bar 28's low C, two octaves below middle C, as the edition has it.
    for (let turns = 0; !/C 2\b/.test((await staff.getAttribute('aria-label')) ?? ''); turns++) {
      const label = (await staff.getAttribute('aria-label')) ?? '';
      const [, to, of] = label.match(/Steps \d+ to (\d+) of (\d+)/)!;
      expect(to).not.toBe(of);
      for (const notes of await pageSteps(page)) {
        for (const n of notes) await sendMidi(page, [0x90, n, 80]);
        for (const n of notes) await sendMidi(page, [0x80, n, 0]);
      }
      await expect(staff).toHaveAttribute('aria-label', new RegExp(`Steps ${Number(to) + 1} to`));
    }
  });
});
