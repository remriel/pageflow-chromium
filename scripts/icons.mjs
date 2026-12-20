import { chromium } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

await mkdir('extension/icons', {recursive: true});
const svg = await readFile('assets/mark.svg', 'utf8');
const browser = await chromium.launch({ channel: 'chromium' });
try {
  const page = await browser.newPage();
  for (const size of [16, 32, 48, 128]) {
    const data = await page.evaluate(async ({svg, size}) => {
      const img = new Image();
      img.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
      await img.decode();
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, size, size);
      return c.toDataURL('image/png').split(',')[1];
    }, {svg, size});
    await writeFile('extension/icons/' + size + '.png', Buffer.from(data, 'base64'));
  }
} finally {
  await browser.close();
}
