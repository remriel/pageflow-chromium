import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { mkdir } from 'node:fs/promises';

export async function runExtension(respond) {
  const extension = resolve(process.env.PAGEFLOW_DIR || 'extension');
  const server = createServer(respond);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', headless: true, viewport: {width: 1060, height: 670},
    args: ['--disable-extensions-except=' + extension, '--load-extension=' + extension]
  });
  const admin = context.pages()[0] || await context.newPage();
  try {
    await admin.goto('chrome://extensions');
    const item = admin.locator('extensions-item').filter({hasText: 'Pageflow'});
    await item.waitFor({state: 'attached', timeout: 5000});
    const id = await item.getAttribute('id');
    const popup = 'chrome-extension://' + id + '/popup.html';
    await admin.goto(popup);
    const page = await context.newPage();
    await page.bringToFront();
    const errors = [];
    for (const p of [admin,page]) p.on('pageerror', e => errors.push(e.message));
    async function message(action = 'status') {
      return admin.evaluate(async action => {
        const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
        return chrome.tabs.sendMessage(tab.id, {pageflow: 1, action}, {frameId:0});
      }, action);
    }
    const until = async (condition, ms = 3800) => {
      const end = Date.now() + ms;
      let latest;
      do {
        try {
          latest = await message();
          if (condition(latest)) return latest;
        } catch (err) { latest = err.message; }
        await new Promise(r => setTimeout(r, 40));
      } while (Date.now() < end);
      throw new Error('Unexpected Pageflow status: ' + JSON.stringify(latest));
    };
    async function open(path = '/', expected) {
      await page.bringToFront();
      await page.goto(url + path, {waitUntil: 'load'});
      return until(s => !expected || s.state === expected);
    }
    async function screenshot(name) {
      await mkdir('output/playwright',{recursive:true});
      await admin.reload();
      await admin.waitForFunction(() => !document.querySelector('#enabled').disabled);
      await admin.locator('body').screenshot({path:'output/playwright/' + name + '.png'});
    }
    async function stop() {
      await context.close();
      server.closeAllConnections();
      server.close();
    }
    return {page, admin, url, context, errors, message, until, open, screenshot, stop};
  } catch (e) {
    await context.close();
    server.closeAllConnections();
    server.close();
    throw e;
  }
}
