import {test,before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {runExtension} from './browser.mjs';
import {grid,pager,doc,response} from './fixtures.mjs';

let b,requests;
before(async () => {
  b = await runExtension((req,res) => {
    requests.push(req.url);
    const page = req.url.includes('page=2') ? 2 : 1;
    if (req.url.startsWith('/button')) {
      return response(res,doc('<main>'+grid(1)+'<button type="button" id="more">Load more results</button></main>' +
        '<script>window.presses=0;document.querySelector("#more").addEventListener("click",function(){window.presses++;' +
        'const el=document.createElement("article");el.className="hit";el.innerHTML="<h2><a href=/extra>Extra</a></h2>";' +
        'document.querySelector("#results").append(el);this.remove();});</script>'));
    }
    response(res,doc('<main>'+grid(page)+pager(page,2)+'</main>'));
  });
});
beforeEach(async () => {
  await b.admin.evaluate(()=>chrome.storage.local.clear());
  requests = [];
});
after(async () => { await b.stop(); assert.deepEqual(b.errors,[]); });
async function showPopup() {
  await b.admin.reload();
  await b.admin.waitForFunction(()=>!document.querySelector('#enabled').disabled);
  assert.equal(await b.admin.locator('#host').textContent(),'127.0.0.1');
}
async function press(selector) {
  await b.admin.locator(selector).click({timeout:2500});
}
test('site switch persists across reloads and keeps the page unchanged when off',async () => {
  await b.open('/switch','ready');
  await showPopup();
  await press('#site');
  const paused = await b.until(s=>s.state==='off');
  assert.equal(paused.siteEnabled,false);
  assert.equal(paused.enabled,true);
  await b.page.reload();
  await b.until(s=>s.state==='off');
  await b.page.mouse.wheel(0,1500);
  await b.page.waitForTimeout(200);
  assert.deepEqual(requests,['/switch','/switch']);
  await showPopup();
  await press('#site');
  await b.until(s=>s.state==='ready');
  assert.deepEqual(await b.admin.evaluate(()=>chrome.storage.local.get()),{});
});
test('master switch overrides the page and does not forget site preferences',async () => {
  await b.open('/master','ready');
  await showPopup();
  await press('#site');
  await b.until(s=>!s.siteEnabled);
  await press('#enabled');
  await b.until(s=>!s.enabled);
  await press('#enabled');
  const resumed = await b.until(s=>s.enabled);
  assert.equal(resumed.siteEnabled,false);
  assert.deepEqual(await b.admin.evaluate(()=>chrome.storage.local.get()),{'site:127.0.0.1':false});
});
test('popup can load, undo, pause and resume the current tab',async () => {
  await b.open('/manual','ready');
  await showPopup();
  await press('#primary');
  await b.until(s=>s.state==='end');
  assert.equal(await b.page.locator('article').count(),6);
  await press('#restore');
  await b.until(s=>s.state==='restored');
  assert.equal(await b.page.locator('article').count(),3);
  await b.page.mouse.wheel(0,1400);
  await b.page.waitForTimeout(200);
  assert.equal(requests.length,2);
  await press('#primary');
  await b.until(s=>s.state==='ready');
});
test('native load button requires site opt-in, then stops after one addition',async () => {
  await b.open('/button','permission');
  await b.page.mouse.wheel(0,1400);
  await b.page.waitForTimeout(160);
  assert.equal(await b.page.evaluate(()=>window.presses),0);
  await b.screenshot('permission');
  await press('#buttons');
  await b.until(s=>s.state==='ready' && s.allowButtons);
  await b.page.mouse.wheel(0,-700);
  await b.page.waitForTimeout(120);
  await b.page.mouse.wheel(0,950);
  const finish=await b.until(s=>s.nativePages===1 && !s.busy);
  assert.equal(finish.added,0);
  await b.page.waitForTimeout(660);
  await b.page.mouse.wheel(0,900);
  assert.equal(await b.page.evaluate(()=>window.presses),1);
  assert.equal(await b.page.locator('article').count(),4);
  assert.equal((await b.message()).canLoad,false);
  assert.deepEqual(requests,['/button']);
});
test('opting in cannot submit a form',async () => {
  await b.open('/form','ready');
  await b.admin.evaluate(()=>chrome.storage.local.set({'buttons:127.0.0.1':true}));
  await b.page.evaluate(()=>{
    document.querySelector('nav').remove();
    const form = document.createElement('form');
    form.innerHTML='<button>Load more</button>';
    form.onsubmit=e=>{e.preventDefault();window.pressed=true;};
    document.querySelector('main').append(form);
  });
  await b.until(s=>s.state==='idle');
  await b.page.mouse.wheel(0,1300);
  await b.page.waitForTimeout(170);
  assert.equal(await b.page.evaluate(()=>!!window.pressed),false);
  assert.deepEqual(requests,['/form']);
});
