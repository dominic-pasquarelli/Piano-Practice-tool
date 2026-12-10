// Smoke test for the packaged desktop app: launches the unpacked build, opens Settings, plays a test chord and
// checks that the page and its icons loaded, the update bridge answers, the recorded piano loaded, storage works and
// nothing logged an error.
//   pnpm desktop:smoke      (after `pnpm --filter @ppt/desktop package:dir`; on Linux without a display, run under xvfb-run)
const { _electron: electron } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

const MAC_APP = 'Piano Practice Tool.app/Contents/MacOS/Piano Practice Tool';
const EXECUTABLES = {
  linux: ['release/linux-unpacked/piano-practice-tool'],
  win32: ['release/win-unpacked/Piano Practice Tool.exe'],
  darwin: [`release/mac-universal/${MAC_APP}`, `release/mac-arm64/${MAC_APP}`, `release/mac/${MAC_APP}`],
};

async function main() {
  const exe = (EXECUTABLES[process.platform] ?? []).map((p) => path.join(__dirname, p)).find((p) => fs.existsSync(p));
  if (!exe) throw new Error('No unpacked build in apps/desktop/release. Run: pnpm --filter @ppt/desktop package:dir');
  const app = await electron.launch({ executablePath: exe, args: process.platform === 'linux' ? ['--no-sandbox'] : [] });
  const errors = [];
  try {
    const win = await app.firstWindow();
    win.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    win.on('pageerror', (e) => errors.push(e.message));
    await win.waitForSelector('header', { timeout: 20_000 });
    await win.getByRole('navigation', { name: 'Screen' }).getByRole('button', { name: 'Settings', exact: true }).click();
    await win.waitForSelector('.settings');
    const update = await win.evaluate(() => window.desktop?.getUpdate());
    if (!update?.current) throw new Error('The desktop bridge (window.desktop) is missing');
    await win.getByRole('region', { name: 'App version' }).waitFor();
    await win.getByRole('button', { name: 'Play a test chord' }).click();
    await win.getByText(/^Recording loaded\./).waitFor({ timeout: 15_000 });
    const stored = await win.evaluate(() => { localStorage.setItem('ppt.smoke', '1'); return localStorage.getItem('ppt.smoke'); });
    if (stored !== '1') throw new Error('localStorage does not work');
    const icons = await win.evaluate(() => Promise.all(['icon.svg', 'icon-192.png'].map((f) => fetch(f).then((r) => r.ok, () => false))));
    if (icons.includes(false)) throw new Error('The page icons did not load');
    const midi = await win.locator('header .pill').last().textContent();
    if (errors.length) throw new Error(`Console errors:\n${errors.join('\n')}`);
    console.log(`ok: loaded ${win.url()}\n    version ${update.current}, updates: ${update.state}; icons and recorded piano loaded, storage works, MIDI status: ${midi}`);
  } finally {
    await app.close();
  }
}

main().catch((e) => { console.error(`FAILED: ${e.message}`); process.exit(1); });
