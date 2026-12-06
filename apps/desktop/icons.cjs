// Renders the app icon from its one source, apps/web/public/icon.svg, to the PNG sizes the web app and
// electron-builder use. electron-builder makes the Windows .ico and macOS .icns from build/icon.png.
// Run with: pnpm --filter @ppt/desktop icons
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const SOURCE = path.join(__dirname, '..', 'web', 'public', 'icon.svg');
const OUT = [
  [path.join(__dirname, 'build', 'icon.png'), 1024],
  [path.join(__dirname, '..', 'web', 'public', 'icon-192.png'), 192],
  [path.join(__dirname, '..', 'web', 'public', 'apple-touch-icon.png'), 180],
];

(async () => {
  const svg = fs.readFileSync(SOURCE, 'utf8');
  const browser = await chromium.launch();
  for (const [file, size] of OUT) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    await page.screenshot({ path: file, omitBackground: true });
    await page.close();
    console.log(`${path.relative(process.cwd(), file)} ${size}px`);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
