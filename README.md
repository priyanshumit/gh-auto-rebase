# GitHub Auto Rebase

A Chrome extension that auto-clicks **Update with rebase** on the GitHub Pull Request tab you Start it on. Runs in the background via a service worker, so it keeps working when the tab loses focus or Chrome is minimized.

## Why

Long-running PRs fall behind their base branch repeatedly. Manually clicking the dropdown → "Update with rebase" → "Rebase branch" every time CI re-orders is tedious. This handles it for you on a per-tab basis.

## How it works

- A service worker owns a [`chrome.alarms`](https://developer.chrome.com/docs/extensions/reference/api/alarms) heartbeat (default every 30s, configurable up to an hour). Alarms wake the worker even while Chrome is in the background.
- On each tick, the worker sends a message to every tab you've Started.
- The content script in that tab looks for:
  1. A **Rebase branch** button — clicks it directly.
  2. Otherwise an **Update branch** button — opens its dropdown caret, picks **Update with rebase**, waits for the resulting **Rebase branch** button, clicks it.
- A 30s cooldown after each successful click prevents thrashing while the rebase is in flight.
- Tabs you Started are marked `autoDiscardable: false` so Chrome's memory saver doesn't kill the page mid-poll. This is reverted automatically when you Stop or close the tab.

## Install (unpacked, for development)

1. Clone this repo.
2. Open `chrome://extensions`.
3. Toggle **Developer mode** (top right).
4. Click **Load unpacked** and select this folder.

Once published to the Chrome Web Store, install via the store listing.

## Usage

1. Open a GitHub PR (`github.com/<owner>/<repo>/pull/<n>`).
2. Click the extension icon → **Start**.
3. The tab is now auto-rebased every 30s while it stays open on a PR URL.
4. **Stop** to disable, or just close / navigate away.

The popup also has a **Run now on this tab** button to fire one tick immediately for testing.

## Settings

| Setting | Default | Notes |
|---|---|---|
| Interval | 30 s | Chrome enforces a 30 s minimum for alarm periods. |
| Prevent Chrome from discarding active PR tabs | on | Keeps Started tabs in memory. |
| Show toast on click | off | On-page banner when a click happens. |
| Debug logs in console | off | Logs caret/menu detection and dumps menu HTML when matching fails. |

## Files

```
manifest.json          MV3 declaration
service_worker.js      Background heartbeat + per-tab enable/disable state
content.js             DOM scraper that finds and clicks the buttons
popup.html / popup.js  Start/Stop UI and settings
icons/                 16/48/128 PNG icons
tools/make_icons.py    Regenerates the icons from a master render
```

## Permissions

- `storage` — saves settings (`chrome.storage.sync`) and the per-tab enabled set (`chrome.storage.local`).
- `alarms` — heartbeat that wakes the service worker on schedule.
- `tabs` — query open PR tabs, send messages to them, toggle their discardable state.
- `scripting` — re-inject the content script if a Started tab was reloaded.
- `https://github.com/*` host permission — required to read/click PR page DOM.

No data leaves your browser. The extension makes no network requests of its own.

## License

MIT — see [LICENSE](./LICENSE).
