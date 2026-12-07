import AxeBuilder from '@axe-core/playwright';
import { type ChordQualityQuestion, type ChordsQuestion, type IntervalQuestion, type RhythmQuestion, type TuneQuestion, drillById, earRound } from '@ppt/curriculum';
import { CHORD_NAME, intervalOf } from '@ppt/theory';
import { seeded } from '@ppt/gates';
import { expect, test } from './fixtures';
import { fakeMidi, sendMidi, tapAt } from './midi';
import { recordSound, started } from './sound';

/** Computer keys for the C position from middle C (the keyboard's base for these drills). */
const LETTER: Record<number, string> = { 60: 'a', 62: 's', 64: 'd', 65: 'f', 67: 'g' };
const SPOKEN: Record<string, string> = { I: 'one', IV: 'four', V: 'five', i: 'minor one', iv: 'minor four' };

/** Start a stage test of one listening item, as if it had been left half way. */
async function oneItemTest(page: import('@playwright/test').Page, item: object, stage: number, startedAt: number): Promise<void> {
  await page.evaluate(([it, st, at]) => {
    localStorage.setItem('ppt.test', JSON.stringify({ stage: st, kind: 'test', items: [it], results: [null], startedAt: at }));
    localStorage.setItem('ppt.screen', JSON.stringify('test'));
  }, [item, stage, startedAt] as const);
  await page.clock.install();
  await page.reload();
}

