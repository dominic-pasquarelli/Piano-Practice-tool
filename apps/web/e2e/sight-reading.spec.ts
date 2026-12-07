import AxeBuilder from '@axe-core/playwright';
import { drillById, expand } from '@ppt/curriculum';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { fakeMidi, sendMidi } from './midi';
import { recordSound, started } from './sound';

/** Computer keys for the C position from middle C, by the names the staff gives screen readers. */
const KEY_FOR: Record<string, string> = { 'C 4': 'a', 'D 4': 's', 'E 4': 'd', 'F 4': 'f', 'G 4': 'g' };

/** The notes on the staff, read from its description for screen readers ("…: forte C 4 staccato, E 4, D 4."), without marks or rests. */
async function staffNotes(page: Page): Promise<string[]> {
  const label = (await page.locator('svg.staff').getAttribute('aria-label')) ?? '';
  return label.match(/ steps?: ([^.]+)\./)![1].split(', ').filter((s) => s !== 'rest').map((s) => s.match(/[A-G](?: (?:sharp|flat))? \d/)![0]);
}

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** The steps on the staff's page, each as its MIDI notes, read from its description ("…: chord C 3 G 4, F 4, rest, …"). */
async function pageSteps(page: Page): Promise<number[][]> {
  const label = (await page.locator('svg.staff').getAttribute('aria-label')) ?? '';
  return label.match(/(?:steps?|of \d+): ([^.]+)\./)![1].split(', ').filter((s) => s !== 'rest').map((s) =>
    [...s.matchAll(/([A-G])(?: (sharp|flat))? (\d)/g)].map(([, l, acc, oct]) => 12 * (Number(oct) + 1) + LETTER_PC[l] + (acc === 'sharp' ? 1 : acc === 'flat' ? -1 : 0)));
}

/** A step on the staff's page with its marks: its notes, the dynamic starting there if any, and whether it is staccato. */
interface MarkedStep { notes: number[]; dynamic?: 'forte' | 'piano'; staccato: boolean }
async function markedSteps(page: Page): Promise<MarkedStep[]> {
  const label = (await page.locator('svg.staff').getAttribute('aria-label')) ?? '';
  const items = label.match(/(?:steps?|of \d+): ([^.]+)\./)![1].split(', ').filter((s) => s !== 'rest');
  const notes = await pageSteps(page);
  return items.map((s, i) => ({ notes: notes[i], dynamic: s.match(/^(forte|piano) /)?.[1] as MarkedStep['dynamic'], staccato: s.includes('staccato') }));
}

/**
 * Play steps from the stand-in MIDI keyboard as a pianist would, half a second apart on the page's clock: each
 * dynamic at its key speed (or one speed for all, without `speed`), staccato notes let go at once, every other note
 * held until the next is down.
 */
async function playMarked(page: Page, steps: MarkedStep[], speed: Record<'forte' | 'piano', number> | null): Promise<void> {
  let t = (await page.evaluate(() => performance.now())) + 50, held: number[] = [], velocity = 80;
  for (const s of steps) {
    if (s.dynamic && speed) velocity = speed[s.dynamic];
    for (const m of held.filter((x) => s.notes.includes(x))) await sendMidi(page, [0x80, m, 0], t - 10);   // a key played again
    held = held.filter((x) => !s.notes.includes(x));
    for (const m of s.notes) await sendMidi(page, [0x90, m, velocity], t);
    for (const m of held) await sendMidi(page, [0x80, m, 0], t + 30);
    held = [];
    if (s.staccato) for (const m of s.notes) await sendMidi(page, [0x80, m, 0], t + 100);
    else held = [...s.notes];
    t += 500;
  }
  for (const m of held) await sendMidi(page, [0x80, m, 0], t);
}

