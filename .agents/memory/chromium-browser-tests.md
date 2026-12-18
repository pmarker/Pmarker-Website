---
name: Chromium browser tests
description: Environment-specific guidance for running headless Chromium regression tests without adding a browser automation package.
---

Headless Chromium may run through a launcher that starts a separate browser process. Start the launcher in its own process group, terminate the whole group, and wait for it to exit before deleting its temporary profile directory.

**Why:** Killing only the launcher can leave Chromium using its profile, causing test processes to hang or directory cleanup to fail.

**How to apply:** In Node-based browser tests, make cleanup run on both setup failures and normal test completion. Prefer the built-in WebSocket client and Chrome DevTools Protocol when the project has no browser automation dependency and Chromium is already available.
