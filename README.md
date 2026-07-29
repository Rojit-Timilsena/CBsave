# CB Question Bank Tracker

A Chrome extension that remembers your last opened question in the **College Board SAT Educator Question Bank**. Never lose your place again — captures the question ID, page number, and active filters so you can pick up exactly where you left off.

## How it works

When you open a question in the question bank, the extension automatically detects it and saves:

- **Question ID** — the 8-character hex identifier
- **Page number** — which page it was found on (and total pages)
- **Active filters** — the assessment, subject, domain, difficulty, etc.

All data persists in `chrome.storage.local` across tab closes and browser restarts.

## Installation

### Load unpacked (recommended)

1. Download or clone this repo
2. Open `chrome://extensions`
3. Enable **Developer mode** (toggle in top-right)
4. Click **Load unpacked** and select the `cbextension` folder

### Package (for sharing)

```bash
zip -r cb-question-tracker.zip . -x "*.git*"
```

Others can load the zip by dragging it onto `chrome://extensions` with Developer mode on.

## Usage

1. Go to the [SAT Educator Question Bank](https://satsuitequestionbank.collegeboard.org/digital/search)
2. Apply filters and browse questions as usual
3. Open any question — the extension detects it automatically
4. Click the extension icon to see the last opened question
5. Use the **Open** button to navigate back, or **Clear** to reset

### Popup display

- Question ID (monospace font)
- Page X of Y
- Active filter tags (e.g. `Assessment: SAT`, `Test: Math`, `Difficulty: Hard`)
- Timestamp of when it was viewed
- **Open** button — opens the original question URL
- **Clear** button — resets tracked data

## Detection methods

The extension tracks questions through multiple mechanisms to handle the React SPA:

| Method | Trigger |
|--------|---------|
| URL monitoring | `pushState` / `replaceState` / `popstate` changes with `?question_id=` |
| DOM watcher | `.cb-modal-container` appearing in the DOM |
| Fetch interceptor | `get-question` API responses via monkeypatched `window.fetch` |
| XHR interceptor | `get-question` API responses via monkeypatched `XMLHttpRequest` |
| Periodic poll | Fallback every 3 seconds |

## Permissions

| Permission | Why |
|------------|-----|
| `storage` | Saves tracked question data locally |
| `https://*.collegeboard.org/*` | Runs on the question bank to detect opened questions |

No data is sent anywhere. Everything stays in your browser's local storage.

## Files

```
cbextension/
├── manifest.json     # Extension config (Manifest V3)
├── content.js        # Runs on collegeboard.org — detects questions
├── background.js     # Service worker — manages badge
├── popup.html        # Popup UI
├── popup.js          # Popup logic
└── README.md
```

## License

MIT
