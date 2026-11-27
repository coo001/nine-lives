# Network check (2026-11-28)

Claim checked: "After the page has loaded it makes no network requests."

Method: Playwright (headless Chromium) opened the app served from this folder (`python3 -m http.server 4173`), waited for network idle, then typed "See you at home" on the keypad, ran the 20-sentence effort measurement, switched one-switch scanning on for three seconds and off, and changed the display setting. Every request was logged.

Result:
- Before load: 14 requests, all files of this repository (`/`, `src/ui/style.css`, `src/ui/app.js`, `src/ui/keys.js`, `src/ui/format.js`, `src/data/*.js`, `src/core/*.js`). No other host.
- After load, during all of the above: 0 requests.

Not checked: the "Speak" button (it plays sound; the browser's speech engine may use the network depending on the voice). The deployed GitHub Pages copy serves the same files.
