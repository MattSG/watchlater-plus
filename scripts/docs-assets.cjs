// Generates the committed marketing images: docs/images (README),
// docs/store (store listing) and the icon files derived from icon.svg.
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');

async function screenshot(target, fixture) {
  const images = path.join(root, target.dir);
  await fs.mkdir(images, { recursive: true });
  const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'wlp-docs-'));
  const context = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    headless: true,
    viewport: { width: 1280, height: target.height },
    args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`],
  });
  try {
    const page = await context.newPage();
    await context.route('https://www.youtube.com/**', (route) =>
      route.fulfill({ contentType: 'text/html', body: fixture }),
    );
    await page.goto('https://www.youtube.com/playlist?list=WL');
    await page.waitForFunction(
      () =>
        document.querySelector('#wlp-sort')?.value === 'popular' &&
        !document.querySelector('#wlp-sort').disabled,
    );
    await page.evaluate(() => {
      const samples = {
        a: [
          'A walk through the Scottish Highlands',
          'Outside',
          '#355e46',
          'OUTSIDE',
        ],
        b: ['Building a compact desk setup', 'Workshop', '#72553d', 'WORKSHOP'],
        c: [
          'Live coding: one small project',
          'Dev Sessions',
          '#384b72',
          'DEV SESSIONS',
        ],
      };
      for (const row of document.querySelectorAll(
        'ytd-playlist-video-renderer',
      )) {
        const link = row.querySelector('a#video-title');
        const [title, channel, color, text] =
          samples[new URL(link.href).searchParams.get('v')];
        link.textContent = title;
        row.querySelector('ytd-channel-name').textContent = channel;
        const thumb = row.querySelector('.thumb');
        thumb.style.cssText += `;display:flex;align-items:end;padding:16px;color:white;font-weight:bold;font-size:12px;letter-spacing:2px;background:linear-gradient(135deg,${color},#182022);`;
        thumb.textContent = text;
      }
      const continuation = document.querySelector(
        'ytd-continuation-item-renderer',
      );
      continuation.textContent = '';
      continuation.style.display = 'block';
      document.querySelector('#playlist').append(continuation);
      document.dispatchEvent(new Event('yt-navigate-finish'));
    });
    await page.locator('.wlp-select').first().check();
    await page.evaluate(() => document.activeElement.blur());
    await page.screenshot({
      path: path.join(images, 'playlist.png'),
      clip: { x: 0, y: 0, width: 1280, height: target.playlist },
    });
    await page.locator('[data-action=tools]').click();
    await page.waitForFunction(
      () => document.querySelector('#wlp-tools').getAnimations().length === 0,
    );
    await page.locator('#wlp-channel').selectOption('Workshop');
    await page.evaluate(() => document.activeElement.blur());
    await page.screenshot({
      path: path.join(images, 'cleanup.png'),
      clip: { x: 0, y: 0, width: 1280, height: target.cleanup },
    });
  } finally {
    await context.close();
    await fs.rm(profile, { recursive: true, force: true });
  }
}

async function icon() {
  const out = path.join(root, 'docs/store');
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 128, height: 128 },
      deviceScaleFactor: 1,
    });
    await page.setContent(
      '<style>html,body{margin:0;background:transparent}</style>' +
        (await fs.readFile(path.join(out, 'icon.svg'), 'utf8')),
    );
    await page.screenshot({
      path: path.join(out, 'icon-128.png'),
      omitBackground: true,
    });
    const png = await fs.readFile(path.join(out, 'icon-128.png'));
    const header = Buffer.alloc(22);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(1, 4);
    header[6] = 128;
    header[7] = 128;
    header.writeUInt16LE(1, 10);
    header.writeUInt16LE(32, 12);
    header.writeUInt32LE(png.length, 14);
    header.writeUInt32LE(22, 18);
    await fs.writeFile(
      path.join(out, 'watchlater-plus.ico'),
      Buffer.concat([header, png]),
    );
  } finally {
    await browser.close();
  }
}

(async () => {
  const fixture = await fs.readFile(
    path.join(root, 'test/fixtures/youtube.html'),
    'utf8',
  );
  await screenshot(
    { dir: 'docs/images', height: 1100, playlist: 630, cleanup: 850 },
    fixture,
  );
  await screenshot(
    { dir: 'docs/store', height: 800, playlist: 800, cleanup: 800 },
    fixture,
  );
  await icon();
  console.log('Wrote docs/images, docs/store screenshots and the icon.');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
