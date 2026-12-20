import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runExtension } from './browser.mjs';

test('loads a real MV3 extension, follows Next once and keeps the last page quiet', async () => {
  const requests = [];
  const browser = await runExtension((req, res) => {
    requests.push(req.url);
    res.setHeader('Content-Type','text/html');
    const n = req.url.includes('page=2') ? 2 : 1;
    res.end('<!doctype html><title>Index</title><style>article{height:420px}</style>' +
      '<main><div class="results"><article>First ' + n + '</article><article>Second ' + n +
      '</article></div>' + (n === 1 ? '<a rel="next" href="?page=2">Next</a>' : '') + '</main>');
  });
  try {
    const {page, message, until, open, screenshot} = browser;
    const start = await open('/');
    console.log('Chromium', browser.context.browser().version(), start);
    assert.equal(start.state,'ready');
    await screenshot('ready');
    await page.mouse.wheel(0,1200);
    const finished = await until(s => s.state === 'end');
    assert.equal(finished.added,2);
    await page.mouse.wheel(0,1500);
    await page.waitForTimeout(550);
    await screenshot('end');
    assert.deepEqual(await page.locator('article').allTextContents(),['First 1','Second 1','First 2','Second 2']);
    assert.equal(requests.filter(x => x.includes('page=')).length,1);
    assert.equal((await message('restore')).state,'restored');
    assert.equal(await page.locator('article').count(),2);
    assert.equal((await message('resume')).state,'ready');
    assert.deepEqual(browser.errors, []);
  } finally {
    await browser.stop();
  }
});
