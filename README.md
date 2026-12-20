# Pageflow

Pageflow adds the next group of results to the current page as you scroll. It runs in a top-level Chromium tab. It leaves the site's navigation in place. When it cannot identify a next page and a matching list, it adds nothing.

## Install

1. Keep the `extension` folder in a permanent location. If you have a release ZIP, extract it first.
2. Open `edge://extensions` or `chrome://extensions`. Enable **Developer mode** and select **Load unpacked**.
3. Select the folder that directly contains `manifest.json`. Refresh tabs that were already open when you installed Pageflow.

[Microsoft's local extension guide](https://learn.microsoft.com/en-us/microsoft-edge/extensions/getting-started/extension-sideloading) · [Chrome's local extension guide](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world)

## Use it

Scroll near the last results on a supported site. Pageflow waits for a downward scroll and loads one next page at a time. On very short pages, a downward mouse wheel or Page Down also works. Nothing loads just because you opened a tab.

Open **Pageflow** in the browser's Extensions menu to check the current tab.

- **All sites** pauses or resumes the extension globally.
- **Run on this site** changes the setting for the current hostname. Settings persist after a reload.
- **Load next page** requests one detected page immediately.
- **Undo** or **Restore original results** removes only Pageflow's copies and pauses the tab. Resume from the same popup.
- **Allow “Load more”** gives a site permission to use its own clearly labeled result button. It starts off. Pageflow cannot undo changes made by a site's own code.
- **Try again** retries a failed page once. The extension does not keep retrying.

To uninstall, remove Pageflow on your browser's Extensions screen. Reload any tabs that still show extra items.

## Behavior and limits

The detector considers explicit next links, accessible labels, common translated labels, numbered pagers, query parameters, cursors and page paths. It never creates a URL by incrementing a number. It looks for a repeated list, table or card layout, then checks the same structure on each new page. It ignores ambiguous links, disabled controls, forms and common carousels. If the site sends a redirect, an unrelated page, a duplicate batch or an error, it stops.

The address bar stays on the original page. New results are static copies. Scripts, interactive forms, embedded frames and inline handlers are excluded. Images and links keep their resolved web URLs. Use the original page links if you need the site's interactive widgets. Very long lists consume memory. Undo or refresh the tab to release the added items.

Some sites expose only JavaScript state, use virtual lists or show controls inside a frame. Others use an unusual layout, a single article or a different origin for page two. Pageflow may stay idle on those sites. It cannot run on browser settings or extension stores.

## Data and access

Automatic detection needs access to HTTP and HTTPS pages. The manifest declares a top-frame content script and the storage permission. There is no background server, analytics, remote code, tracking or independent browsing log. Local storage holds only global and per-host switches. Each enabled tab tracks its visited pagination URLs and item keys in memory.

The reader sends regular same-origin HTML GET requests with the site's normal session. Displayed images can load from their original hosts. The extension does not read cookies directly. It rejects redirects, caps the downloaded HTML at 5 MiB and stops after 15 seconds. A site-specific button opt-in runs that site's handler.

## Develop

The unpacked extension has no build step or runtime packages. Tests use Node.js 22 or later and a pinned Playwright development dependency. Packaging uses Python 3.

```sh
npm ci
npx playwright install chromium
npm test
npm run package
```

The offline tests launch separate temporary Chromium profiles against loopback fixtures. Set `PAGEFLOW_DIR` to test an extracted release. Screenshots go to `output/playwright/`. The ZIP in `dist/` contains only the extension. Run `npm run examples` separately for read-only checks against [Books to Scrape](https://books.toscrape.com/), [Quotes to Scrape](https://quotes.toscrape.com/) and [Hacker News](https://news.ycombinator.com/). The public layouts can change.

[Project state](docs/PROJECT_STATE.md) · [Progress](docs/PROGRESS.md)
