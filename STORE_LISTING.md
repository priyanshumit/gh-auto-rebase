# Chrome Web Store Listing

Paste these fields into the Web Store developer dashboard when submitting.

---

## Item name
GitHub Auto Rebase

## Summary (132 char max)
Auto-clicks Update with rebase on the GitHub PR tab you start it on. Works in the background, even when Chrome is minimized.

## Description (full)

**Stop manually rebasing long-running pull requests.**

GitHub Auto Rebase clicks "Update with rebase" → "Rebase branch" for you on any PR tab you start it on. Open a PR, click the extension icon, hit Start. From then on the tab is rebased automatically whenever GitHub shows that it's behind its base branch — no refreshes, no interrupts to your scroll position, and it keeps working when the tab is in the background or Chrome is minimized.

**Features**

- Per-tab activation: only the PR tabs you explicitly Start are affected. Nothing else.
- Runs in the background via an MV3 service worker and chrome.alarms, so it doesn't depend on the tab being focused.
- Two-step click handled: opens the Update branch dropdown caret, picks "Update with rebase", and clicks the final "Rebase branch" confirmation button.
- Auto-stops when you close the tab or navigate away from the PR.
- Optional: prevent Chrome from discarding Started PR tabs so the polling stays reliable.
- Configurable interval (30s — 1h).
- 30s cooldown after each successful click so it doesn't thrash mid-rebase.

**Privacy**

No data leaves your browser. The extension makes no network requests. Settings live in chrome.storage.sync (your Chrome account). Source is open on GitHub.

**How to use**

1. Open a GitHub PR.
2. Click the extension icon.
3. Click Start.
4. Leave the tab open. The extension takes care of the rest.

Stop button removes the tab from auto-rebase mode. Closing the tab or navigating to a non-PR URL has the same effect automatically.

## Category
Developer Tools

## Language
English

## Single-purpose statement
This extension's single purpose is to automatically click the "Update with rebase" and "Rebase branch" buttons on a GitHub Pull Request page that the user has explicitly opted in (per-tab Start button), so that the PR is kept up to date with its base branch without manual intervention.

---

## Permission justifications (paste into the dashboard fields)

### `storage`
Stores user-configurable settings (polling interval, debug toggles, notification preferences) via `chrome.storage.sync`, and the set of currently-enabled tab IDs via `chrome.storage.local`. No remote storage.

### `alarms`
The extension uses `chrome.alarms` to fire a periodic heartbeat that wakes the service worker on schedule. This is required so the extension keeps working when the user's PR tab is in the background — Chrome throttles in-page `setInterval` in background tabs, but `chrome.alarms` is not throttled. Minimum interval is 30 seconds as enforced by Chrome.

### `tabs`
Used to (a) find tabs whose URL matches `https://github.com/*/pull/*` so the heartbeat can message only Started PR tabs, (b) toggle the `autoDiscardable` flag on Started tabs so Chrome's memory saver doesn't unload them, and (c) detect when a Started tab is closed or navigates to a non-PR URL so it can be removed from the enabled set.

### `scripting`
If a Started tab is reloaded, redirected, or has its content script otherwise unloaded, the service worker falls back to `chrome.scripting.executeScript` to re-inject the content script before retrying the message. Without this, a reloaded PR tab would silently stop being auto-rebased until the user re-Started it.

### Host permission: `https://github.com/*`
The extension only operates on GitHub Pull Request pages. It needs to read and click DOM elements ("Update branch", the dropdown caret, "Update with rebase" menu item, "Rebase branch" confirmation button) on those pages. It does not make network requests to GitHub or anywhere else.

---

## Privacy practices declaration

- Personally identifiable information: No
- Health information: No
- Financial and payment information: No
- Authentication information: No
- Personal communications: No
- Location: No
- Web history: No
- User activity: No
- Website content: No

We certify that:
- We do not sell or transfer user data to third parties, outside of approved use cases.
- We do not use or transfer user data for purposes unrelated to our extension's single purpose.
- We do not use or transfer user data to determine creditworthiness or for lending purposes.

Privacy policy URL: https://github.com/priyanshumit/gh-auto-rebase/blob/main/PRIVACY.md
Source URL: https://github.com/priyanshumit/gh-auto-rebase
