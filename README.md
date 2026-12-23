# Tab Shutter

Browser extension: screenshot a selected area, a page element, or the visible part of the current tab, save it using a filename pattern, and copy the saved file's full path to the clipboard.

## Install (Chrome)

1. Download `tab-shutter-<version>.zip` from [Releases](https://github.com/jc5577/tab-shutter/releases) and unzip it.
2. Move the `tab-shutter` folder somewhere permanent, such as your home folder. Chrome loads the extension from it every time, so don't delete it.
3. Open `chrome://extensions` and turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the `tab-shutter` folder.
5. Optional: click the puzzle-piece icon in the toolbar and pin Tab Shutter.

If **Load unpacked** is missing or blocked, your company's Chrome policy doesn't allow it; ask IT.

### Update

1. Download and unzip the new version, then replace the old `tab-shutter` folder with it. Keep the same name and location, or Chrome treats it as a new extension and your settings are lost.
2. Open `chrome://extensions` and click reload on the Tab Shutter card.

## Build from source

1. `npm run build` (no dependencies to install)
2. Open `chrome://extensions` and turn on **Developer mode**.
3. **Load unpacked** → select `dist/chrome`.

After changing code, run the build again and click reload on the extension card.

`npm run zip` builds `dist/tab-shutter-<version>.zip` for sharing. The version comes from `package.json`.

## Use

- Click the toolbar icon or press `Alt+Shift+S` (`Option+Shift+S` on Mac), then:
  - drag a box to capture that area
  - hold `Shift` to highlight the element under the cursor; click, or press `Enter`, to capture it
    - `↑` or `W` selects its parent, `↓` or `S` goes back; moving the mouse away starts over
  - click, or press `Enter`, to capture the visible tab
  - press `Esc`, or trigger it again, to cancel
- `Alt+Shift+V` captures the visible tab immediately.
- Change shortcuts at `chrome://extensions/shortcuts`.
- Badge `✓`: saved and path copied. Badge `!`: failed; hover the icon for the reason.
- Settings: right-click the icon → **Options**.

## Filename pattern

Default: `tab-shutter/${YYYY}-${MM}-${DD}/${hh}-${mm}-${ss}_${host}`

| Placeholder | Value |
|---|---|
| `${YYYY}` `${MM}` `${DD}` | Date |
| `${hh}` `${mm}` `${ss}` | Time, 24h |
| `${NUM}` | Incrementing number, 6 digits |
| `${RRRR}` | Random letters and digits, one per `R` |
| `${title}` | Page title |
| `${host}` | Site host, including port |
| `${path}` | URL path |

`/` or `\` creates folders. Page values have spaces and unsafe characters replaced with `-`. Greenshot's `${user}`, `${domain}` and `${hostname}` are not available to browser extensions.

## Limits

- Only what is on screen is captured. An element that extends past the edge is cut off there, and an iframe counts as one element.
- Browsers only let extensions save inside the browser's download folder. To save elsewhere, change the download location in Chrome settings (this affects all downloads). Symlinked folders inside Downloads do not work; the save is cancelled.
- If Chrome's "Ask where to save each file before downloading" is on, Chrome may prompt for each screenshot.
- Browser-internal pages and the Chrome Web Store block the selection overlay, so the visible tab is captured immediately; some refuse capture entirely.

## Layout

```
src/                shared code: capture flow, area overlay, pattern, settings, options page
platforms/chrome/   manifest, platform.js, offscreen document
scripts/zip.mjs     packs the Chrome build for sharing
scripts/build.mjs   src/ + platforms/<browser>/ → dist/<browser>/
test/               unit tests
test/browser/       tests that drive the built extension in headless Chrome
```

## Tests

- `npm test`: filename pattern unit tests.
- `npm run test:browser`: builds, then captures real screenshots in headless Chrome. Takes about a minute. Needs Chrome for Testing or Chromium, because regular Chrome ignores `--load-extension`: run `npx playwright install chromium`, or set `CHROME_PATH`.

## Adding Firefox

Create `platforms/firefox/` with a `manifest.json` and a `platform.js` exporting `toDownloadUrl(dataUrl)`, `copyText(text)` and `cleanup()`. The build picks the folder up automatically. Firefox background scripts have a DOM, so no offscreen document is needed.

## License

[MIT](LICENSE)
