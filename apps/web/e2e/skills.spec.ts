import { expect, test } from './fixtures';

const DAY = 24 * 3600 * 1000;
const solid = (skill: string, daysAgo: number) => {
  const at = Date.now() - daysAgo * DAY;
  return { skill, attempts: 3, recent: [1, 1, 1], best: 1, bestBpm: null, lastPlayed: at, step: 1, due: at + 3 * DAY };
};

test.describe('Skill map', () => {
  test('Keys: a new player has exactly one open skill', async ({ app, page }) => {
    await page.getByRole('button', { name: 'Open the skill map' }).click();
    await page.getByRole('group', { name: 'Show the skills as' }).getByRole('button', { name: 'Keys' }).click();
    const open = page.locator('.skill-map .sm-chip:not(.locked)');
    await expect(open).toHaveCount(1);
    await expect(open).toHaveAttribute('title', 'Finger numbers in C position, right hand: not started');
    await expect(page.locator('.skill-map .sm-chip.locked').first()).toBeDisabled();
    await expect(app.page.locator('.skill-map thead th')).toHaveCount(13);
  });

  test('Keys: shows mastery and opens a skill in Practice', async ({ app, page }) => {
    // Stage 1's skills open once the stage 0 test has been passed.
    await page.evaluate(() => localStorage.setItem('ppt.gates.v1', JSON.stringify({ gates: { 0: { stage: 0, passes: [1, 2], passed: true, passedAt: 2, strikes: [], history: [] } }, refresh: [] })));
    await app.seedProgress({ 'five.major.C.R': solid('five.major.C.R', 1), 'five.major.G.R': solid('five.major.G.R', 1) });
    await app.skillKeys();
    await expect(page.getByRole('button', { name: 'C major five-finger pattern, right hand: solid' })).toHaveClass(/solid/);
    await page.getByRole('button', { name: 'G major five-finger pattern, left hand: not started' }).click();
    await expect(page.locator('.top .card .eyebrow').last()).toHaveText('G major five-finger pattern · Left hand · up and down');
    await expect(app.drill('Major five-finger pattern')).toHaveAttribute('aria-pressed', 'true');
  });

  test('Tree: every drill in its track over the stages; a new player has the first open, and a locked one says what opens it', async ({ app, page }) => {
    await app.screen('Skill map');
    const tree = page.getByRole('region', { name: 'Skill tree' });
    await expect(tree.locator('.tree-head b')).toHaveText(['Technique', 'Theory', 'Reading', 'Listening', 'Rhythm', 'Touch', 'Pieces']);
    await expect(tree.getByRole('button', { name: 'Finger numbers: open, not started' })).toHaveAttribute('data-state', 'new');
    await expect(tree.locator('.tree-node[data-kind="drill"][data-state="new"]')).toHaveCount(1);
    await expect(tree.getByRole('button', { name: 'Notes on the keyboard: lesson, not yet read' })).toHaveAttribute('data-state', 'new');
    await tree.getByRole('button', { name: 'Find the notes: locked' }).click();
    const panel = page.getByRole('complementary', { name: 'Selected skill' });
    await expect(panel).toContainText('Opens once you have done the lesson Notes on the keyboard and Finger numbers is learned in its first key.');
    await panel.getByRole('button', { name: 'Finger numbers' }).click();
    await expect(panel.getByRole('heading', { level: 3 })).toHaveText('Finger numbers');
    await panel.getByRole('button', { name: 'Practise: Finger numbers in C position, right hand' }).click();
    await expect(app.drill('Finger numbers')).toHaveAttribute('aria-pressed', 'true');
  });

  test('Tree: a base left weeks unplayed is weak, what is built on it shows at risk, and Refresh opens it', async ({ app, page }) => {
    await app.seedProgress({
      'orient.fingers.C.R': solid('orient.fingers.C.R', 45), 'orient.fingers.C.L': solid('orient.fingers.C.L', 50),
      'orient.find.C.R': solid('orient.find.C.R', 2),
    });
    await app.screen('Skill map');
    const tree = page.getByRole('region', { name: 'Skill tree' });
    const fingers = tree.getByRole('button', { name: /^Finger numbers: weak, 2 of 24 learned$/ });
    await expect(fingers).toHaveAttribute('data-band', 'weak');
    await expect(fingers.locator('.tn-status')).toHaveAttribute('data-text', 'weak · 2/24');
    await expect(tree.getByRole('button', { name: 'Find the notes: strong, 1 of 12 learned; built on Finger numbers, which is weak' }).locator('.tn-risk')).toBeVisible();
    await expect(tree.locator('.tree-edges .te.weak').first()).toBeAttached();
    await expect(tree.locator('.tree-head').first()).toContainText('1 weak · 1 at risk');
    const panel = page.getByRole('complementary', { name: 'Selected skill' });
    await expect(panel).toContainText('Refresh first: Finger numbers is weak');
    await panel.getByRole('button', { name: 'Refresh it' }).click();                         // the one left longest
    await expect(page.locator('.top .card .eyebrow').last()).toHaveText(/^Finger numbers in C position · Left hand/);
  });

  test('Lists: the same tree in words, a track at a time; and today\'s level and health are kept for the trends', async ({ app, page }) => {
    await app.seedProgress({ 'orient.fingers.C.R': solid('orient.fingers.C.R', 1) });
    await app.screen('Skill map');
    await page.getByRole('group', { name: 'Show the skills as' }).getByRole('button', { name: 'Lists' }).click();
    const technique = page.getByRole('region', { name: 'Technique' });
    await expect(technique.getByRole('listitem').first()).toHaveText('Finger numbers: strong, 1 of 24 learned');
    await expect(page.getByRole('region', { name: 'Pieces' }).getByRole('listitem').first()).toHaveText(/^Hot Cross Buns: locked/);
    await expect.poll(() => page.evaluate(() => Object.values(JSON.parse(localStorage.getItem('ppt.health.v1') ?? '{}')).pop()))
      .toEqual({ 'orient.fingers': [0.04, 1] });
  });
});
