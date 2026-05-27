# Privacy Policy — GitHub Auto Rebase

_Last updated: 2026-05-27_

GitHub Auto Rebase ("the extension") does not collect, transmit, sell, or share any personal data.

## What the extension does

The extension runs entirely inside your Chrome browser. Its only purpose is to detect when a GitHub Pull Request you have explicitly opted in (by clicking "Start" while on that PR tab) is out of date with its base branch, and to click the existing GitHub UI buttons — "Update branch" → "Update with rebase" → "Rebase branch" — on your behalf.

## Data stored locally

The extension stores the following in your local Chrome profile:

- User preferences (polling interval, notification toggles, debug toggle) — stored in `chrome.storage.sync`. These sync to other devices signed in to the same Chrome account, via Google's standard sync, not by us.
- The set of tab IDs you have currently Started — stored in `chrome.storage.local`. Wiped on Chrome restart.

That's it. No data is sent anywhere.

## Network requests

The extension makes no network requests. It does not contact any server operated by the developer, nor any third-party server. All clicks are performed on the page you already have open in your browser.

## Permissions

The extension requests only the permissions it needs to perform its single function: `storage`, `alarms`, `tabs`, `scripting`, and host permission for `https://github.com/*`. See the README for line-by-line justifications.

## Third parties

There are no third parties involved. No analytics, no telemetry, no ads, no SDKs.

## Open source

The full source code is available on GitHub. You can audit it yourself.

## Contact

For questions about this policy, open an issue on the GitHub repository.
