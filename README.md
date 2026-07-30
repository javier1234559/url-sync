# URLSync.js

Personal utility library for static HTML pages. Sync pages and tabs with query parameters, and sections with the native URL hash — no React, no Vue, no build step, no npm required.

```html
<script src="url-sync.min.js"></script>
<script>URLSync.init();</script>
```

**Version:** `0.3.0`

## Contents

- [Installation](#installation)
- [Quick start](#quick-start)
- [URL schema](#url-schema)
- [Auto-detected conventions](#auto-detected-conventions)
- [Optional explicit attributes](#optional-explicit-attributes)
- [Copy prompt for AI](#copy-prompt--ask-ai-to-install-urlsync)
- [API and options](#api)
- [Hosting with GitHub Pages and jsDelivr](#hosting-github-pages--jsdelivr)

---

## Why

Learning pages, docs, cheat sheets, and demos often use tabs and multi-page layouts inside a single HTML file. Without URL sync you cannot:

- Bookmark the current tab
- Share a deep link
- Use Back / Forward meaningfully
- Restore state after refresh

URLSync fixes that with convention-over-configuration.

---

## Installation

URLSync does not require npm or a build step. Choose one of these methods.

### Option 1 — Local file

Copy `url-sync.min.js` into your project:

```text
my-page/
├── index.html
└── url-sync.min.js
```

Add these lines before the closing `</body>` tag:

```html
<script src="./url-sync.min.js"></script>
<script>
  URLSync.init();
</script>
```

If your HTML is inside a subfolder, adjust the relative path:

```html
<script src="../url-sync.min.js"></script>
```

### Option 2 — jsDelivr CDN

Use a fixed release version in production:

```html
<script src="https://cdn.jsdelivr.net/gh/javier1234559/url-sync@v0.3.0/url-sync.min.js"></script>
<script>
  URLSync.init();
</script>
```

### Verify the installation

1. Open the HTML through GitHub Pages or a local HTTP server.
2. Click a page or tab.
3. Confirm the URL becomes similar to:

```text
?page=lesson1&tab=l1-classroom#exercise-1
```

4. Refresh the browser and confirm the same page, tab, and section are restored.
5. Test browser Back and Forward.

---

## Quick start

1. Drop `url-sync.js` or `url-sync.min.js` next to your HTML (or load from CDN).
2. Keep (or add) the markup conventions below.
3. Call `URLSync.init()`.

```html
<!DOCTYPE html>
<html>
<head><title>My lesson</title></head>
<body>
  <div class="nav-item active" data-page="overview">Overview</div>
  <div class="nav-item" data-page="lesson1">Lesson 1</div>

  <div class="page active" id="page-overview">...</div>
  <div class="page" id="page-lesson1">
    <div class="tab-bar" data-group="l1tabs">
      <button class="tab-btn active" data-tab="intro">Intro</button>
      <button class="tab-btn" data-tab="practice">Practice</button>
    </div>
    <div class="tab-panel active" data-panel-group="l1tabs" data-panel="intro">...</div>
    <div class="tab-panel" data-panel-group="l1tabs" data-panel="practice">...</div>
  </div>

  <button data-urlsync-copy>Copy Link</button>

  <script src="https://cdn.jsdelivr.net/gh/javier1234559/url-sync@v0.3.0/url-sync.min.js"></script>
  <script>URLSync.init();</script>
</body>
</html>
```

Open the interactive demo: [`demo/index.html`](demo/index.html)

---

## URL schema

```
?page=lesson1&tab=l1-classroom&tab=c-examples#ex-l1-spell
```

The URL follows normal browser conventions:

1. `?page=lesson1` — active page (matches `#page-lesson1`)
2. `&tab=l1-classroom` — active top-level tab
3. `&tab=c-examples` — active nested tab
4. `#ex-l1-spell` — native section anchor

Only tabs in the currently visible branch are included. Defaults from hidden
pages or inactive panels are omitted, keeping links short.

Old v0.1 and v0.2 hash routes remain supported and are automatically normalized:

```
#page=lesson1&tab.l1tabs=l1-classroom&section=ex-l1-spell
#lesson1/l1-classroom/@ex-l1-spell
```

Both become:

```
?page=lesson1&tab=l1-classroom#ex-l1-spell
```

Invalid or missing targets are skipped safely.

---

## Auto-detected conventions

Designed to work with the same markup as the live course pages (e.g. `phase1-bascom`).

### Pages

```html
<!-- triggers -->
<div class="nav-item" data-page="phase1">Phase 1</div>
<button data-page="lesson1">Open lesson →</button>

<!-- panels -->
<div class="page active" id="page-overview">...</div>
<div class="page" id="page-phase1">...</div>
<div class="page" id="page-lesson1">...</div>
```

### Tabs

```html
<div class="tab-bar" data-group="l1tabs">
  <button class="tab-btn active" data-tab="l1-intro">1 · Warm-up</button>
  <button class="tab-btn" data-tab="l1-classroom">2 · Classroom</button>
</div>

<div class="tab-panel active" data-panel-group="l1tabs" data-panel="l1-intro">...</div>
<div class="tab-panel" data-panel-group="l1tabs" data-panel="l1-classroom">...</div>
```

### Next / Prev outside the tab bar

Same pattern as `data-l1tab` / `data-l2tab` on the course pages:

```html
<button data-l1tab="l1-classroom">Next: Classroom →</button>
```

URLSync maps `data-l1tab` → group `l1tabs` when that bar exists.

### Sections

```html
<button data-urlsync-goto-section="ex-l1-spell">Jump to exercise</button>
<div id="ex-l1-spell">...</div>
```

### Copy link

```html
<button data-urlsync-copy>Copy Link</button>
```

While copied, the button gets `data-urlsync-copied="true"` for ~1.5s (style it in CSS).

---

## Optional explicit attributes

Use these when you need overrides or non-standard markup:

| Attribute | Role |
| --- | --- |
| `data-urlsync-page` | Page trigger (instead of `data-page`) |
| `data-urlsync-page-id` | Page panel id (instead of `#page-{id}`) |
| `data-urlsync-tabs="{group}"` | Tab bar group |
| `data-urlsync-tab="{id}"` | Tab button |
| `data-urlsync-panel-group` / `data-urlsync-panel` | Tab panel |
| `data-urlsync-goto-tab="group:tabId"` | External tab jump |
| `data-urlsync-tab-group` + `data-urlsync-tab` | External tab jump (pair) |
| `data-urlsync-section` / `data-urlsync-goto-section` | Section target / jump |
| `data-urlsync-copy` | Copy current deep link |
| `data-urlsync-nav` | Mark nav items for active styling |

ARIA tabs (`role="tablist"` / `role="tab"` / `aria-controls`) are also supported as a fallback.

---

## Copy prompt — Ask AI to install URLSync

Copy the prompt below into Cursor, Claude, ChatGPT, or another coding agent.
Attach or reference your HTML file, then send the prompt without editing it.

```text
Integrate URLSync.js v0.3.0 into the HTML file(s) I attached or referenced.
Make the changes directly; do not only explain them. If no HTML file is
available, ask me for it before proceeding.

Use this exact pinned CDN URL:
https://cdn.jsdelivr.net/gh/javier1234559/url-sync@v0.3.0/url-sync.min.js

URLSync's job:
- Sync the active page and visible tab path to query parameters.
- Use the browser's native hash only for sections.
- Restore UI state on direct links and refresh.
- Support browser Back/Forward and shareable links.
- Produce URLs such as:
  ?page=lesson1&tab=l1-classroom&tab=c-examples#exercise-1

Integration procedure:
1. Read the complete HTML and its existing JavaScript before editing. Identify:
   - Page/navigation triggers and their page panels
   - Tab bars, tab buttons, and tab panels, including nested tabs
   - Next/previous navigation buttons
   - Linkable sections and existing Copy Link controls
2. Preserve the visual design, CSS, content, accessibility, responsive behavior,
   exercises, quizzes, timers, media, forms, localStorage, and unrelated logic.
   Do not add a framework, npm package, build step, or other dependency.
3. Reuse these zero-config conventions wherever they already exist:
   - Page trigger: data-page="lesson1"
   - Matching page panel: class="page" id="page-lesson1"
   - Tab bar: class="tab-bar" data-group="l1tabs"
   - Tab button: class="tab-btn" data-tab="l1-intro"
   - Matching tab panel: class="tab-panel"
     data-panel-group="l1tabs" data-panel="l1-intro"
4. For non-standard markup, add only the minimum explicit attributes needed:
   - data-urlsync-page / data-urlsync-page-id
   - data-urlsync-tabs / data-urlsync-tab
   - data-urlsync-panel-group / data-urlsync-panel
   - data-urlsync-goto-tab="group:tabId"
   Do not rewrite otherwise working markup just to match the examples.
5. Give every linkable section a unique, stable id. Use href="#section-id" for
   normal anchor links, or data-urlsync-goto-section="section-id" for a button.
6. Preserve existing next/previous controls. Map non-standard controls with
   data-urlsync-goto-tab="group:tabId" when automatic detection is insufficient.
7. Reuse an existing share button when possible. If the page needs one, add:
   <button type="button" data-urlsync-copy>Copy Link</button>
8. Add these scripts exactly once, immediately before </body> and after the
   page's existing markup:
   <script src="https://cdn.jsdelivr.net/gh/javier1234559/url-sync@v0.3.0/url-sync.min.js"></script>
   <script>URLSync.init();</script>
9. Review existing page/tab URL or navigation handlers. Remove or adjust only
   code that conflicts with or duplicates URLSync. Keep unrelated behavior.
10. Do not modify, recreate, or inline the URLSync library itself. Do not use an
    unversioned CDN URL. If the HTML has no pages, tabs, or sections, do not
    invent UI; integrate only the applicable features.

Verify the finished HTML:
- No console errors
- Page clicks update ?page=...
- Tab clicks append &tab=... in visible nesting order
- Hidden pages and inactive nested tabs are omitted from the URL
- Section links use #section-id
- Direct deep links and refresh restore the correct page/tab/section
- Back/Forward restores prior UI states
- Copy Link copies the complete current URL
- Invalid or legacy URL values do not crash the page
- Existing exercises and unrelated interactions still work

Finally, report the files changed, attributes/scripts added, conflicting logic
adjusted, and verification results.
```

### Short AI prompt

Use this shorter version when the HTML already follows the conventions:

```text
Integrate URLSync.js v0.3.0 into the attached HTML using this exact CDN:
https://cdn.jsdelivr.net/gh/javier1234559/url-sync@v0.3.0/url-sync.min.js
Make the changes directly while preserving the UI and unrelated logic. Reuse
data-page/#page-*, .tab-bar[data-group], .tab-btn[data-tab], and
.tab-panel[data-panel-group][data-panel]. Add minimal data-urlsync-* attributes
only when automatic detection is insufficient. Add the CDN script followed by
URLSync.init() exactly once before </body>. Pages/tabs use query parameters and
sections use native hashes. Verify direct links, refresh, Copy Link, and browser
Back/Forward, then report the changes and test results.
```

---

## API

```js
URLSync.init(options?);   // start listening + sync from URL
URLSync.destroy();        // remove listeners
URLSync.getState();       // { page, tabs, section }
URLSync.setState(state, { replace?: boolean });
URLSync.copyLink();       // Promise<boolean>
URLSync.version;          // "0.3.0"
```

### Options

| Option | Default | Description |
| --- | --- | --- |
| `pageKey` | `"page"` | Query key for the active page |
| `tabKey` | `"tab"` | Repeatable query key for active tabs |
| `tabPrefix` | `"tab."` | Legacy v0.1 tab-group prefix |
| `sectionKey` | `"section"` | Legacy v0.1 section key |
| `pageIdPrefix` | `"page-"` | DOM id prefix for pages |
| `pageActiveClass` | `"active"` | Active class on pages |
| `tabActiveClass` | `"active"` | Active class on tabs/panels |
| `scrollBehavior` | `"smooth"` | `scrollTo` behavior |
| `scrollOffset` | `0` | Extra offset (px) when scrolling to sections |
| `replaceOnInit` | `true` | Use `replaceState` when seeding the initial URL |
| `syncOnInit` | `true` | Apply URL state (or seed from DOM) on init |
| `debug` | `false` | `console.log` traces |

Calling `init()` more than once is safe — listeners are not duplicated.

---

## Migrating from inline `showPage` / `switchTab`

If your page already has:

```js
function showPage(id) { /* toggle .page.active */ }
document.addEventListener('click', function (e) {
  var btn = e.target.closest('[data-page]');
  if (btn) showPage(btn.getAttribute('data-page'));
});
```

You can either:

1. **Replace** that navigation with `URLSync.init()` (recommended for new pages), or
2. **Keep both** — URLSync writes the URL; your handlers can keep doing UI work. URL writes are skipped when state is unchanged, so double-handling is usually fine.

Minimal migration:

```html
<script src="url-sync.min.js"></script>
<script>
  // Remove or keep your old showPage/switchTab handlers
  URLSync.init();
</script>
```

Deep link example after migration:

```
phase1-bascom.html?page=lesson1&tab=l1-classroom
```

---

## Hosting (GitHub Pages + jsDelivr)

Publish this folder (or the whole repo) to GitHub, then tag a release:

```bash
git tag v0.3.0
git push origin v0.3.0
```

**jsDelivr (prefer a version tag — avoids bad cache):**

```html
<script src="https://cdn.jsdelivr.net/gh/javier1234559/url-sync@v0.3.0/url-sync.min.js"></script>
```

**GitHub raw / Pages:**

```html
<script src="https://javier1234559.github.io/url-sync/url-sync.min.js"></script>
```

---

## Design principles

- Small, readable, copy-paste friendly
- No build / no npm / no framework
- Browser APIs only
- Convention over configuration
- Zero config for the common case

---

## License

Personal utility — use freely in your own HTML projects.
