<p align="center">
  <img src="assets/mark.svg" width="96" height="96" alt="Pageflow logo">
</p>

<h1 align="center">Pageflow</h1>
<p align="center"><strong>Keep scrolling. Skip the Next button.</strong></p>
<p align="center">Automatic pagination for Chrome, Edge, and other compatible Chromium browsers.</p>

<p align="center">
  <img alt="Version 1.0.0" src="https://img.shields.io/badge/version-1.0.0-a799ff">
  <img alt="Manifest V3" src="https://img.shields.io/badge/Chromium-Manifest%20V3-211a32">
  <img alt="No runtime dependencies" src="https://img.shields.io/badge/runtime%20dependencies-0-d2ff57">
</p>

## Browse without breaking your flow

Pageflow turns compatible paginated result lists, catalogs, and tables into continuous scrolling. It detects the site's real next-page link, fetches the next batch when you scroll down, and appends matching results to the current page.

- **Automatic pagination:** keep reading without repeatedly clicking Next.
- **Original navigation stays intact:** your address bar and the site's pager stay in place.
- **You're in control:** pause globally or by site, load manually, or undo Pageflow's appended items.
- **Conservative by design:** no invented page URLs, no form submissions, and no changes when a suitable next page cannot be identified.
- **Local-first:** no analytics, account, background server, or runtime dependencies.

| Before | With Pageflow |
| --- | --- |
| Scroll → click Next → wait → repeat | Scroll → next results appear below |
| Navigate between result pages | Keep the original page and its controls |
| Restart the reading flow | Continue through matching results |

### Try it on real websites

Version 1.0.0 was previously verified with [Books to Scrape](https://books.toscrape.com/) (20 → 40 results), [Quotes to Scrape](https://quotes.toscrape.com/) (10 → 20), and [Hacker News](https://news.ycombinator.com/) (30 → 60). The extracted extension passed 84 Chromium checks on December 19, 2026, including no-change, safety, navigation and control tests. Site layouts may change; universal compatibility is not guaranteed. Edge installation has not been independently verified.

## Quick start

[Download the repository ZIP](https://github.com/remriel/pageflow-chromium/archive/refs/heads/main.zip), extract it, and load the `extension/` directory using the steps below. This is an unpacked developer-mode extension, not a Chrome Web Store or Edge Add-ons listing.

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

## Feedback and contributions

Found a page that does not work as expected? [Open an issue](https://github.com/remriel/pageflow-chromium/issues/new) with the public URL, browser version, expected result, and actual result. Do not include credentials, private page contents, or personal data. A star helps other people discover Pageflow.

No open-source license has been selected; public visibility does not by itself grant reuse or redistribution rights.
