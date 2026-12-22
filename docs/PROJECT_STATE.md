# Pageflow | Project state

[Progress](PROGRESS.md) · [Repository](https://github.com/remriel/pageflow-chromium) · GitHub ID 1504043638

## Objective

Detect the next page across sites and automatically extend the current page as the reader scrolls.

## Design decisions

Build a Chromium Manifest V3 extension with a local popup. Use the site's own links and listings. Keep the original page and its navigation usable. Avoid speculative URLs and form submissions.

## RESUME HERE

2026-12-19 Pacific. The user added two explicit constraints. Pages without a next page must remain unchanged. Install in Edge after verification.

Version 1.0.0 uses an isolated top-level content script. It waits for scrolling, restricts requests to same-origin links and checks a matching list. It never submits forms. JavaScript load buttons require a site opt-in. It keeps the original pager and does not change the address bar. Static copies omit interactive scripts, forms and embedded frames. The public examples exposed repeated authors, catalogue paths and multi-row tables. The reader handles all three.

The extension lives in extension/. The offline browser tests live in tests/. Use the README for testing, packaging and installation. The ZIP was extracted and the resulting files passed 84 checks in Chromium. Verify installation separately in Edge.

## Public launch preparation

2026-12-21 PT. Prepare the repository for public discovery with a benefit-led README, existing logo, source-download instructions and honest compatibility and privacy claims. Publish only after a repository-history privacy review. A public repository is distinct from a browser-store release. No license selected yet.
