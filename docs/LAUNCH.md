# Pageflow 1.0.0 — launch copy

## GitHub About

Turn paginated search results, catalogs and tables into continuous scrolling. A local-first Chromium extension with per-site controls and Undo.

Suggested repository topics: `chromium`, `chrome-extension`, `edge-extension`, `browser-extension`, `infinite-scroll`, `pagination`, `manifest-v3`, `javascript`, `productivity`.

## Announcement

Keep scrolling. Skip the Next button.

Pageflow is a Chromium extension that automatically appends the next set of matching results when you scroll. It keeps the original navigation intact, gives you site-by-site controls, and lets you undo appended content. No analytics or background server.

Try it in Chrome or a compatible Chromium browser using the unpacked installation instructions. Tested on Books to Scrape, Quotes to Scrape and Hacker News; compatibility varies by site.

GitHub: https://github.com/remriel/pageflow-chromium

## Release notes (when a ZIP is published)

- Same-origin automatic pagination for compatible lists, catalogs and tables.
- Global and per-site pause, manual next-page loading, and Undo.
- Conservative next-page detection, duplicate rejection and stop-on-error behavior.
- Previously passed 84 Chromium tests on an extracted 1.0.0 build.

Install by extracting the extension ZIP and loading the folder containing manifest.json in developer mode. Not yet distributed through a browser store.
