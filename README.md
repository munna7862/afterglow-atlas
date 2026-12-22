# Afterglow Atlas

An offline musical constellation instrument. A little sky you can compose with, rather than a productivity tool.

## Start in ten seconds

Download [`dist/afterglow-atlas.html`](dist/afterglow-atlas.html) and open it in a modern browser. Click **Play** to hear the built-in constellation. Nothing loads from the internet. No accounts or API keys.

- Place stars in the 16-column, 9-pitch sky. Left-to-right is time; higher stars have higher notes.
- Select a star to edit its position and brightness. Draw an echo by selecting another star as its destination. Each link plays its destination on the next step, without cascading.
- Change the scale or tempo, or generate a deterministic sky from a word. Undo up to 40 edits.
- Export a small JSON file, import another one, or open the same browser again for its saved sky. Import never replaces the composition if validation fails.
- Use the keyboard: Tab to the sky, arrow keys move between cells, Enter/Space places or selects; all other editing controls are native inputs.

The audio is synthesized from sine/triangle oscillators with short envelopes, not external samples. Sound is opt-in. Playback pauses when the tab becomes hidden. It is a casual instrument, not a sample-accurate DAW. Local browser storage is best effort; JSON export is the portable backup.

## Engineering

`src/core.js` is the pure composition model. `src/app.js` is the browser controller and sound engine. `src/style.css` and `src/index.html` define the interface. The build embeds everything into a single portable HTML file and makes no network requests.

```sh
npm test
npm run build
```

Node 20+; npm scripts do not install dependencies. The optional browser smoke test uses an already installed Playwright/Chromium (or a CI-provisioned copy):

```sh
node test/browser-smoke.cjs
```

Set `PLAYWRIGHT_MODULE` or `CHROMIUM_PATH` if needed. The smoke opens the actual generated file, edits, plays, imports/exports, reloads, checks mobile width, and asserts zero page errors or HTTP requests. Audible quality depends on device/output; the smoke only verifies programmatic behavior.

### Non-goals

No remote sync, server, AI provider, paid services, or native app. No proprietary assets or personal data. The JSON model is intentionally bounded: 24 stars, 36 links, version 1; echo edges are directional but do not recursively trigger others.
