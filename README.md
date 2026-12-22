# Company Connection Helper (Starter)

A Manifest V3 Chrome extension starter for testing company-filtered connection assistance safely with:
- Local mock directory (`mock-people.html`)
- Dry-run mode (on by default)
- Per-request confirmation prompt (on by default)
- Saved history in `chrome.storage.local` to avoid duplicates
- On-page Shadow DOM status pill with **Stop** button

## Quick Start

1. Start a local server in this folder:
   ```powershell
   python -m http.server 8000
   ```
2. Open Chrome → `chrome://extensions`
3. Enable **Developer mode** (top right)
4. Click **Load unpacked** and select this folder
5. Open `http://localhost:8000/mock-people.html`
6. Click the extension icon, enter **Acme Corp**, set **N = 3**, keep **Dry run** checked, and click **Start**

## Adapting to a Real Site

1. Update `host_permissions` and `content_scripts[0].matches` in `manifest.json` to your target domain.
2. Update `ALLOWED_PREFIXES` at the top of `popup.js` to match the same domain.
3. Remove `http://localhost:8000/*` and `http://127.0.0.1:8000/*` from `manifest.json` and `popup.js` once you finish local testing.
4. Update the `SELECTORS` object at the top of `content.js` using DevTools (`F12`).
5. Reload the extension in `chrome://extensions` and refresh the target tab.
