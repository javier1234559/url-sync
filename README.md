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
<script src="https://cdn.jsdelivr.net/gh/OWNER/REPO@v0.3.0/url-sync.min.js"></script>
<script>
  URLSync.init();
</script>
```

Replace `OWNER` and `REPO` with your GitHub username and repository name.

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

  <script src="https://cdn.jsdelivr.net/gh/USER/REPO@version/url-sync.min.js"></script>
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
Replace the values in `[BRACKETS]` before sending it.

```text
Bạn là coding agent. Hãy tích hợp URLSync.js v0.3.0 vào file HTML của tôi.

File cần sửa:
- HTML: [ĐƯỜNG_DẪN_FILE_HTML]
- URLSync script: [ĐƯỜNG_DẪN_LOCAL_HOẶC_CDN_URL]

Mục tiêu:
- Đồng bộ page và tab với query parameters.
- Dùng hash chuẩn của trình duyệt cho section.
- Hỗ trợ deep link, refresh, Copy Link và browser Back/Forward.
- URL kết quả có dạng:
  ?page=lesson1&tab=l1-classroom&tab=c-examples#exercise-1

Yêu cầu thực hiện:
1. Đọc và phân tích toàn bộ HTML, đặc biệt là navigation, page panels,
   tab buttons, tab panels, next/previous buttons và section IDs.
2. Giữ nguyên giao diện, CSS, nội dung bài học, exercise logic, localStorage,
   timer, quiz và các tính năng không liên quan.
3. Không cài framework, npm package hoặc dependency khác.
4. Nếu markup hiện tại đã theo convention bên dưới thì tái sử dụng, không thêm
   attribute dư thừa:
   - Page trigger: data-page="lesson1"
   - Page panel: id="page-lesson1" và class="page"
   - Tab bar: class="tab-bar" data-group="l1tabs"
   - Tab button: class="tab-btn" data-tab="l1-intro"
   - Tab panel: class="tab-panel"
     data-panel-group="l1tabs" data-panel="l1-intro"
5. Với markup không theo convention, ưu tiên thêm data-urlsync-* tối thiểu
   thay vì viết lại HTML:
   - data-urlsync-page / data-urlsync-page-id
   - data-urlsync-tabs / data-urlsync-tab
   - data-urlsync-panel-group / data-urlsync-panel
   - data-urlsync-goto-tab="group:tabId"
6. Section phải có id ổn định. Link tới section dùng href="#section-id"
   hoặc data-urlsync-goto-section="section-id".
7. Nếu trang cần nút chia sẻ, thêm:
   <button type="button" data-urlsync-copy>Copy Link</button>
   Không thêm nút nếu trang đã có chức năng tương đương.
8. Thêm script ngay trước </body>, chỉ một lần:
   <script src="[ĐƯỜNG_DẪN_LOCAL_HOẶC_CDN_URL]"></script>
   <script>URLSync.init();</script>
9. Kiểm tra JavaScript navigation hiện có. Chỉ loại bỏ hoặc điều chỉnh handler
   bị xung đột/trùng chức năng với URLSync; không xóa logic không liên quan.
10. Không thay đổi URLSync.js hoặc url-sync.min.js.

Sau khi sửa, hãy kiểm tra:
- Click page cập nhật ?page=...
- Click tab cập nhật &tab=...
- Nested tab tạo nhiều &tab=... theo đúng thứ tự
- Section dùng #section-id
- Refresh khôi phục đúng UI
- Back/Forward hoạt động
- URL cũ hoặc giá trị không hợp lệ không làm trang bị crash

Cuối cùng, báo cáo ngắn:
- Những file đã sửa
- Những attribute/script đã thêm
- Logic cũ nào đã điều chỉnh và lý do
- Kết quả kiểm tra
```

### Short AI prompt

Use this shorter version when the HTML already follows the conventions:

```text
Tích hợp URLSync.js v0.3.0 vào [FILE_HTML] bằng script
[LOCAL_OR_CDN_URL]. Giữ nguyên UI và toàn bộ logic không liên quan.
Tái sử dụng data-page, #page-*, .tab-bar[data-group],
.tab-btn[data-tab], và .tab-panel[data-panel-group][data-panel].
Chỉ thêm data-urlsync-* khi markup hiện tại không đủ rõ.
Page/tab dùng query parameters; section dùng hash:
?page=lesson1&tab=l1-classroom#exercise-1.
Khởi tạo URLSync.init() đúng một lần trước </body>, xử lý handler navigation
bị trùng nếu có, rồi kiểm tra deep link, refresh và Back/Forward.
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
<script src="https://cdn.jsdelivr.net/gh/OWNER/REPO@v0.3.0/url-sync.min.js"></script>
```

**GitHub raw / Pages:**

```html
<script src="https://OWNER.github.io/REPO/url-sync.min.js"></script>
```

Replace `OWNER` / `REPO` with your GitHub user and repository name.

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