/** Play steps from the stand-in MIDI keyboard: each step's notes down together, then up. */
async function playSteps(page: Page, steps: number[][]): Promise<void> {
  for (const notes of steps) {
    for (const m of notes) await sendMidi(page, [0x90, m, 100]);
    for (const m of notes) await sendMidi(page, [0x80, m, 0]);
  }
}

test.describe('Sight-reading', () => {
  test('a new tune on the staff each run, read with nothing on the keys, in bars with a time signature', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('Sight-reading: five-finger tunes').click();
    const show = page.getByRole('group', { name: 'Show' });
    await expect(show.getByRole('button', { name: 'Staff only' })).toHaveAttribute('aria-pressed', 'true');
    await expect(show.getByRole('button', { name: 'Keys' })).toBeDisabled();
    await expect(show.getByRole('button', { name: 'Memory' })).toBeDisabled();
    await expect(page.locator('.prompt .fn')).toHaveText('A new tune: read it through first, then play');
    await expect(page.locator('svg.staff')).toHaveAttribute('aria-label', /^Treble staff, no key signature, 4\/4 time\. \d+ steps: /);
    await expect(page.locator('svg.staff text.time')).toHaveText(['4', '4']);
    await expect(page.locator('svg.staff line.bar')).toHaveCount(3);              // four bars
    await expect(page.locator('.kb .key.target')).toHaveCount(0);

    // Read it, play it.
    const notes = await staffNotes(page);
    await app.tap(notes.map((n) => KEY_FOR[n]).join(''));
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    await expect(page.locator('.summary')).toContainText(`${notes.length} of ${notes.length} steps clean`);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(saved['sight.five.C.R']).toMatchObject({ attempts: 1, recent: [1] });

    // Again brings a different tune (new tunes can repeat one, so try a few).
    const before = await page.locator('svg.staff').getAttribute('aria-label');
    let changed = false;
    await page.getByRole('button', { name: 'Again, a new tune' }).click();
    for (let i = 0; i < 4 && !changed; i++) {
      changed = (await page.locator('svg.staff').getAttribute('aria-label')) !== before;
      if (!changed) await page.getByRole('button', { name: 'New tune' }).click();
    }
    expect(changed).toBe(true);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toHaveCount(0);
  });

  test('minor tunes: read in the minor key signature and played in the minor position', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('Sight-reading: minor tunes').click();
    await page.getByRole('group', { name: 'Key' }).getByRole('button', { name: 'D', exact: true }).click();
    await expect(page.locator('svg.staff')).toHaveAttribute('aria-label', /^Treble staff, key signature of 1 flat: B flat, [34]\/4 time\. \d+ steps: /);
    await expect(page.locator('.kb .key.target')).toHaveCount(0);

    // D minor's five notes, D E F G A, from middle C's octave.
    const keyFor: Record<string, string> = { 'D 4': 's', 'E 4': 'd', 'F 4': 'f', 'G 4': 'g', 'A 4': 'h' };
    const notes = await staffNotes(page);
    expect(notes.every((n) => n in keyFor)).toBe(true);
    await app.tap(notes.map((n) => keyFor[n]).join(''));
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(saved['sight.minor.D.R']).toMatchObject({ attempts: 1, recent: [1] });
  });

  test('a tune between the hands: both staves, a whole-bar rest where a hand has nothing to play, played from the staff', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('Sight-reading: tunes between the hands').click();
    await expect(page.locator('svg.staff')).toHaveAttribute('aria-label', /^Treble and bass staves, no key signature, [234]\/4 time\. \d+ steps: /);
    await expect(page.locator('svg.staff rect.rest')).toHaveCount(4);            // each of the four bars is one hand's
    const steps = await pageSteps(page);
    expect(steps.every((s) => s.length === 1)).toBe(true);                       // one note at a time
    expect(steps.some(([m]) => m < 60) && steps.some(([m]) => m >= 60)).toBe(true);
    await playSteps(page, steps);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    await expect(page.locator('.summary')).toContainText(`${steps.length} of ${steps.length} steps clean`);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(saved['sight.divided.C.B']).toMatchObject({ attempts: 1, recent: [1] });
  });

  test('eight bars hands together: a page at a time, the left hand moving under the tune', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('Sight-reading: eight bars, hands together').click();
    const staff = page.locator('svg.staff');
    await expect(staff).toHaveAttribute('aria-label', /^Treble and bass staves, no key signature, [234]\/4 time\. (Steps 1 to 16 of )?\d+( steps)?: (forte|piano) chord [A-G] [234] /);
    // Eight bars of 2/4 can fit on one page, and one tune in three is in the left hand: ask for new tunes until one
    // needs two pages and starts with one note in each hand (the left hand's C 3 under the tune's first note).
    const twoPagesRight = /^Treble and bass staves, no key signature, [234]\/4 time\. Steps 1 to 16 of \d+: (forte|piano) chord C 3 [A-G] \d(?! [A-G] \d)/;
    for (let i = 0; i < 30 && !twoPagesRight.test((await staff.getAttribute('aria-label')) ?? ''); i++) {
      await page.getByRole('button', { name: 'New tune' }).click();
    }
    await expect(staff).toHaveAttribute('aria-label', twoPagesRight);
    await expect(staff.locator('text.page')).toHaveText('1 / 2');
    await expect(staff.locator('rect.rest')).toHaveCount(0);                     // no hand is silent for a whole bar
    await expect(staff.locator('.hp.h-L .head').first()).toBeVisible();
    const first = await pageSteps(page);
    await playSteps(page, first);
    await expect(staff.locator('text.page')).toHaveText('2 / 2');
    const rest = await pageSteps(page);
    const left = [...first, ...rest].flat().filter((m) => m < 60);               // the right hand plays from middle C up
    expect(left.every((m) => m >= 48 && m <= 55)).toBe(true);                    // the left hand: its five-finger position
    expect(left[left.length - 1]).toBe(48);                                      // and the last bar is on the key note
    await playSteps(page, rest);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    const n = first.length + rest.length;
    await expect(page.locator('.summary')).toContainText(`${n} of ${n} steps clean`);
  });

  test('the tune in the left hand: read in the bass clef under chord notes held in the right hand', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('Sight-reading: eight bars, hands together').click();
    const staff = page.locator('svg.staff');
    // One tune in three: its first step is three notes, the tune's first note under two in the right hand.
    const lowTune = /: (forte|piano) chord [A-G] [234] [A-G] 4 [A-G] 4/;
    for (let i = 0; i < 30 && !lowTune.test((await staff.getAttribute('aria-label')) ?? ''); i++) {
      await page.getByRole('button', { name: 'New tune' }).click();
    }
    await expect(staff).toHaveAttribute('aria-label', lowTune);
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      const { violations } = await new AxeBuilder({ page }).include('svg.staff').analyze();
      expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    }
    const all: number[][] = [];
    for (let p = 0; p < 2 && !(await page.getByRole('heading', { name: 'Drill complete' }).isVisible()); p++) {
      const steps = await pageSteps(page);
      all.push(...steps);
      await playSteps(page, steps);
    }
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    await expect(page.locator('.summary')).toContainText(`${all.length} of ${all.length} steps clean`);
    // The right hand: E 4 and G 4 (I) or D 4 and F 4 (V7), eight bars of them; the tune: C 3 to C 4, ending on C 3.
    const high = all.map((s) => s.filter((m) => m > 60)).filter((s) => s.length);
    expect(high.every((s) => ['64,67', '62,65'].includes([...s].sort((a, b) => a - b).join()))).toBe(true);
    expect(high).toHaveLength(8);
    const low = all.flatMap((s) => s.filter((m) => m <= 60));
    expect(low.every((m) => m >= 48)).toBe(true);
    expect(low[low.length - 1]).toBe(48);
  });

  test('marked forte and piano, staccato and legato from stage 5: drawn, read out, and judged from the keys', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('Sight-reading: hands together').click();
    const staff = page.locator('svg.staff');
    // Every tune has an echo of forte and piano; ask for one with both staccato notes and a slur.
    const both = (l: string): boolean => l.includes('staccato') && l.includes('(slur begins)');
    for (let i = 0; i < 20 && !both((await staff.getAttribute('aria-label')) ?? ''); i++) await page.getByRole('button', { name: 'New tune' }).click();
    const label = (await staff.getAttribute('aria-label'))!;
    expect(both(label)).toBe(true);
    expect((await staff.locator('text.dyn').allTextContents()).sort()).toEqual(['f', 'p']);
    await expect(staff.locator('path.slur')).toHaveCount(label.split('(slur begins)').length - 1);
    await expect(staff.locator('circle.stacc')).toHaveCount(label.split('staccato').length - 1);
    await expect(page.locator('.marks-key')).toContainText('f loud, p soft');
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      const { violations } = await new AxeBuilder({ page }).include('.prompt').analyze();
      expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    }
    const steps = await markedSteps(page);

    // Played as marked: forte clearly harder, staccato short, slurred notes joined.
    await playMarked(page, steps, { forte: 110, piano: 40 });
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    const touch = page.locator('.touch');
    await expect(touch).toContainText('Forte and piano: the forte part clearly louder (key speed 110 against 40 of 127).');
    await expect(touch).toContainText(/Staccato: (\d+) of \1 short\./);
    await expect(touch).toContainText(/Legato: (\d+) of \1 joined\./);

    // The same tune all at one speed and every note let go at once: told to play louder and softer, and to join.
    await page.getByRole('button', { name: 'Restart' }).click();
    await expect(touch).toHaveCount(0);
    await playMarked(page, steps.map((s) => ({ ...s, staccato: true })), null);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    await expect(touch).toContainText('play the forte part louder and the piano part softer (key speed 80 against 80 of 127)');
    await expect(touch).toContainText(/Legato: 0 of \d+ joined\. Under a slur, hold each key until the next one is down\. Not joined after: steps? \d/);
  });

  test('rests inside a tune: drawn in their own place, read out, and nothing to play for them', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('Sight-reading: hands together').click();
    const staff = page.locator('svg.staff');
    // Not every tune has a rest: ask for new ones until one does.
    for (let i = 0; i < 12 && !/, rest/.test((await staff.getAttribute('aria-label')) ?? ''); i++) {
      await page.getByRole('button', { name: 'New tune' }).click();
    }
    const label = (await staff.getAttribute('aria-label')) ?? '';
    const rests = label.split(', ').filter((s) => s.startsWith('rest')).length;
    expect(rests).toBeGreaterThan(0);
    await expect(staff.locator('path.restp')).toHaveCount(rests);               // quarter rests, in the right hand
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      const { violations } = await new AxeBuilder({ page }).include('svg.staff').analyze();
      expect(violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => v.id)).toEqual([]);
    }
    const steps = await pageSteps(page);
    await playSteps(page, steps);
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    await expect(page.locator('.summary')).toContainText(`${steps.length} of ${steps.length} steps clean`);
  });

  test('a note tied over a bar line: two notes and a tie on the staff, played once and held', async ({ app, page }) => {
    await fakeMidi(page);
    await app.screen('Practice');
    await app.drill('Sight-reading: eight bars, hands together').click();
    const staff = page.locator('svg.staff');
    for (let i = 0; i < 20 && !/tied over the bar line/.test((await staff.getAttribute('aria-label')) ?? ''); i++) {
      await page.getByRole('button', { name: 'New tune' }).click();
    }
    await expect(staff).toHaveAttribute('aria-label', /[A-G](?: (?:sharp|flat))? \d tied over the bar line/);
    await expect(staff.locator('path.tie').first()).toBeVisible();
    const all: number[][] = [];
    for (let p = 0; p < 2 && !(await page.getByRole('heading', { name: 'Drill complete' }).isVisible()); p++) {
      const steps = await pageSteps(page);
      all.push(...steps);
      await playSteps(page, steps);
    }
    await expect(page.getByRole('heading', { name: 'Drill complete' })).toBeVisible();
    await expect(page.locator('.summary')).toContainText(`${all.length} of ${all.length} steps clean`);
  });

  test('6/8 in stage 8: written 6 over 8, counted in two dotted quarters', async ({ app, page }) => {
    await recordSound(page);
    await app.screen('Practice');
    await app.drill('Sight-reading: hands together in minor').click();
    await page.getByRole('group', { name: 'Key' }).getByRole('button', { name: 'A', exact: true }).click();
    const staff = page.locator('svg.staff');
    // 6/8 comes up two tunes in five, the tune in the right hand two in three: its first step is A 2 and one note.
    for (let i = 0; i < 40 && !/6\/8 time\. [^:]+: (forte|piano) chord A 2 [A-G] \d(?! [A-G] \d)/.test((await staff.getAttribute('aria-label')) ?? ''); i++) {
      await page.getByRole('button', { name: 'New tune' }).click();
    }
    await expect(staff).toHaveAttribute('aria-label', /^Treble and bass staves, no key signature, 6\/8 time\. /);
    await expect(staff.locator('text.time')).toHaveText(['6', '8', '6', '8']);
    const steps = await pageSteps(page);
    const left = steps.flat().filter((m) => m < 60);
    expect(left.length).toBeGreaterThan(0);
    expect(left.every((m) => m >= 45 && m <= 52)).toBe(true);                    // left hand: A minor's position, in the bass staff
    // Tempo mode clicks every dotted quarter: two to a bar.
    await page.getByRole('group', { name: 'Timing' }).getByRole('button', { name: 'Tempo' }).click();
    const bpm = Number((await page.locator('.tempo output').textContent())!.replace(' bpm', ''));
    await page.getByRole('button', { name: 'Start' }).click();
    await expect.poll(async () => (await started(page)).filter((s) => s.kind === 'click').length, { timeout: 8000 }).toBeGreaterThanOrEqual(3);
    const clicks = (await started(page)).filter((s) => s.kind === 'click');
    for (let i = 1; i < clicks.length; i++) expect(clicks[i].when - clicks[i - 1].when).toBeCloseTo((1.5 * 60) / bpm, 3);
  });

  test('in a stage test, a sight-reading item is an unseen tune, the same one if the test is resumed', async ({ app, page }) => {
    const startedAt = 1_765_200_000_000;
    const item = { drill: 'sight.five', key: 'C', hand: 'R', skill: 'sight.five.C.R', see: 'staff', stage: 1, timing: 'wait' };
    await page.evaluate(([it, at]) => {
      localStorage.setItem('ppt.test', JSON.stringify({ stage: 1, kind: 'test', items: [it], results: [null], startedAt: at }));
      localStorage.setItem('ppt.screen', JSON.stringify('test'));
    }, [item, startedAt] as const);
    await page.reload();
    await expect(page.locator('.test-read')).toHaveText('Right hand. A tune you have not seen: read it through, then play it.');
    const tune = expand(drillById('sight.five')!, 'C', 'R', { variant: startedAt }).steps.map((s) => s.expect[0].midi);
    const letter: Record<number, string> = { 60: 'a', 62: 's', 64: 'd', 65: 'f', 67: 'g' };
    await page.reload();                                                          // resumed: the same tune
    await expect(page.locator('svg.staff')).toHaveAttribute('aria-label', /Now step 1:/);
    await expect(page.locator('.test-read')).toBeVisible();
    await app.tap(tune.map((m) => letter[m]).join(''));
    await expect(page.getByRole('heading', { name: 'Test passed' })).toBeVisible();
    await expect(page.locator('.tr-sections tbody')).toContainText('From the staff100%✓ passed');
  });
});

