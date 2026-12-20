import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {runExtension} from './browser.mjs';
import {grid, link, doc, response, observe} from './fixtures.mjs';

let browser, body, head, requests;
before(async () => {
  browser = await runExtension((req,res) => {
    requests.push(req.url);
    response(res, doc(body, head + observe));
  });
});
after(async () => { await browser.stop(); assert.deepEqual(browser.errors, []); });

async function unchanged(rest, path = '/list?page=3', header = '') {
  const {page,open,message} = browser;
  requests = [];
  head = header;
  body = '<main>' + grid(3) + rest + '<button id="normal">Ordinary control</button></main>';
  const status = await open(path);
  assert.equal(status.canLoad, false, JSON.stringify(status));
  assert.notEqual(status.state, 'ready');
  const originalURL = page.url();
  await page.mouse.wheel(0,1500);
  await page.keyboard.press('End');
  await page.waitForTimeout(115);
  const observed = await page.evaluate(() => ({
    identical: window.original === document.documentElement.outerHTML,
    changes: window.records, clicks:window.presses, styleTags:document.querySelectorAll('style').length
  }));
  assert.deepEqual(observed, {identical:true, changes:[], clicks:0, styleTags:1});
  assert.equal(page.url(),originalURL);
  assert.deepEqual(requests,[path]);
  assert.equal((await message()).pages,0);
  await page.locator('#normal').click();
  assert.equal(await page.evaluate(() => window.events),1);
}

const cases = [
  ['no pagination at all', ''],
  ['only Back and a disabled Next', '<nav class="pagination"><a rel="prev" href="?page=2">Previous</a><a aria-disabled="true" href="?page=4">Next</a></nav>'],
  ['a numbered last page', '<nav class="pager"><a href="?page=1">1</a><a href="?page=2">2</a><b aria-current="page">3</b></nav>'],
  ['self references and hash navigation', '<nav class="pager"><a href="?page=3#here">Next</a><a href="#more">Next page</a></nav>'],
  ['aria-disabled parent', '<ul class="pagination"><li aria-disabled="true"><a href="?page=4">Next</a></li></ul>'],
  ['broken href', '<a rel="next" href="http://[">Next</a>'],
  ['external destination', '<a rel=next href="https://example.org/list?page=4">Next</a>'],
  ['JavaScript and empty links', '<a href="javascript:window.presses++">Next</a><a href="">Next</a>'],
  ['Next in a form', '<form><input><button>Next</button><button>Load more</button><a href="?page=4">Next</a></form>'],
  ['checkout stepper', '<div class="checkout"><a href="?page=4" rel="next">Next</a><button>Show more</button></div>'],
  ['plain Next button and Next step', '<button onclick="window.events++">Next</button><a href="?page=4">Next step</a>'],
  ['article navigation', '<a rel="next" href="/a-different-story">Next article</a>'],
  ['rel next to a different story', '<link rel="next" href="/another-article"><a href="/second-article" rel="next">Next</a>'],
  ['image slider', '<div class="swiper-container"><a href="?page=4" aria-label="Next">›</a></div>'],
  ['calendar and slideshow', '<div class="calendar"><a href="?page=4" rel="next">Next</a></div><div class="carousel"><button>Load more</button></div>'],
  ['link inside a card', '<article><a href="?page=4">Next</a></article>'],
  ['hidden pagination', '<nav hidden class="pager"><a href="?page=4">Next</a></nav><a style="display:none" rel="next" href="?page=4">Next</a>'],
  ['previous link with misleading text', '<a rel="prev" href="?page=4">Next</a><a href="?page=2">Next</a>'],
  ['links that skip page numbers', '<nav class="pager"><a href="?page=6">6</a><a href="?page=5" rel="next">Next</a></nav>'],
  ['unrelated numbers in the body', '<div><a href="?page=4">4</a><a href="?page=5">5</a></div>'],
  ['ambiguous equal next links', '<a href="?page=4&group=a">Next</a><a href="?page=4&group=b">Next</a>'],
  ['link download and inline handler', '<a download href="?page=4">Next</a><a href="?page=4" onclick="return false">Next</a>'],
  ['logout or delete actions', '<a href="?page=4&action=delete" rel="next">Next</a><a href="?page=4&logout=1">Next</a>'],
  ['disabled native buttons', '<button disabled>Load more</button><button aria-expanded="false">Show more</button>'],
  ['unrelated show more controls', '<button type="button">Show more information</button><button aria-controls="bio">Show more</button>'],
  ['protected checkout route', link(4), '/checkout?page=3'],
  ['search parameters without a page signal', '<a href="?tag=green">Next</a>', '/list'],
  ['a pager changing only the filter', '<nav class="pager"><a href="?color=blue">Next</a></nav>', '/list'],
  ['stale head link with a visibly disabled next', '<nav class="pager"><span aria-disabled="true">Next</span></nav>', '/list?page=3', '<link rel="next" href="?page=4">'],
  ['a last page with stale rel next pointing back', '', '/list?page=3', '<link rel="next" href="?page=2">']
];
for (const [title,...args] of cases) test('no changes or extra requests on ' + title, () => unchanged(...args));

test('no results list means no request even with a next link', async () => {
  head = observe;
  body = '<main><h1>Single page</h1><p>A short paragraph</p>' + link(2) + '</main>';
  requests = [];
  const s = await browser.open('/single');
  assert.equal(s.state, 'uncertain');
  await browser.page.mouse.wheel(0, 900);
  await browser.page.waitForTimeout(180);
  assert.deepEqual(requests,['/single']);
  assert.deepEqual(await browser.page.evaluate(() => window.records), []);
  await browser.screenshot('unmatched');
});
test('regular one-page site stays unmodified through an active scroll and a popup recheck', async () => {
  await unchanged('');
  await browser.message('rescan');
  await browser.page.waitForTimeout(650);
  assert.deepEqual(await browser.page.evaluate(() => window.records),[]);
  assert.equal(requests.length,1);
  await browser.screenshot('idle');
});
