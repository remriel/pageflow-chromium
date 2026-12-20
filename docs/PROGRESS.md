# Pageflow | Progress

[Project state](PROJECT_STATE.md) · [Private repository](https://github.com/remriel/pageflow-chromium)

## Acceptance

- [ ] Detect link and button pagination on different layouts.
- [ ] Append new content without duplicates or a navigation.
- [ ] Stop on unsafe results, errors or the last page.
- [ ] Provide working site controls.
- [ ] Verify the unpacked build in Chromium and deliver a ZIP.

## Milestones

- 2026-12-19 PT · Codex · Initial request for automatic infinite scrolling. Created the empty private repository with main as its default branch. No release or installation yet.
- 2026-12-19 PT · Codex · Branch feature/automatic-pagination based on c9a8ef5. Built the reader, detector and popup. Chromium 151 passed a real extension scroll, stop and Undo test and 30 no-action cases. Requested Edge installation and full regression checks are pending.

## Next

Check multiple page formats, dynamic pages, error handling and settings. Package and install the verified release in Edge.
