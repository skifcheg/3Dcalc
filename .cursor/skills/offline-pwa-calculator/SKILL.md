---
name: offline-pwa-calculator
description: >-
  Scaffold offline-first PWA calculator/estimator apps (vanilla JS ES6 modules,
  Tailwind CSS, dark theme, manifest.json + service worker) that persist data
  through a StorageService Facade instead of touching localStorage directly.
  Use when the user asks to build a PWA calculator, cost/price estimator,
  or any offline-capable tool that saves presets/settings and reacts live to
  input changes.
---

# Offline PWA Calculator

## Architecture (non-negotiable)

- `js/storage.js` — a `StorageService` class is the ONLY module allowed to touch `localStorage`. Expose intent-revealing methods (`getSettings()`, `saveSettings(s)`, `getMaterials()`, `saveMaterial(m)`, `deleteMaterial(id)`, ...), never generic `get(key)`/`set(key)`. This makes swapping to IndexedDB/REST later a one-file change.
- `js/calculator.js` — pure functions only (numbers/objects in, numbers out). No DOM, no storage.
- `js/ui.js` — DOM rendering + event binding. Calls `calculator.js` for math and `storage.js` for persistence; never hardcodes formulas.
- `js/app.js` — entry point wired on `DOMContentLoaded`; imports and connects the other three modules and registers the service worker.
- Load modules in `index.html` via `<script type="module" src="js/app.js">` — no bundler required.

## Live calculation pattern

Never add a "Calculate" button. Attach `input`/`change` listeners to every relevant field and recompute + re-render on each event, debounced only if a formula is expensive (rarely needed for simple arithmetic).

## Styling

- Prefer a compiled Tailwind CSS file over the `cdn.tailwindcss.com` script so the app works fully offline on first load with no network dependency. Set up `tailwind.config.js` with `content` pointing at `index.html`/`js/**/*.js`, write `css/input.css` with the `@tailwind` directives, and build to `css/styles.css` (`npx tailwindcss -i css/input.css -o css/styles.css --minify`).
- Default to a dark theme (dark background, light text, single accent color) and mobile-first responsive layout (stacked cards on small screens, grid on `md:`+).

## PWA offline requirements

- `manifest.json`: `name`, `short_name`, `start_url`, `display: "standalone"`, `background_color`/`theme_color` matching the dark theme, and at least a 192px + 512px icon.
- `sw.js`: on `install`, cache a fixed list of core assets (`index.html`, compiled CSS, all `js/*.js`, `manifest.json`, icons) into a versioned cache name; on `fetch`, serve cache-first with network fallback; on `activate`, delete old-versioned caches.
- Register the service worker from `app.js` (`if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js')`), guarded so it doesn't break `file://` testing.
- Bump the cache version string in `sw.js` whenever cached file contents change, so users get updates.

## Verification checklist before finishing

- [ ] No `localStorage` reference outside `storage.js` (grep for it).
- [ ] Every input field triggers a live recompute — no submit/calculate button.
- [ ] App still renders and computes with dev tools network set to offline after first load.
- [ ] Result breakdown shows each cost component (materials, energy, overhead, markup, final price), not just the total.