test.describe('Listening', () => {
  test('major or minor: each answer is marked, and a round is saved like a run of a drill', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('Major or minor? (by ear)').click();
    await expect(page.locator('.ear-heading')).toHaveText('Major or minor?');
    await expect(page.locator('.ear-dots li')).toHaveCount(6);
    await expect(page.getByRole('group', { name: 'Show' })).toHaveCount(0);       // nothing to show or hide: it is heard
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (let i = 0; i < 6; i++) {
      await page.getByRole('group', { name: 'Your answer' }).getByRole('button', { name: 'Major' }).click();
      await expect(page.locator('.ear-status')).toContainText(/^(✓ Right: C major five-finger pattern\.|✗ It was minor: C minor five-finger pattern\.)/);
      await page.getByRole('button', { name: i < 5 ? 'Next question' : 'Finish' }).click();
    }
    // As many majors as minors are asked, so answering major every time scores half.
    await expect(page.getByRole('heading', { name: 'Round complete' })).toBeVisible();
    await expect(page.locator('.summary')).toContainText('50% right.');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(saved['hear.five.C.R']).toMatchObject({ attempts: 1, recent: [0.5] });
    const axe = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(axe.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
    await page.getByRole('button', { name: 'Again, new questions' }).click();
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  });

  test('play it back: the tune is shown on the keys after a miss, and the drill sits on the skill map as a listening skill', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('Play it back: 3 notes').click();
    await expect(page.locator('.ear-heading')).toHaveText('Play it back');
    await expect(page.locator('.ear-what')).toContainText('it starts on the key note, C');
    await page.clock.install();
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.clock.runFor(20_000);
    await expect(page.locator('.ear-status')).toHaveText('Your turn: play it back.');
    await app.tap('kkk');                                                       // three high Cs: right in any octave, but only where the tune has a C
    await expect(page.locator('.ear-status')).toContainText(/^✗ [12] of 3 notes\. The tune was C \w \w; you played C C C\.$/);
    expect(await page.locator('.kb .key.target').count()).toBeGreaterThanOrEqual(2);
    await app.screen('Skill map');
    await expect(page.getByRole('button', { name: 'Major or minor? Five-finger patterns on C: locked until C minor five-finger pattern, right hand is solid' })).toHaveText('♪');
  });

  test('a listening item in a stage test: heard after the key chord, once more if wanted, and scored in its own section', async ({ app, page }) => {
    const startedAt = 1_765_000_000_000;
    await oneItemTest(page, { drill: 'echo.3', key: 'C', hand: 'R', skill: 'echo.3.C.R', see: 'listening', stage: 1, timing: 'wait' }, 1, startedAt);
    await expect(page.locator('.ear .eyebrow')).toHaveText('Item 1 of 1 · Listening');
    // The same seed as the app: the test is rebuilt from when it started and the item's place.
    const tunes = (earRound(drillById('echo.3')!, 'C', 'R', seeded(startedAt)) as TuneQuestion[]).map((q) => q.tune.map((n) => LETTER[n.midi]).join(''));
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (const [i, tune] of tunes.entries()) {
      await page.clock.runFor(20_000);
      await expect(page.locator('.ear-status')).toHaveText('Your turn: play it back.');
      if (i === 0) {
        await page.getByRole('button', { name: 'Hear it once more' }).click();
        await page.clock.runFor(10_000);
        await expect(page.getByRole('button', { name: 'Heard again' })).toBeDisabled();
      }
      await app.tap(tune);
      if (i < tunes.length - 1) await expect(page.locator('.ear-dots li.done')).toHaveCount(i + 1);   // no marks in a test
    }
    await expect(page.getByRole('heading', { name: 'Test passed' })).toBeVisible();
    await expect(page.locator('.tr-sections tbody')).toContainText('Listening100%✓ passed');
  });

  test('I – IV – I or I – V – I: the middle chord is named, and a miss shows what it was', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('I – IV – I or I – V – I? (by ear)').click();
    await expect(page.locator('.ear-heading')).toHaveText('Which chord?');
    await expect(page.locator('.ear-chords li')).toHaveText(['I', '?', 'I']);
    await expect(page.getByRole('group', { name: 'Hand' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (let i = 0; i < 6; i++) {
      await page.getByRole('group', { name: 'Your answer' }).getByRole('button', { name: 'IV (four)' }).click();
      await expect(page.locator('.ear-status')).toContainText(/^(✓ Right: I – IV – I \(C F C\)\.|✗ It was I – V – I \(C G C\); you said I – IV – I\. V pulls)/);
      const right = (await page.locator('.ear-status').textContent())!.startsWith('✓');
      await expect(page.locator('.ear-chords li').nth(1)).toHaveClass(right ? 'ok' : 'miss');
      await page.getByRole('button', { name: i < 5 ? 'Next question' : 'Finish' }).click();
    }
    await expect(page.locator('.summary')).toContainText('50% right.');            // as many IVs as Vs
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(saved['hear.cadence.C.R']).toMatchObject({ attempts: 1, recent: [0.5] });
  });

  test('i – iv – i or i – V – i: D♭ is heard as C♯ minor, and the tip explains the major V', async ({ app, page }) => {
    await page.clock.install();
    await app.screen('Practice');
    await app.drill('i – iv – i or i – V – i? (minor, by ear)').click();
    await page.getByRole('group', { name: 'Key' }).getByRole('button', { name: 'D♭' }).click();
    await expect(page.locator('.ear-what')).toHaveText('Three chords in C♯ minor, played twice: i, then iv or V, then i again. Which is the middle one?');
    await expect(page.locator('.ear-chords li')).toHaveText(['i', '?', 'i']);
    await expect(page.getByRole('group', { name: 'Your answer' }).getByRole('button')).toHaveText(['iv', 'V']);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.clock.runFor(20_000);
    await expect(page.locator('.ear-status')).toHaveText('Was the middle chord iv or V?');
    for (let i = 0; i < 6; i++) {
      await page.getByRole('group', { name: 'Your answer' }).getByRole('button', { name: 'iv (minor four)' }).click();
      await expect(page.locator('.ear-status')).toContainText(/^(✓ Right: i – iv – i \(C♯m F♯m C♯m\)\.|✗ It was i – V – i \(C♯m G♯ C♯m\); you said i – iv – i\. V is the major chord)/);
      await page.getByRole('button', { name: i < 5 ? 'Next question' : 'Finish' }).click();
    }
    await expect(page.locator('.summary')).toContainText('50% right.');            // as many ivs as Vs
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(saved['hear.mcadence.Db.R']).toMatchObject({ attempts: 1, recent: [0.5] });
  });

  test('four chords in a stage test: named one by one, then scored in the listening section', async ({ app: _app, page }) => {
    const startedAt = 1_765_100_000_000;
    await oneItemTest(page, { drill: 'hear.chords4', key: 'G', hand: 'R', skill: 'hear.chords4.G.R', see: 'listening', stage: 6, timing: 'wait' }, 6, startedAt);
    await expect(page.locator('.ear-heading')).toHaveText('Which chords?');
    await expect(page.locator('.ear-what')).toContainText('4 chords in G major, played twice');
    const rounds = earRound(drillById('hear.chords4')!, 'G', 'R', seeded(startedAt)) as ChordsQuestion[];
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    const answers = page.getByRole('group', { name: 'Your answer' });
    for (const [i, q] of rounds.entries()) {
      await page.clock.runFor(20_000);
      await expect(page.locator('.ear-status')).toHaveText('Name the 3 chords after the first, in order.');
      for (const [k, n] of q.numerals.slice(1).entries()) {
        await answers.getByRole('button', { name: `${n} (${SPOKEN[n]})`, exact: true }).click();
        if (k < 2) await expect(page.locator('.ear-status')).toHaveText(`${k + 1} of 3 chords named`);
      }
      if (i < rounds.length - 1) await expect(page.locator('.ear-dots li.done')).toHaveCount(i + 1);
    }
    await expect(page.getByRole('heading', { name: 'Test passed' })).toBeVisible();
    await expect(page.locator('.tr-sections tbody')).toContainText('Listening100%✓ passed');
  });

  test('minor or major 3rd: named with buttons, the two notes shown on the keys after, half right by always saying minor', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('Minor or major 3rd? (by ear)').click();
    await expect(page.locator('.ear-heading')).toHaveText('Which interval?');
    await expect(page.locator('.ear-what')).toHaveText('Two notes, one after the other going up or down. Is it a minor 3rd or a major 3rd?');
    await expect(page.locator('.ear-dots li')).toHaveCount(8);
    const answers = page.getByRole('group', { name: 'Your answer' });
    await expect(answers.getByRole('button')).toHaveText(['Minor 3rd', 'Major 3rd']);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (let i = 0; i < 8; i++) {
      await answers.getByRole('button', { name: 'Minor 3rd' }).click();
      await expect(page.locator('.ear-status')).toContainText(/^(✓ Right: a minor 3rd (up|down), [A-G][♯♭]? to [A-G][♯♭]?\.|✗ It was a major 3rd (up|down), .*; you said minor 3rd\. A major 3rd is the brighter third)/);
      await expect(page.locator('.kb .key.target')).toHaveCount(2);              // the two notes, named, on the keys
      await expect(page.locator('.kb .key.target .nm').first()).not.toBeEmpty();
      if (i === 0) {                                                             // right and wrong answers marked in colour
        const axe = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(axe.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
      }
      await page.getByRole('button', { name: i < 7 ? 'Next question' : 'Finish' }).click();
    }
    await expect(page.locator('.summary')).toContainText('50% right.');            // as many minor as major 3rds
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(saved['hear.int1.C.R']).toMatchObject({ attempts: 1, recent: [0.5] });
  });

  test('intervals in a stage test: heard then together, no marks until the end, scored in the listening section', async ({ app: _app, page }) => {
    const startedAt = 1_765_300_000_000;
    await oneItemTest(page, { drill: 'hear.int6', key: 'C', hand: 'R', skill: 'hear.int6.C.R', see: 'listening', stage: 6, timing: 'wait' }, 6, startedAt);
    await expect(page.locator('.ear-heading')).toHaveText('Which interval?');
    await expect(page.locator('.ear-what')).toHaveText('Two notes, one after the other going up or down, then both together. Name the interval, from 2nds, 3rds, 4th, 5th, 6ths and octave.');
    const answers = page.getByRole('group', { name: 'Your answer' });
    await expect(answers.getByRole('button')).toHaveCount(9);
    const round = earRound(drillById('hear.int6')!, 'C', 'R', seeded(startedAt)) as IntervalQuestion[];
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (const [i, q] of round.entries()) {
      await page.clock.runFor(10_000);
      await expect(page.locator('.ear-status')).toHaveText('Which interval?');
      const name = intervalOf(q.semitones).name;
      await answers.getByRole('button', { name: name[0].toUpperCase() + name.slice(1), exact: true }).click();
      await expect(page.locator('.kb .key.target')).toHaveCount(0);              // nothing shown in a test
      if (i < round.length - 1) await expect(page.locator('.ear-dots li.done')).toHaveCount(i + 1);
    }
    await expect(page.getByRole('heading', { name: 'Test passed' })).toBeVisible();
    await expect(page.locator('.tr-sections tbody')).toContainText('Listening100%✓ passed');
  });

  test('an interval can be played back from any key: its shape is marked, in practice and in a stage test', async ({ app, page }) => {
    await fakeMidi(page);
    const play = async (...midis: number[]) => { for (const m of midis) { await sendMidi(page, [0x90, m, 100]); await sendMidi(page, [0x80, m, 0]); } };
    // Practice: C up to E is a major 3rd up, whatever was heard.
    await app.screen('Practice');
    await app.drill('Minor or major 3rd? (by ear)').click();
    await expect(page.locator('.ear-play')).toContainText('Or play it back on the keys, from any note');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.locator('.ear-status')).toHaveText('Minor 3rd or major 3rd?', { timeout: 5000 });
    await play(60);
    await expect(page.locator('.ear-status')).toHaveText('1 of 2 notes played');
    await play(64);
    // Right only if it was a major 3rd going up: the direction counts too.
    await expect(page.locator('.ear-status')).toHaveText(/^(✓ Right: a major 3rd up, .*; you played C to E, a major 3rd up\.|✗ It was a (minor 3rd (up|down)|major 3rd down), .*; you played C to E, a major 3rd up\. A (minor|major) 3rd is the)/);

    // A stage test, answered only by playing, each interval from another note than the one heard.
    const startedAt = 1_765_400_000_000;
    await oneItemTest(page, { drill: 'hear.int2', key: 'C', hand: 'R', skill: 'hear.int2.C.R', see: 'listening', stage: 2, timing: 'wait' }, 2, startedAt);
    const round = earRound(drillById('hear.int2')!, 'C', 'R', seeded(startedAt)) as IntervalQuestion[];
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (const q of round) {
      await page.clock.runFor(10_000);
      const from = q.direction === 'up' ? 48 : 84;
      await play(from, q.direction === 'up' ? from + q.semitones : from - q.semitones);
    }
    await expect(page.getByRole('heading', { name: 'Test passed' })).toBeVisible();
    await expect(page.locator('.tr-sections tbody')).toContainText('Listening100%✓ passed');
  });

  test('which seventh chord: named with buttons, its notes shown on the keys after, a quarter right by always saying major 7th', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('Which seventh chord? (by ear)').click();
    await expect(page.locator('.ear-heading')).toHaveText('What kind of chord?');
    await expect(page.locator('.ear-what')).toHaveText('A chord, its notes played together once, with its root at the bottom. Name it: major 7th, minor 7th, dominant 7th or half-diminished 7th.');
    const answers = page.getByRole('group', { name: 'Your answer' });
    await expect(answers.getByRole('button')).toHaveText(['Major 7th', 'Minor 7th', 'Dominant 7th', 'Half-diminished 7th']);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (let i = 0; i < 8; i++) {
      await answers.getByRole('button', { name: 'Major 7th', exact: true }).click();
      await expect(page.locator('.ear-status')).toContainText(
        /^(✓ Right: [A-G][♯♭]?maj7 \(([A-G][♯♭]? ){3}[A-G][♯♭]?\), a major 7th chord\.|✗ It was \S+ \(.*\), an? (minor|dominant|half-diminished) 7th chord; you said major 7th\. An? (minor|dominant|half-diminished) 7th is)/);
      await expect(page.locator('.kb .key.target')).toHaveCount(4);              // the chord's four notes, named, on the keys
      await expect(page.locator('.kb .key.target .nm').first()).not.toBeEmpty();
      if (i === 0) {
        const axe = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
        expect(axe.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
      }
      await page.getByRole('button', { name: i < 7 ? 'Next question' : 'Finish' }).click();
    }
    await expect(page.locator('.summary')).toContainText('25% right.');            // each kind twice in a round of 8
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(saved['hear.sevenths.C.R']).toMatchObject({ attempts: 1, recent: [0.25] });
  });

  test('major, minor or dominant 7th in the stage 5 test: no marks until the end, scored in the listening section', async ({ app: _app, page }) => {
    const startedAt = 1_765_500_000_000;
    await oneItemTest(page, { drill: 'hear.dom7', key: 'C', hand: 'R', skill: 'hear.dom7.C.R', see: 'listening', stage: 5, timing: 'wait' }, 5, startedAt);
    await expect(page.locator('.ear-heading')).toHaveText('What kind of chord?');
    const answers = page.getByRole('group', { name: 'Your answer' });
    await expect(answers.getByRole('button')).toHaveText(['Major', 'Minor', 'Dominant 7th']);
    const round = earRound(drillById('hear.dom7')!, 'C', 'R', seeded(startedAt)) as ChordQualityQuestion[];
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (const [i, q] of round.entries()) {
      await page.clock.runFor(10_000);
      await expect(page.locator('.ear-status')).toHaveText('Major, minor or dominant 7th?');
      const name = CHORD_NAME[q.quality];
      await answers.getByRole('button', { name: name[0].toUpperCase() + name.slice(1), exact: true }).click();
      await expect(page.locator('.kb .key.target')).toHaveCount(0);              // nothing shown in a test
      if (i < round.length - 1) await expect(page.locator('.ear-dots li.done')).toHaveCount(i + 1);
    }
    await expect(page.getByRole('heading', { name: 'Test passed' })).toBeVisible();
    await expect(page.locator('.tr-sections tbody')).toContainText('Listening100%✓ passed');
  });

  test('five kinds of chord in the stage 8 test: augmented and diminished 7th too', async ({ app: _app, page }) => {
    const startedAt = 1_765_600_000_000;
    await oneItemTest(page, { drill: 'hear.chords7', key: 'C', hand: 'R', skill: 'hear.chords7.C.R', see: 'listening', stage: 8, timing: 'wait' }, 8, startedAt);
    await expect(page.locator('.ear-what')).toHaveText('A chord, its notes played together once, with its root at the bottom. Name it: major, minor, augmented, dominant 7th or diminished 7th.');
    const answers = page.getByRole('group', { name: 'Your answer' });
    await expect(answers.getByRole('button')).toHaveText(['Major', 'Minor', 'Augmented', 'Dominant 7th', 'Diminished 7th']);
    const round = earRound(drillById('hear.chords7')!, 'C', 'R', seeded(startedAt)) as ChordQualityQuestion[];
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (const q of round) {
      await page.clock.runFor(10_000);
      await expect(page.locator('.ear-status')).toHaveText('Which kind of chord?');
      const name = CHORD_NAME[q.quality];
      await answers.getByRole('button', { name: name[0].toUpperCase() + name.slice(1), exact: true }).click();
    }
    await expect(page.getByRole('heading', { name: 'Test passed' })).toBeVisible();
    await expect(page.locator('.tr-sections tbody')).toContainText('Listening100%✓ passed');
  });

  test('clap back a rhythm: one skill in C whatever key is picked, counted in, tapped on any key', async ({ app, page }) => {
    await fakeMidi(page);
    await page.clock.install();
    await app.screen('Practice');
    await app.drill('Clap back a rhythm (by ear)').click();
    await page.getByRole('group', { name: 'Key' }).getByRole('button', { name: 'G', exact: true }).click();
    await expect(page.locator('.ear .eyebrow')).toContainText('Clap back a rhythm · By ear · tap two bars back on any key');
    await expect(page.locator('.ear-heading')).toHaveText('Clap it back');
    const n = Number((await page.locator('.ear-what').textContent())!.match(/a rhythm of (\d+) notes/)![1]);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await page.clock.runFor(20_000);
    await expect(page.locator('.ear-status')).toHaveText('Your turn: tap it back on any key.');
    await tapAt(page, Array.from({ length: n }, (_, i) => 100_000 + i * 700), 67);   // evenly, on G
    await expect(page.locator('.ear-status')).toHaveText(/^(✓ Same rhythm: [\d&| ]+\.|✗ \d+ of \d+ notes in rhythm\. It went [\d&| ]+; you tapped [\d&| ]+\.)$/);
    await expect(page.locator('.ear-notes span.on')).toHaveCount(n);
  });

  test('clapping back in a stage test: taps at another speed still match the rhythm', async ({ app: _app, page }) => {
    const startedAt = 1_765_300_000_000;
    await fakeMidi(page);
    await oneItemTest(page, { drill: 'clap.2', key: 'C', hand: 'R', skill: 'clap.2.C.R', see: 'listening', stage: 2, timing: 'wait' }, 2, startedAt);
    const rhythms = earRound(drillById('clap.2')!, 'C', 'R', seeded(startedAt)) as RhythmQuestion[];
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (const [i, q] of rhythms.entries()) {
      await page.clock.runFor(20_000);
      await expect(page.locator('.ear-status')).toHaveText('Your turn: tap it back on any key.');
      await tapAt(page, q.onsets.map((b) => 200_000 + i * 10_000 + b * 520));          // about 115 bpm, faster than played
      if (i < rhythms.length - 1) await expect(page.locator('.ear-dots li.done')).toHaveCount(i + 1);
    }
    await expect(page.getByRole('heading', { name: 'Test passed' })).toBeVisible();
    await expect(page.locator('.tr-sections tbody')).toContainText('Listening100%✓ passed');
  });
});

