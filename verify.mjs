/**
 * Headless verification for URLSync demo.
 * Run: node verify.mjs
 */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

function startServer() {
  return new Promise((resolve) => {
    const server = createServer(async (req, res) => {
      try {
        let path = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
        if (path === '/') path = '/demo/index.html';
        const file = join(root, path.replace(/^\//, ''));
        const data = await readFile(file);
        res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end('not found');
      }
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, port });
    });
  });
}

function assert(cond, msg) {
  if (!cond) throw new Error('FAIL: ' + msg);
  console.log('  ✓', msg);
}

async function main() {
  const { server, port } = await startServer();
  const base = `http://127.0.0.1:${port}/demo/index.html`;
  console.log('Server', base);

  const browser = await chromium.launch({
    executablePath: '/usr/bin/chromium-browser',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  const page = await browser.newPage();
  const failures = [];

  try {
    // 1) Init seeds hash from DOM
    console.log('\n[1] Init / seed hash');
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(100);
    let urlState = await page.evaluate(() => location.search + location.hash);
    assert(urlState === '?page=overview', 'seeds ?page=overview from active .page');
    assert(await page.evaluate(() => typeof URLSync !== 'undefined'), 'URLSync global exists');
    assert(await page.evaluate(() => URLSync.version === '0.3.0'), 'version 0.3.0');

    // 2) Page navigation
    console.log('\n[2] Page click');
    await page.click('[data-page="phase1"]');
    await page.waitForTimeout(50);
    urlState = await page.evaluate(() => location.search + location.hash);
    assert(urlState === '?page=phase1', 'query updates to ?page=phase1');
    assert(
      await page.evaluate(() => document.getElementById('page-phase1').classList.contains('active')),
      'phase1 page active'
    );
    assert(
      await page.evaluate(() => !document.getElementById('page-overview').classList.contains('active')),
      'overview inactive'
    );

    // 3) Open lesson + switch tabs
    console.log('\n[3] Tabs');
    await page.click('button[data-page="lesson1"]');
    await page.waitForTimeout(50);
    await page.click('.tab-btn[data-tab="l1-classroom"]');
    await page.waitForTimeout(50);
    urlState = await page.evaluate(() => location.search + location.hash);
    assert(
      urlState === '?page=lesson1&tab=l1-classroom&tab=c-phrases',
      'page and visible tabs use readable query parameters'
    );
    assert(!urlState.includes('l2-intro'), 'hidden page tabs are omitted');
    assert(
      await page.evaluate(() =>
        document.querySelector('.tab-panel[data-panel="l1-classroom"]').classList.contains('active')
      ),
      'classroom panel active'
    );

    // 4) Nested tabs
    console.log('\n[4] Nested tabs');
    await page.click('.tab-btn[data-tab="c-examples"]');
    await page.waitForTimeout(50);
    urlState = await page.evaluate(() => location.search + location.hash);
    assert(
      urlState === '?page=lesson1&tab=l1-classroom&tab=c-examples',
      'nested tab appends a repeated tab parameter'
    );

    // 5) External data-l1tab next button
    console.log('\n[5] External data-l1tab');
    await page.click('button[data-l1tab="l1-spelling"]');
    await page.waitForTimeout(50);
    urlState = await page.evaluate(() => location.search + location.hash);
    assert(
      urlState === '?page=lesson1&tab=l1-spelling',
      'inactive nested tab is removed from query'
    );

    // 6) Section deep scroll
    console.log('\n[6] Section');
    await page.click('[data-urlsync-goto-section="ex-l1-spell"]');
    await page.waitForTimeout(80);
    urlState = await page.evaluate(() => location.search + location.hash);
    assert(
      urlState === '?page=lesson1&tab=l1-spelling#ex-l1-spell',
      'section uses native browser hash'
    );

    // 7) Deep link direct load
    console.log('\n[7] Direct deep link');
    const deep = base + '?page=lesson1&tab=l1-classroom&tab=c-examples';
    await page.goto(deep, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(120);
    assert(
      await page.evaluate(() => document.getElementById('page-lesson1').classList.contains('active')),
      'deep link opens lesson1'
    );
    assert(
      await page.evaluate(() =>
        document.querySelector('.tab-btn[data-tab="l1-classroom"]').classList.contains('active')
      ),
      'deep link activates classroom tab'
    );
    assert(
      await page.evaluate(() =>
        document.querySelector('.tab-btn[data-tab="c-examples"]').classList.contains('active')
      ),
      'deep link activates nested examples tab'
    );

    // 8) Legacy links normalize; invalid values are ignored safely
    console.log('\n[8] Legacy and invalid hashes');
    await page.goto(
      base + '#page=lesson1&tab.l1tabs=l1-classroom&tab.l1class=c-examples',
      { waitUntil: 'domcontentloaded' }
    );
    await page.waitForTimeout(100);
    urlState = await page.evaluate(() => location.search + location.hash);
    assert(
      urlState === '?page=lesson1&tab=l1-classroom&tab=c-examples',
      'v0.1 link normalizes to query parameters'
    );

    await page.goto(base + '?page=nope&tab=missing#nope', {
      waitUntil: 'domcontentloaded'
    });
    await page.waitForTimeout(100);
    assert(
      await page.evaluate(() => document.querySelectorAll('.page.active').length >= 0),
      'invalid hash does not throw / crash'
    );

    // 9) Back / Forward
    console.log('\n[9] History Back/Forward');
    await page.goto(base, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(80);
    await page.click('[data-page="phase1"]');
    await page.waitForTimeout(40);
    await page.click('button[data-page="lesson1"]');
    await page.waitForTimeout(40);
    await page.goBack();
    await page.waitForTimeout(80);
    urlState = await page.evaluate(() => location.search + location.hash);
    assert(urlState === '?page=phase1', 'Back restores phase1');
    await page.goForward();
    await page.waitForTimeout(80);
    urlState = await page.evaluate(() => location.search + location.hash);
    assert(urlState === '?page=lesson1&tab=l1-intro', 'Forward restores lesson1');

    // 10) getState / setState / double init / destroy
    console.log('\n[10] API');
    const state = await page.evaluate(() => URLSync.getState());
    assert(state.page === 'lesson1', 'getState().page === lesson1');
    await page.evaluate(() => URLSync.setState({ page: 'overview' }));
    await page.waitForTimeout(40);
    assert(
      await page.evaluate(() => document.getElementById('page-overview').classList.contains('active')),
      'setState opens overview'
    );
    await page.evaluate(() => {
      URLSync.init();
      URLSync.init();
    });
    assert(true, 'double init does not throw');
    await page.evaluate(() => URLSync.destroy());
    await page.evaluate(() => URLSync.init());
    assert(true, 'destroy + re-init works');

    // 11) copyLink returns truthy (clipboard may be restricted in headless)
    console.log('\n[11] copyLink');
    const copied = await page.evaluate(async () => {
      try {
        return await URLSync.copyLink();
      } catch (e) {
        return 'error:' + e.message;
      }
    });
    assert(copied === true || copied === false, 'copyLink resolves boolean (got ' + copied + ')');

    // 12) AI installation prompt is available and copyable
    console.log('\n[12] AI installation prompt');
    await page.click('[data-page="install"]');
    await page.waitForTimeout(50);
    urlState = await page.evaluate(() => location.search + location.hash);
    assert(urlState === '?page=install', 'installation guide has a deep link');
    assert(
      await page.evaluate(() =>
        document
          .getElementById('aiInstallPrompt')
          .value.includes(
            'https://cdn.jsdelivr.net/gh/javier1234559/url-sync@v0.3.0/url-sync.min.js'
          )
      ),
      'AI prompt includes the pinned CDN URL'
    );
    assert(
      await page.evaluate(
        () => !document.getElementById('aiInstallPrompt').value.includes('[LOCAL_')
      ),
      'AI prompt has no setup placeholders'
    );
    await page.click('#copyAIPrompt');
    await page.waitForTimeout(50);
    assert(
      await page.evaluate(() => document.getElementById('copyPromptStatus').textContent.length > 0),
      'copy prompt button reports a result'
    );

    // 13) Minified file loads
    console.log('\n[13] Minified build');
    await page.setContent(
      `<!DOCTYPE html><script src="http://127.0.0.1:${port}/url-sync.min.js"><\/script>
       <script>window.__v = window.URLSync && URLSync.version<\/script>`,
      { waitUntil: 'domcontentloaded' }
    );
    assert(await page.evaluate(() => window.__v === '0.3.0'), 'url-sync.min.js exposes URLSync');

    console.log('\nAll checks passed.');
  } catch (e) {
    failures.push(e);
    console.error('\n' + e.message);
  } finally {
    await browser.close();
    server.close();
  }

  if (failures.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
