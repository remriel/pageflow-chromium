import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {runExtension} from './browser.mjs';
import {grid,link,pager,doc,response} from './fixtures.mjs';

let b,requests,handle;
const first = doc('<main>'+grid(1)+pager(1,2)+'</main>');
before(async () => {
  b = await runExtension((req,res) => {
    requests.push({path:req.url,method:req.method});
    if (req.url === '/list') return response(res,first);
    handle(req,res);
  });
});
after(async () => {await b.stop(); assert.deepEqual(b.errors,[]);});
async function prepare(handler) {
  requests = [];
  handle = handler;
  await b.open('/list','ready');
  return b.page.evaluate(() => document.documentElement.outerHTML);
}
const paths = () => requests.map(r=>r.path);
const scenarios = [
  ['server error',(_,res) => response(res,'Oops',503),'error'],
  ['rate limit',(_,res) => response(res,'Wait',429),'error'],
  ['authentication error',(_,res) => response(res,'Login',401),'error'],
  ['non-HTML response',(_,res) => response(res,'{}',200,'application/json'),'error'],
  ['download',(_,res) => {res.setHeader('Content-Disposition','attachment'); response(res,doc(grid(2)));},'error'],
  ['redirect to another page',(_,res) => {res.writeHead(302,{Location:'/redirected'});res.end();},'error'],
  ['page with meta refresh',(_,res) => response(res,doc(grid(2),'<meta http-equiv="refresh" content="0; url=/bad">')),'stopped'],
  ['sign-in response',(_,res) => response(res,doc('<form><input type="password"></form>'+grid(2))),'stopped'],
  ['cross-origin base URL',(_,res) => response(res,doc(grid(2),'<base href="https://example.net/">')),'stopped'],
  ['duplicate content',(_,res) => response(res,first),'stopped'],
  ['unrelated page layout',(_,res) => response(res,doc('<main><h1>Different page</h1><p>More</p></main>')),'stopped'],
  ['empty listing',(_,res) => response(res,doc('<main><div class="results" id="results"></div></main>')),'stopped'],
  ['wrong type of result',(_,res) => response(res,doc(grid(2,3,'div'))),'stopped'],
  ['oversized response',(_,res) => response(res,'x'.repeat(5242881)),'error']
];
for (const [name,handler,stop] of scenarios) {
  test('leaves the original page alone on ' + name,async () => {
    const before = await prepare(handler);
    await b.page.mouse.wheel(0,1500);
    const state = await b.until(s=>s.state===stop);
    assert.equal(state.added,0);
    await b.page.mouse.wheel(0,-200);
    await b.page.waitForTimeout(50);
    await b.page.mouse.wheel(0,500);
    await b.page.waitForTimeout(125);
    assert.equal(await b.page.evaluate(()=>document.documentElement.outerHTML),before);
    assert.deepEqual(paths(),['/list','/list?page=2']);
    assert.ok(requests.every(r=>r.method==='GET'));
  });
}
test('only static, newly built results are inserted and links use the fetched base',async () => {
  const markup = '<main><div id="results" class="results"><article id="results" class="hit" style="position:fixed" onclick="window.warned=true">' +
    '<h2><a href="details/4#info" target="_blank" name="pageflow" onmouseover="window.warned=true">Read item</a></h2>' +
    '<a href="javascript:window.warned=true">Unsafe</a><img data-src="media/pic.png" onerror="window.warned=true" loading="eager">' +
    '<script>window.warned=true</script><style>body{display:none}</style><iframe src="/unwanted"></iframe>' +
    '<form method=post action="/bad"><input><button>Next</button></form><custom-test>Words</custom-test>' +
    '<svg onload="window.warned=true"><script>window.warned=true</script></svg>' +
    '<video src="/badvideo"></video></article></div></main>';
  await prepare((req,res) => {
    if (req.url.endsWith('.png')) return response(res,'',204,'image/png');
    response(res,doc(markup,'<base href="/nested/"><link rel=stylesheet href="/badcss"><script src="/unwanted.js"></script>'));
  });
  await b.page.evaluate(() => customElements.define('custom-test',class extends HTMLElement{ connectedCallback(){window.warned=true;} }));
  await b.page.mouse.wheel(0,1100);
  await b.until(s=>s.state==='end');
  const copy = b.page.locator('article').last();
  assert.equal(await copy.locator('h2 a').getAttribute('href'),b.url+'/nested/details/4#info');
  assert.equal(await copy.locator('a').last().getAttribute('href'),null);
  assert.equal(await copy.locator('img').getAttribute('src'),b.url+'/nested/media/pic.png');
  assert.equal(await copy.locator('img').getAttribute('loading'),'lazy');
  assert.match(await copy.locator('h2 a').getAttribute('rel'),/noopener/);
  assert.equal(await copy.locator('[id],[style],[onclick],[onerror],[onmouseover],[name],form,input,button,svg,video,script,iframe,style,custom-test').count(),0);
  assert.equal(await copy.getAttribute('id'),null);
  assert.equal(await copy.getAttribute('style'),null);
  assert.equal(await copy.getAttribute('onclick'),null);
  assert.equal(await b.page.evaluate(()=>!!window.warned),false);
  assert.equal(await b.page.locator('#results').count(),1);
  assert.ok(!paths().some(p=>/bad|unwanted/.test(p)),JSON.stringify(paths()));
});
test('a site route change cancels pending work',async () => {
  await prepare((_,res)=>setTimeout(()=>response(res,doc(grid(2))),340));
  await b.message('load');
  await b.until(s=>s.busy);
  await b.page.evaluate(() => {
    history.pushState(null,'','/different');
    document.querySelector('main').innerHTML='<h1>Other content</h1>';
  });
  await b.page.waitForTimeout(660);
  assert.equal(await b.page.locator('main').innerHTML(),'<h1>Other content</h1>');
  assert.equal((await b.message()).pages,0);
});
test('a live results replacement during a response prevents a stale append',async () => {
  await prepare((_,res)=>setTimeout(()=>response(res,doc(grid(2))),230));
  await b.message('load');
  await b.page.evaluate(() => {
    document.querySelector('#results').textContent='No matching products';
    document.querySelector('nav').remove();
  });
  await b.page.waitForTimeout(480);
  assert.equal(await b.page.locator('#results').textContent(),'No matching products');
  assert.equal((await b.message()).pages,0);
});
test('disabling during a request cancels it and the original DOM survives',async () => {
  const before = await prepare((_,res)=>setTimeout(()=>response(res,doc(grid(2))),270));
  await b.message('load');
  await b.admin.evaluate(()=>chrome.storage.local.set({enabled:false}));
  await b.until(s=>s.state==='off');
  await b.page.waitForTimeout(460);
  assert.equal(await b.page.evaluate(()=>document.documentElement.outerHTML),before);
  await b.admin.evaluate(()=>chrome.storage.local.remove('enabled'));
  await b.until(s=>s.state==='ready');
});
test('one in-flight request despite rapid repeated triggers',async () => {
  await prepare((_,res)=>setTimeout(()=>response(res,doc(grid(2))),220));
  await Promise.all(Array.from({length:9},()=>b.message('load')));
  await b.until(s=>s.state==='end');
  assert.deepEqual(paths(),['/list','/list?page=2']);
});
test('a failed page loads only on explicit retry',async () => {
  await prepare((_,res)=>requests.length===2 ? response(res,'Failed',500) : response(res,doc(grid(2))));
  await b.message('load');
  await b.until(s=>s.state==='error');
  await b.message('load');
  await b.until(s=>s.state==='end');
  assert.equal((await b.message()).pages,1);
  assert.deepEqual(paths(),['/list','/list?page=2','/list?page=2']);
});
test('restoring preserves original nodes, input values and site event handlers',async () => {
  await prepare((_,res)=>response(res,doc(grid(2))));
  await b.page.evaluate(() => {
    const input=document.createElement('input');
    input.value='in progress';
    document.body.append(input);
    window.saved=document.querySelector('.hit');
    window.saved.addEventListener('click',()=>window.kept=true);
  });
  await b.message('load');
  await b.until(s=>s.state==='end');
  await b.message('restore');
  await b.page.locator('.hit').first().click({position:{x:12,y:100}});
  assert.equal(await b.page.locator('input').inputValue(),'in progress');
  assert.equal(await b.page.evaluate(()=>window.kept && window.saved===document.querySelector('.hit')),true);
  assert.equal(await b.page.locator('.hit').count(),3);
  assert.equal((await b.message()).state,'restored');
});
test('disabled original pager prevents a request even after initial detection',async () => {
  await prepare((_,res)=>response(res,doc(grid(2))));
  await b.page.locator('a[rel=next]').evaluate(el=>el.setAttribute('aria-disabled','true'));
  await b.page.mouse.wheel(0,1000);
  await b.page.waitForTimeout(560);
  assert.deepEqual(paths(),['/list']);
  assert.equal((await b.message()).added,0);
});
