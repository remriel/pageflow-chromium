import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import {runExtension} from './browser.mjs';
import {grid, link, pager, doc, response} from './fixtures.mjs';

let browser, render, requests;
before(async () => {
  browser = await runExtension((req,res) => {
    requests.push(req.url);
    response(res, render(new URL(req.url, 'http://example.test'), requests.length));
  });
});
after(async () => { await browser.stop(); assert.deepEqual(browser.errors, []); });
async function turn(path, fn, selector, total = 6) {
  const {page,open,until,message} = browser;
  requests = [];
  render = fn;
  const s = await open(path);
  assert.equal(s.state, 'ready', JSON.stringify(s));
  assert.equal(requests.length,1);
  const url = page.url();
  const original = await page.evaluate(() => {
    window.saved = document.querySelector('main') || document.body;
    window.originalAnchors = [...document.querySelectorAll('a')];
    return window.originalAnchors.map(a => a.href);
  });
  await page.mouse.wheel(0, 1420);
  const done = await until(s => s.state !== 'loading' && s.state !== 'ready', 2400);
  assert.equal(done.state,'end',JSON.stringify(requests));
  assert.equal(await page.locator(selector).count(),total);
  assert.equal(page.url(),url);
  assert.equal(requests.length,2,JSON.stringify(requests));
  assert.deepEqual(await page.evaluate(() => window.originalAnchors.filter(a => a.isConnected).map(a => a.href)),original);
  assert.equal(await page.evaluate(() => window.saved === (document.querySelector('main') || document.body)),true);
  assert.equal((await message()).pages,1);
}
for (const [name,path,next,nextPath] of [
  ['a plain text Next link','/posts',link(2,'?page=','','Next ›'),'/posts?page=2'],
  ['rel next with a visually hidden label','/search?term=alpha',link(2,'?term=alpha&page=','rel=next','→'),'/search?term=alpha&page=2'],
  ['a translated Next label','/music',link(2,'?p=','','Siguiente »'),'/music?p=2'],
  ['Japanese pagination','/events',link(2,'?page=','','次へ'),'/events?page=2'],
  ['a path-based pager','/cat/',link(2,'/cat/page/','','Next'),'/cat/page/2'],
  ['an offset','/browse?start=10',link(20,'?start=','','Next page'),'/browse?start=20'],
  ['cursor navigation','/stream',link('xyz','?after=','','Older posts'),'/stream?after=xyz'],
  ['icon-only pagination','/index','<nav class="pagination">'+link(2,'?pg=','','›')+'</nav>','/index?pg=2'],
  ['aria-label and svg','/results',link(2,'?page=','aria-label="Next page"','<svg width=10 height=12></svg>'),'/results?page=2'],
  ['numbered navigation','/products','<nav class="pager"><b aria-current="page">1</b>'+link(2,'?page=','','2')+link(3,'?page=','','3')+'</nav>','/products?page=2'],
  ['a numeric current marker without a class','/topics','<div><strong>1</strong>'+link(2,'?page=','','2')+'</div>','/topics?page=2'],
  ['a next link in a pagination list','/blog','<ul class="pager"><li class="next">'+link(2,'?page=','','Next')+'</li></ul>','/blog?page=2'],
  ['a matching top and bottom link','/threads',link(2)+link(2),'/threads?page=2'],
  ['a load-more link','/stories',link(2,'?page=','','Load more results'),'/stories?page=2'],
  ['a non-first page','/more?page=6',link(7),'/more?page=7']
]) {
  test('follows ' + name, async () => {
    await turn(path, (_,n) => doc('<main>' + grid(n) + (n === 1 ? next : '') + '</main>'),'.hit');
    assert.equal(requests[1],nextPath);
  });
}
test('head rel=next works without a visible pager', () => turn('/head',(_,n) =>
  doc('<main>'+grid(n)+'</main>', n === 1 ? '<link rel="next" href="?page=2">' : ''),'.hit'));
test('preserves direct list children, ignores sidebar links and handles a one-item last page', () =>
  turn('/items',(_,n) => doc('<aside><a href="?page=5">Next</a></aside><main><ul>' +
      (n === 1 ? '<li>One</li><li>Two</li>' : '<li>Three</li>') + '</ul>' + pager(n,2) + '</main>'),'main ul > li',3));
test('keeps a table intact and does not copy heading rows', () => turn('/table',(_,n) =>
  doc('<main><table><thead><tr><th>Results</th></tr></thead><tbody><tr><td>' + n + 'a</td></tr><tr><td>' + n +
    'b</td></tr></tbody></table>' + pager(n,2) + '</main>'),'tbody > tr',4));
test('handles a grid of divs', () => turn('/divs',(_,n) => doc('<main>'+grid(n,3,'div') + pager(n,2) + '</main>'),'.results > div'));
test('supports a short page without eager background work', () => turn('/short',(_,n) =>
  doc('<main><div class="results"><div>short ' + n + 'a</div><div>short ' + n + 'b</div></div>' + pager(n,2)+'</main>'),'.results > div',4));

test('can continue to the third page, ignores overlapping results and stops on a cycle', async () => {
  requests = [];
  render = (_,n) => doc('<main>' + (n === 2 ? grid(n).replace(/2-0/g,'1-2') : grid(n)) +
    (n === 3 ? link(1) : pager(n,3)) + '</main>');
  await browser.open('/long','ready');
  await browser.page.mouse.wheel(0,1300);
  const one = await browser.until(s => s.pages === 1);
  assert.equal(one.added,2);
  assert.equal(one.state,'ready');
  await browser.page.waitForTimeout(550);
  await browser.page.mouse.wheel(0,1700);
  const two = await browser.until(s => s.pages === 2);
  assert.equal(two.added,5);
  assert.equal(two.state,'end');
  await browser.page.waitForTimeout(600);
  await browser.page.mouse.wheel(0,1800);
  await browser.page.waitForTimeout(150);
  assert.deepEqual(requests, ['/long','/long?page=2','/long?page=3']);
});
test('handles a nested scroller', async () => {
  requests = [];
  render = (_,n) => doc('<main style="overflow-y:auto;height:410px;">' + grid(n) + pager(n,2) + '</main>');
  await browser.open('/inside','ready');
  await browser.page.mouse.move(260,220);
  await browser.page.mouse.wheel(0,850);
  await browser.until(s => s.pages === 1);
  assert.equal(await browser.page.locator('.hit').count(),6);
  assert.equal(await browser.page.evaluate(() => window.scrollY),0);
});
test('a delayed link activates the extension with no site changes by Pageflow', async () => {
  requests = [];
  render = (_,n) => doc('<main>'+grid(n)+'</main>');
  await browser.open('/late','idle');
  await browser.page.locator('main').evaluate((el,html) => el.insertAdjacentHTML('beforeend',html),pager(1,2));
  await browser.until(s => s.state === 'ready');
  assert.equal(requests.length,1);
  await browser.page.mouse.wheel(0,900);
  await browser.until(s => s.pages === 1);
});
test('never loads distant results until near the list end', async () => {
  requests = [];
  render = (_,n) => doc('<main>'+grid(n,9) + pager(n,2) + '</main>');
  await browser.open('/distance','ready');
  await browser.page.mouse.wheel(0,380);
  await browser.page.waitForTimeout(240);
  assert.deepEqual(requests,['/distance']);
  await browser.page.mouse.wheel(0,3500);
  await browser.until(s => s.pages === 1);
});
