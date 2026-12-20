# Pageflow | Project state

[Progress](PROGRESS.md) · [Private repository](https://github.com/remriel/pageflow-chromium) · GitHub ID 1504043638

## Objective

Detect the next page across sites and automatically extend the current page as the reader scrolls.

## Design decisions

Build a Chromium Manifest V3 extension with a local popup. Use the site's own links and listings. Keep the original page and its navigation usable. Avoid speculative URLs and form submissions.

## RESUME HERE

2026-12-19 Pacific. The user added two explicit constraints. Pages without a next page must remain unchanged. Install in Edge after verification.

The first implementation on feature/automatic-pagination uses an isolated top-level content script. It waits for scrolling, restricts requests to same-origin links and checks a matching list. It never submits forms. JavaScript load buttons require a site opt-in. Extend the Chromium suite beyond the initial smoke and no-change checks, then package and install.