test.describe('Hearing how a tune is played', () => {
  test('stage 2: one thing a question, loud or soft or smooth or detached, and a miss says what to listen for', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('Loud or soft? Smooth or detached? (by ear)').click();
    await expect(page.locator('.ear-dots li')).toHaveCount(6);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    const asked = { dynamics: 0, articulation: 0 };
    for (let i = 0; i < 6; i++) {
      const heading = (await page.locator('.ear-heading').textContent())!;
      expect(['Loud or soft?', 'Smooth or detached?']).toContain(heading);
      const loudness = heading === 'Loud or soft?';
      asked[loudness ? 'dynamics' : 'articulation']++;
      const group = page.getByRole('group', { name: loudness ? 'Dynamics: how loud' : 'Articulation: how the notes join' });
      await expect(group.getByRole('button')).toHaveText(loudness ? ['Loud', 'Soft'] : ['Smooth', 'Detached']);
      await group.getByRole('button', { name: loudness ? 'Loud' : 'Detached' }).click();
      await expect(page.locator('.ear-status')).toContainText(loudness
        ? /^(✓ Right: loud\.|✗ It was soft; you said loud\. Soft \(piano, p\): each note struck gently)/
        : /^(✓ Right: detached\.|✗ It was smooth; you said detached\. Smooth \(legato\): each note held until the next begins)/);
      await expect(group.getByRole('button', { name: loudness ? 'Loud' : 'Detached' })).toHaveAttribute('aria-pressed', 'true');
      await page.getByRole('button', { name: i < 5 ? 'Next question' : 'Finish' }).click();
    }
    expect(asked).toEqual({ dynamics: 3, articulation: 3 });            // as often as each other
    await expect(page.getByRole('heading', { name: 'Round complete' })).toBeVisible();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ppt.progress.v1') ?? '{}'));
    expect(saved['hear.touch1.C.R']).toMatchObject({ attempts: 1 });
  });

  test('stage 4: how loud and how the notes join, both answered before it is marked', async ({ app, page }) => {
    await app.screen('Practice');
    await app.drill('How loud, and smooth or detached? (by ear)').click();
    await expect(page.locator('.ear-heading')).toHaveText('How was it played?');
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    const dynamics = page.getByRole('group', { name: 'Dynamics: how loud' }), joining = page.getByRole('group', { name: 'Articulation: how the notes join' });
    await expect(dynamics.getByRole('button')).toHaveText(['Loud', 'Soft', 'Getting louder', 'Getting softer', 'Loud, then suddenly soft', 'Soft, then suddenly loud']);
    await dynamics.getByRole('button', { name: 'Soft', exact: true }).click();
    await dynamics.getByRole('button', { name: 'Getting louder' }).click();      // changed before the other is answered
    await expect(dynamics.getByRole('button', { name: 'Getting louder' })).toHaveAttribute('aria-pressed', 'true');
    await expect(dynamics.getByRole('button', { name: 'Soft', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.ear-dots li.ok, .ear-dots li.miss')).toHaveCount(0);   // not marked until both are answered
    await joining.getByRole('button', { name: 'Smooth' }).click();
    await expect(page.locator('.ear-status')).toContainText(/^(✓ Right: getting louder, and smooth\.|✗ It was [a-z ,]+, and (smooth|detached); you said getting louder, and smooth\. )/);
    // The right answers are shown in each group.
    await expect(dynamics.locator('.btn.right')).toHaveCount(1);
    await expect(joining.locator('.btn.right')).toHaveCount(1);
    const axe = (await new AxeBuilder({ page }).analyze()).violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(axe.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
  });

  test('stage 6: one of those, then the tempo, which the timing of the notes bears out', async ({ app, page }) => {
    await recordSound(page);
    await app.screen('Practice');
    await app.drill('Getting slower or faster? (by ear)').click();
    await expect(page.locator('.ear-heading')).toHaveText('How was it played?');
    const tempo = page.getByRole('group', { name: 'Tempo: how fast' }), loudness = page.getByRole('group', { name: 'Dynamics: how loud' });
    /** When each note of the question starts, on the audio clock, from the notes started since `from`. */
    const starts = async (from: number): Promise<number[]> => {
      const notes = (await started(page)).filter((s) => s.kind === 'note').slice(from);
      return [...new Set(notes.map((n) => n.when.toFixed(4)))].map(Number).sort((a, b) => a - b);
    };
    const heard: string[] = [];
    let from = 0;
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    for (let i = 0; i < 6; i++) {
      await expect.poll(async () => (await starts(from)).length).toBe(8);   // all scheduled at once
      const at = await starts(from), gaps = at.slice(1).map((t, k) => t - at[k]);
      expect(gaps[1]).toBeCloseTo(gaps[0], 3);                               // the first notes set the beat
      const change = gaps[6] / gaps[0];
      heard.push(change > 1.2 ? 'Getting slower' : change < 0.8 ? 'Getting faster' : 'Steady');
      await expect(tempo.getByRole('button')).toHaveText(['Getting slower', 'Steady', 'Getting faster']);
      const first = (await loudness.count()) ? loudness : page.getByRole('group', { name: 'Articulation: how the notes join' });
      await first.getByRole('button').first().click();
      await tempo.getByRole('button', { name: heard[i] }).click();
      await expect(tempo.locator('.btn.right')).toHaveText(heard[i]);           // what was heard is what is marked right
      from = (await started(page)).filter((s) => s.kind === 'note').length;
      await page.getByRole('button', { name: i < 5 ? 'Next question' : 'Finish' }).click();
    }
    expect(heard.sort()).toEqual(['Getting faster', 'Getting faster', 'Getting slower', 'Getting slower', 'Steady', 'Steady']);
    await expect(page.getByRole('heading', { name: 'Round complete' })).toBeVisible();
  });
});
