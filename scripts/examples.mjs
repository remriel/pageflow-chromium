// Optional public, read-only compatibility checks. Keep out of the offline suite.
import {runExtension} from '../tests/browser.mjs';
const b = await runExtension((_, res) => res.end());
const {page, message} = b;
const sites = [
  ['https://books.toscrape.com/', 'ol.row > li', 'li.next > a'],
  ['https://quotes.toscrape.com/', '.quote', 'li.next > a'],
  ['https://news.ycombinator.com/', 'tr.athing', 'a.morelink']
];
try {
  for (const [url,selector,link] of sites) {
    if (process.argv[2] && !url.includes(process.argv[2])) continue;
    try {
      const responses = [];
      const capture = res => { if (res.request().resourceType() === 'fetch') responses.push([res.status(), res.url()]); };
      page.on('response', capture);
      try {
        const r = await page.goto(url,{waitUntil:'domcontentloaded',timeout:18000});
        await page.waitForTimeout(600);
        const from = await message();
        const before = await page.locator(selector).count();
        const detected = await page.locator(link).first().getAttribute('href',{timeout:1500});
        if (from.state === 'ready') {
          await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
          await b.until(s => s.pages === 1 || ['error','stopped'].includes(s.state), 16000).catch(() => {});
        }
        const after = await page.locator(selector).count();
        const end = await message();
        console.log({url,status:r.status(),detected,from:from.state,end:end.state,before,after,pages:end.pages,requests:responses});
        if (after <= before || end.pages !== 1) process.exitCode = 1;
      } finally { page.off('response',capture); }
    } catch (e) { console.warn(url,e.message.slice(0,300)); process.exitCode = 1; }
  }
} finally { await b.stop(); }
