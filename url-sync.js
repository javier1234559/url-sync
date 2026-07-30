/**
 * URLSync.js — Personal utility for syncing UI state (pages, tabs, sections)
 * with the URL on static HTML pages. Zero dependencies.
 *
 * URL format:  ?page=lesson1&tab=l1-classroom#exercise-1
 *
 * Usage:
 *   <script src="url-sync.min.js"></script>
 *   <script>URLSync.init();</script>
 */
(function (global) {
  'use strict';

  var VERSION = '0.3.0';
  var DEFAULTS = {
    pageKey: 'page',
    tabKey: 'tab',
    tabPrefix: 'tab.',
    sectionKey: 'section',
    pageSelector: '[data-page]',
    pageIdPrefix: 'page-',
    pageActiveClass: 'active',
    navActiveClass: 'active',
    tabBarSelector: '.tab-bar[data-group]',
    tabBtnSelector: '.tab-btn[data-tab]',
    tabPanelSelector: '.tab-panel',
    tabActiveClass: 'active',
    scrollBehavior: 'smooth',
    scrollOffset: 0,
    replaceOnInit: true,
    syncOnInit: true,
    debug: false
  };

  var cfg = null;
  var bound = false;
  var applying = false;
  var handlers = {
    click: null,
    hashchange: null
  };

  /* ------------------------------------------------------------------ */
  /*  Helpers                                                           */
  /* ------------------------------------------------------------------ */

  function log() {
    if (cfg && cfg.debug && global.console) {
      console.log.apply(console, ['[URLSync]'].concat([].slice.call(arguments)));
    }
  }

  function extend(target) {
    for (var i = 1; i < arguments.length; i++) {
      var src = arguments[i];
      if (!src) continue;
      for (var k in src) {
        if (Object.prototype.hasOwnProperty.call(src, k) && src[k] !== undefined) {
          target[k] = src[k];
        }
      }
    }
    return target;
  }

  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }

  function qsa(sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  }

  function closest(el, sel) {
    if (!el) return null;
    if (el.closest) return el.closest(sel);
    while (el && el.nodeType === 1) {
      if (el.matches && el.matches(sel)) return el;
      el = el.parentElement;
    }
    return null;
  }

  /* ------------------------------------------------------------------ */
  /*  URL parse / serialize                                             */
  /* ------------------------------------------------------------------ */

  function emptyState() {
    return { page: null, tabs: {}, section: null };
  }

  function parseQuery(search) {
    var state = emptyState();
    var params = new URLSearchParams((search || '').replace(/^\?/, ''));
    state.page = params.get(cfg.pageKey) || null;

    var pageRoot = findPageElement(state.page) || document;
    var tabValues = params.getAll(cfg.tabKey);
    for (var i = 0; i < tabValues.length; i++) {
      var match = findTabById(tabValues[i], pageRoot);
      if (match) state.tabs[match.group] = tabValues[i];
    }

    // Also accept explicit legacy group keys in the query string.
    params.forEach(function (value, key) {
      if (key.indexOf(cfg.tabPrefix) === 0) {
        var group = key.slice(cfg.tabPrefix.length);
        if (group) state.tabs[group] = value;
      }
    });
    return state;
  }

  function parseLegacyHash(hash) {
    var state = { page: null, tabs: {}, section: null };
    var raw = (hash || '').replace(/^#/, '');
    if (!raw) return state;

    // Backward compatibility for v0.1 bookmarks:
    // #page=lesson1&tab.l1tabs=l1-classroom&section=exercise-1
    if (raw.indexOf('=') !== -1 || raw.indexOf('&') !== -1) {
      return parseLegacyKeyValueHash(raw);
    }

    // Backward compatibility for v0.2 route hashes:
    // #lesson1/l1-classroom/c-examples/@exercise-1
    var segments = raw.replace(/^\/+|\/+$/g, '').split('/');
    if (!segments[0]) return state;

    try {
      state.page = decodeURIComponent(segments.shift());
    } catch (e) {
      return state;
    }

    var pageRoot = findPageElement(state.page) || document;
    for (var i = 0; i < segments.length; i++) {
      var segment;
      try {
        segment = decodeURIComponent(segments[i]);
      } catch (e) {
        continue;
      }
      if (!segment) continue;

      if (segment.charAt(0) === '@') {
        state.section = segment.slice(1) || null;
        continue;
      }

      var match = findTabById(segment, pageRoot);
      if (match) {
        state.tabs[match.group] = segment;
      }
    }
    return state;
  }

  function parseLegacyKeyValueHash(raw) {
    var state = { page: null, tabs: {}, section: null };
    var parts = raw.split('&');
    for (var i = 0; i < parts.length; i++) {
      var pair = parts[i];
      if (!pair) continue;
      var eq = pair.indexOf('=');
      var key = eq === -1 ? pair : pair.slice(0, eq);
      var val = eq === -1 ? '' : pair.slice(eq + 1);
      try {
        key = decodeURIComponent(key);
        val = decodeURIComponent(val);
      } catch (e) {
        continue;
      }
      if (!key) continue;

      if (key === cfg.pageKey) {
        state.page = val || null;
      } else if (key === cfg.sectionKey) {
        state.section = val || null;
      } else if (key.indexOf(cfg.tabPrefix) === 0) {
        var group = key.slice(cfg.tabPrefix.length);
        if (group) state.tabs[group] = val;
      }
    }
    return state;
  }

  function serializeState(state) {
    var params = new URLSearchParams();
    if (state.page) {
      params.set(cfg.pageKey, state.page);
    }
    var groups = Object.keys(state.tabs || {});
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      var t = state.tabs[g];
      if (t) {
        params.append(cfg.tabKey, t);
      }
    }
    return params.toString();
  }

  function isLegacyHash(hash, hasQueryState) {
    if (!hash || hasQueryState) return false;
    var raw = hash.replace(/^#/, '');
    if (raw.indexOf('=') !== -1 || raw.indexOf('&') !== -1 || raw.indexOf('/') !== -1) {
      return true;
    }
    try {
      return !!findPageElement(decodeURIComponent(raw));
    } catch (e) {
      return false;
    }
  }

  function readStateFromURL() {
    var state = parseQuery(global.location.search || '');
    var hasQueryState = state.page || Object.keys(state.tabs).length > 0;
    var hash = global.location.hash || '';

    if (isLegacyHash(hash, hasQueryState)) {
      return parseLegacyHash(hash);
    }

    if (hash) {
      try {
        state.section = decodeURIComponent(hash.replace(/^#/, '')) || null;
      } catch (e) {
        state.section = null;
      }
    }
    return state;
  }

  function clearManagedQuery(params) {
    params.delete(cfg.pageKey);
    params.delete(cfg.tabKey);
    var legacyKeys = [];
    params.forEach(function (_, key) {
      if (key.indexOf(cfg.tabPrefix) === 0) legacyKeys.push(key);
    });
    for (var i = 0; i < legacyKeys.length; i++) params.delete(legacyKeys[i]);
  }

  function writeURL(state, replace) {
    var params = new URLSearchParams(global.location.search || '');
    clearManagedQuery(params);

    if (state.page) params.set(cfg.pageKey, state.page);
    var groups = Object.keys(state.tabs || {});
    for (var i = 0; i < groups.length; i++) {
      var tabId = state.tabs[groups[i]];
      if (tabId) params.append(cfg.tabKey, tabId);
    }

    var query = params.toString();
    var hash = state.section ? '#' + encodeURIComponent(state.section) : '';
    var url = global.location.pathname + (query ? '?' + query : '') + hash;
    var current = global.location.pathname + global.location.search + global.location.hash;
    if (url === current) return;

    applying = true;
    if (replace) {
      global.history.replaceState(null, '', url);
    } else {
      global.history.pushState(null, '', url);
    }
    applying = false;
    log('url →', (query ? '?' + query : '') + hash);
  }

  /* ------------------------------------------------------------------ */
  /*  Page adapter                                                      */
  /* ------------------------------------------------------------------ */

  function getPageIdFromTrigger(el) {
    if (!el) return null;
    if (el.hasAttribute('data-urlsync-page')) {
      return el.getAttribute('data-urlsync-page');
    }
    if (el.hasAttribute('data-page')) {
      return el.getAttribute('data-page');
    }
    return null;
  }

  function findPageElement(pageId) {
    if (!pageId) return null;
    var explicit = qs('[data-urlsync-page-id="' + cssEscape(pageId) + '"]');
    if (explicit) return explicit;
    return document.getElementById(cfg.pageIdPrefix + pageId);
  }

  function activatePage(pageId) {
    if (!pageId) return false;
    var page = findPageElement(pageId);
    if (!page) {
      log('page not found:', pageId);
      return false;
    }

    qsa('.page, [data-urlsync-page-id]').forEach(function (p) {
      p.classList.remove(cfg.pageActiveClass);
      if (p.hasAttribute('hidden')) p.hidden = true;
    });

    page.classList.add(cfg.pageActiveClass);
    if (page.hasAttribute('hidden') || page.hidden) page.hidden = false;

    // Sidebar / nav highlight (phase1 convention: .nav-item[data-page])
    qsa('.nav-item[data-page], [data-urlsync-nav][data-page], [data-urlsync-nav][data-urlsync-page]').forEach(function (n) {
      var target = n.getAttribute('data-urlsync-page') || n.getAttribute('data-page');
      n.classList.toggle(cfg.navActiveClass, target === pageId);
    });

    global.scrollTo(0, 0);
    log('page →', pageId);
    return true;
  }

  function getActivePage() {
    var active =
      qs('.page.' + cfg.pageActiveClass + '[id]') ||
      qs('[data-urlsync-page-id].' + cfg.pageActiveClass);
    if (!active) return null;
    if (active.hasAttribute('data-urlsync-page-id')) {
      return active.getAttribute('data-urlsync-page-id');
    }
    var id = active.id || '';
    if (id.indexOf(cfg.pageIdPrefix) === 0) {
      return id.slice(cfg.pageIdPrefix.length);
    }
    return id || null;
  }

  /* ------------------------------------------------------------------ */
  /*  Tab adapter (phase1 + ARIA + explicit)                            */
  /* ------------------------------------------------------------------ */

  function cssEscape(value) {
    if (global.CSS && CSS.escape) return CSS.escape(value);
    return String(value).replace(/([ !"#$%&'()*+,./:;<=>?@[\\\]^`{|}~])/g, '\\$1');
  }

  function findTabBar(group) {
    var explicit = qs('[data-urlsync-tabs="' + cssEscape(group) + '"]');
    if (explicit) return explicit;
    var bar = qs('.tab-bar[data-group="' + cssEscape(group) + '"]');
    if (bar) return bar;
    return qs('[role="tablist"][data-group="' + cssEscape(group) + '"]') ||
      qs('[role="tablist"][id="' + cssEscape(group) + '"]');
  }

  function getTabGroupFromBar(bar) {
    if (!bar) return null;
    return (
      bar.getAttribute('data-urlsync-tabs') ||
      bar.getAttribute('data-group') ||
      bar.id ||
      null
    );
  }

  function findTabById(tabId, root) {
    if (!tabId) return null;
    var bars = qsa(
      '.tab-bar[data-group], [data-urlsync-tabs], [role="tablist"][data-group], [role="tablist"][id]',
      root || document
    );
    for (var i = 0; i < bars.length; i++) {
      var bar = bars[i];
      var btn =
        bar.querySelector('.tab-btn[data-tab="' + cssEscape(tabId) + '"]') ||
        bar.querySelector('[data-urlsync-tab="' + cssEscape(tabId) + '"]') ||
        bar.querySelector('[role="tab"][data-tab="' + cssEscape(tabId) + '"]') ||
        bar.querySelector('[role="tab"][id="' + cssEscape(tabId) + '"]');
      var group = getTabGroupFromBar(bar);
      if (btn && group) return { group: group, button: btn, bar: bar };
    }
    return null;
  }

  function activateTab(group, tabId, options) {
    options = options || {};
    if (!group || !tabId) return false;

    var bar = findTabBar(group);
    if (!bar) {
      log('tab bar not found:', group);
      return false;
    }

    // Phase1 / explicit buttons
    var btn =
      bar.querySelector('.tab-btn[data-tab="' + cssEscape(tabId) + '"]') ||
      bar.querySelector('[data-urlsync-tab="' + cssEscape(tabId) + '"]') ||
      bar.querySelector('[role="tab"][data-tab="' + cssEscape(tabId) + '"]') ||
      bar.querySelector('[role="tab"][id="' + cssEscape(tabId) + '"]');

    if (!btn) {
      log('tab not found:', group, tabId);
      return false;
    }

    // Toggle buttons in this bar
    var buttons = qsa('.tab-btn[data-tab], [data-urlsync-tab], [role="tab"]', bar);
    buttons.forEach(function (b) {
      var isActive = b === btn;
      b.classList.toggle(cfg.tabActiveClass, isActive);
      if (b.hasAttribute('aria-selected')) {
        b.setAttribute('aria-selected', isActive ? 'true' : 'false');
      }
      if (b.hasAttribute('tabindex')) {
        b.setAttribute('tabindex', isActive ? '0' : '-1');
      }
    });

    // Panels: phase1 convention
    var panels = qsa(
      '.tab-panel[data-panel-group="' + cssEscape(group) + '"], ' +
        '[data-urlsync-panel-group="' + cssEscape(group) + '"]'
    );
    if (panels.length) {
      panels.forEach(function (p) {
        var panelId =
          p.getAttribute('data-panel') ||
          p.getAttribute('data-urlsync-panel') ||
          p.id;
        var isActive = panelId === tabId;
        p.classList.toggle(cfg.tabActiveClass, isActive);
        if ('hidden' in p) p.hidden = !isActive;
        if (p.hasAttribute('aria-hidden')) {
          p.setAttribute('aria-hidden', isActive ? 'false' : 'true');
        }
      });
    } else if (btn.getAttribute('aria-controls')) {
      // ARIA fallback: hide siblings of controlled panel
      var panelId = btn.getAttribute('aria-controls');
      var panel = document.getElementById(panelId);
      if (panel) {
        var parent = panel.parentElement;
        if (parent) {
          qsa('[role="tabpanel"]', parent).forEach(function (p) {
            var isActive = p.id === panelId;
            p.classList.toggle(cfg.tabActiveClass, isActive);
            p.hidden = !isActive;
            p.setAttribute('aria-hidden', isActive ? 'false' : 'true');
          });
        }
      }
    }

    if (options.scrollTop) global.scrollTo(0, 0);
    log('tab →', group, tabId);
    return true;
  }

  function isInActiveTabBranch(el, root) {
    var node = el.parentElement;
    while (node && node !== root) {
      var isPanel =
        node.classList.contains('tab-panel') ||
        node.hasAttribute('data-urlsync-panel') ||
        node.getAttribute('role') === 'tabpanel';
      if (
        isPanel &&
        (node.hidden || !node.classList.contains(cfg.tabActiveClass))
      ) {
        return false;
      }
      node = node.parentElement;
    }
    return true;
  }

  function getActiveTabs(pageId) {
    var tabs = {};
    var root = findPageElement(pageId || getActivePage()) || document;
    // Phase1 bars
    qsa('.tab-bar[data-group], [data-urlsync-tabs], [role="tablist"][data-group]', root).forEach(function (bar) {
      // Ignore tabs in inactive nested panels. This keeps the URL limited to
      // the visible navigation path instead of every default tab on the page.
      if (!isInActiveTabBranch(bar, root)) return;
      var group = getTabGroupFromBar(bar);
      if (!group) return;
      var active =
        bar.querySelector('.tab-btn.' + cfg.tabActiveClass + '[data-tab]') ||
        bar.querySelector('[data-urlsync-tab].' + cfg.tabActiveClass) ||
        bar.querySelector('[role="tab"][aria-selected="true"]') ||
        bar.querySelector('[role="tab"].' + cfg.tabActiveClass);
      if (!active) return;
      var tabId =
        active.getAttribute('data-urlsync-tab') ||
        active.getAttribute('data-tab') ||
        active.id;
      if (tabId) tabs[group] = tabId;
    });
    return tabs;
  }

  /* ------------------------------------------------------------------ */
  /*  Section / scroll                                                  */
  /* ------------------------------------------------------------------ */

  function findSection(sectionId) {
    if (!sectionId) return null;
    var el =
      qs('[data-urlsync-section="' + cssEscape(sectionId) + '"]') ||
      document.getElementById(sectionId);
    return el;
  }

  function scrollToSection(sectionId) {
    if (!sectionId) return false;
    var el = findSection(sectionId);
    if (!el) {
      log('section not found:', sectionId);
      return false;
    }
    var top = el.getBoundingClientRect().top + global.pageYOffset - (cfg.scrollOffset || 0);
    global.scrollTo({
      top: top,
      behavior: cfg.scrollBehavior || 'auto'
    });
    log('section →', sectionId);
    return true;
  }

  /* ------------------------------------------------------------------ */
  /*  State apply / collect                                             */
  /* ------------------------------------------------------------------ */

  function collectState() {
    return {
      page: getActivePage(),
      tabs: getActiveTabs(),
      section: null
    };
  }

  function applyState(state, options) {
    options = options || {};
    if (!state) return;

    applying = true;
    try {
      if (state.page) {
        activatePage(state.page);
      }

      var tabs = state.tabs || {};
      var groups = Object.keys(tabs);
      for (var i = 0; i < groups.length; i++) {
        activateTab(groups[i], tabs[groups[i]], { scrollTop: false });
      }

      if (state.section) {
        // Defer scroll so layout settles after page/tab switches
        var sectionId = state.section;
        global.setTimeout(function () {
          scrollToSection(sectionId);
        }, options.scrollDelay != null ? options.scrollDelay : 40);
      }
    } finally {
      applying = false;
    }
  }

  function syncFromURL(replace) {
    var queryState = parseQuery(global.location.search || '');
    var hasQueryState = queryState.page || Object.keys(queryState.tabs).length > 0;
    var legacy = isLegacyHash(global.location.hash || '', hasQueryState);
    var state = readStateFromURL();
    var hasAny =
      state.page ||
      state.section ||
      Object.keys(state.tabs).length > 0;

    if (!hasAny) {
      // Seed query from current DOM defaults so copy-link / bookmark work.
      var current = collectState();
      if (current.page || Object.keys(current.tabs).length) {
        writeURL(current, replace !== false);
      }
      return current;
    }

    // A native section-only URL still needs the current page/tab state in
    // the query so refresh and sharing can restore the complete UI.
    if (!state.page && Object.keys(state.tabs).length === 0) {
      var seeded = collectState();
      seeded.section = state.section;
      applyState(seeded);
      writeURL(seeded, replace !== false);
      return seeded;
    }

    applyState(state);
    if (legacy) {
      var normalized = collectState();
      normalized.section = state.section;
      writeURL(normalized, true);
    }
    return state;
  }

  /* ------------------------------------------------------------------ */
  /*  Click handling                                                    */
  /* ------------------------------------------------------------------ */

  /**
   * Resolve tab switch triggers that live OUTSIDE the tab bar
   * (phase1 pattern: data-l1tab, data-l2tab, data-l3tab, data-l1disc, …)
   * Convention: data-<groupWithoutSuffix>tab OR any data-* pointing at a known group.
   * Also supports data-urlsync-goto-tab="group:tabId".
   */
  function resolveExternalTabTrigger(el) {
    if (!el || !el.attributes) return null;

    // Explicit: data-urlsync-goto-tab="group:tab"
    if (el.hasAttribute('data-urlsync-goto-tab')) {
      var raw = el.getAttribute('data-urlsync-goto-tab') || '';
      var colon = raw.indexOf(':');
      if (colon > 0) {
        return { group: raw.slice(0, colon), tab: raw.slice(colon + 1) };
      }
    }

    // Explicit pair
    if (el.hasAttribute('data-urlsync-tab-group') && el.hasAttribute('data-urlsync-tab')) {
      return {
        group: el.getAttribute('data-urlsync-tab-group'),
        tab: el.getAttribute('data-urlsync-tab')
      };
    }

    // Scan attributes for data-<something> whose value matches a known tab in a known bar.
    // Prefer attributes that end with "tab" and map to a bar named that + "s"
    // e.g. data-l1tab="l1-classroom" → group "l1tabs"
    var attrs = el.attributes;
    for (var i = 0; i < attrs.length; i++) {
      var name = attrs[i].name;
      var value = attrs[i].value;
      if (name.indexOf('data-') !== 0) continue;
      if (
        name === 'data-page' ||
        name === 'data-tab' ||
        name === 'data-group' ||
        name === 'data-panel' ||
        name.indexOf('data-urlsync') === 0
      ) {
        continue;
      }

      var key = name.slice(5); // after "data-"
      if (!value) continue;

      // Heuristic: data-l1tab → try group "l1tabs", then "l1tab"
      var candidates = [];
      if (/tab$/i.test(key)) {
        candidates.push(key + 's'); // l1tab → l1tabs
        candidates.push(key);
      }
      // data-l1disc → l1disc
      candidates.push(key);
      // data-group-like names already covered by data-group on bars

      for (var c = 0; c < candidates.length; c++) {
        var group = candidates[c];
        var bar = findTabBar(group);
        if (!bar) continue;
        var btn =
          bar.querySelector('.tab-btn[data-tab="' + cssEscape(value) + '"]') ||
          bar.querySelector('[data-urlsync-tab="' + cssEscape(value) + '"]');
        if (btn) return { group: group, tab: value };
      }
    }
    return null;
  }

  function onClick(e) {
    if (applying) return;
    var target = e.target;
    if (!target || !target.closest) return;

    // Copy link
    var copyBtn = closest(target, '[data-urlsync-copy]');
    if (copyBtn) {
      e.preventDefault();
      copyLink().then(function (ok) {
        if (ok) {
          copyBtn.setAttribute('data-urlsync-copied', 'true');
          global.setTimeout(function () {
            copyBtn.removeAttribute('data-urlsync-copied');
          }, 1500);
        }
      });
      return;
    }

    // Section link: data-urlsync-section on clickable, or a[href="#id"]
    var sectionTrigger = closest(target, '[data-urlsync-goto-section]');
    if (sectionTrigger) {
      var sid = sectionTrigger.getAttribute('data-urlsync-goto-section');
      if (sid) {
        e.preventDefault();
        var st = collectState();
        st.section = sid;
        applyState(st);
        writeURL(st, false);
        return;
      }
    }

    // Page navigation
    var pageEl = closest(target, '[data-page], [data-urlsync-page]');
    if (pageEl) {
      // Don't treat tab buttons that also somehow have data-page oddly — pages win only if no tab-btn
      if (!closest(target, '.tab-btn, [role="tab"], [data-urlsync-tab]')) {
        var pageId = getPageIdFromTrigger(pageEl);
        if (pageId) {
          var pageState = collectState();
          pageState.page = pageId;
          // Clear section when changing page; keep tabs that still exist
          pageState.section = null;
          activatePage(pageId);
          // Refresh tabs from newly visible DOM
          pageState.tabs = getActiveTabs();
          writeURL(pageState, false);
          return;
        }
      }
    }

    // Tab button inside a bar
    var tabBtn = closest(target, '.tab-btn[data-tab], [data-urlsync-tab], [role="tab"]');
    if (tabBtn) {
      var bar = closest(tabBtn, '.tab-bar[data-group], [data-urlsync-tabs], [role="tablist"]');
      if (bar) {
        var group = getTabGroupFromBar(bar);
        var tabId =
          tabBtn.getAttribute('data-urlsync-tab') ||
          tabBtn.getAttribute('data-tab') ||
          tabBtn.id;
        if (group && tabId) {
          activateTab(group, tabId, { scrollTop: false });
          var tabState = collectState();
          tabState.tabs[group] = tabId;
          tabState.section = null;
          writeURL(tabState, false);
          return;
        }
      }
    }

    // External next/prev tab triggers (data-l1tab etc.)
    var extHost = closest(target, '[data-l1tab], [data-l2tab], [data-l3tab], [data-l1disc], [data-l2disc], [data-urlsync-goto-tab], [data-urlsync-tab-group]');
    // Broader: any element with a matching external tab attr
    if (!extHost) {
      var candidate = closest(target, '[data-page]') ? null : closest(target, 'button, a, [role="button"]');
      if (candidate) {
        var resolved = resolveExternalTabTrigger(candidate);
        if (resolved) {
          activateTab(resolved.group, resolved.tab, { scrollTop: true });
          var extState = collectState();
          extState.tabs[resolved.group] = resolved.tab;
          extState.section = null;
          writeURL(extState, false);
          return;
        }
      }
    } else {
      var resolved2 = resolveExternalTabTrigger(extHost);
      if (resolved2) {
        activateTab(resolved2.group, resolved2.tab, { scrollTop: true });
        var extState2 = collectState();
        extState2.tabs[resolved2.group] = resolved2.tab;
        extState2.section = null;
        writeURL(extState2, false);
      }
    }
  }

  function onURLChange() {
    if (applying) return;
    log('urlchange');
    syncFromURL(true);
  }

  /* ------------------------------------------------------------------ */
  /*  Public API                                                        */
  /* ------------------------------------------------------------------ */

  function init(options) {
    cfg = extend({}, DEFAULTS, options || {});

    if (bound) {
      // Re-init: refresh config and re-sync, keep listeners
      if (cfg.syncOnInit) syncFromURL(cfg.replaceOnInit);
      return api;
    }

    handlers.click = onClick;
    handlers.hashchange = onURLChange;
    document.addEventListener('click', handlers.click, false);
    global.addEventListener('hashchange', handlers.hashchange, false);
    // popstate covers pushState back/forward when hashchange may not fire in some browsers
    global.addEventListener('popstate', handlers.hashchange, false);
    bound = true;

    function run() {
      if (cfg.syncOnInit) syncFromURL(cfg.replaceOnInit);
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', run);
    } else {
      run();
    }

    log('init', VERSION);
    return api;
  }

  function destroy() {
    if (!bound) return;
    document.removeEventListener('click', handlers.click, false);
    global.removeEventListener('hashchange', handlers.hashchange, false);
    global.removeEventListener('popstate', handlers.hashchange, false);
    handlers.click = null;
    handlers.hashchange = null;
    bound = false;
    cfg = null;
    log('destroyed');
  }

  function getState() {
    var fromURL = readStateFromURL();
    var fromDom = collectState();
    return {
      page: fromURL.page || fromDom.page,
      tabs: extend({}, fromDom.tabs, fromURL.tabs),
      section: fromURL.section || null
    };
  }

  function setState(state, options) {
    options = options || {};
    var next = extend({ page: null, tabs: {}, section: null }, collectState(), state || {});
    if (state && state.tabs) {
      next.tabs = extend({}, collectState().tabs, state.tabs);
    }
    applyState(next, options);
    writeURL(next, options.replace === true);
    return next;
  }

  function copyLink() {
    // Ensure query and section hash reflect current UI before copying.
    var state = collectState();
    var fromURL = readStateFromURL();
    if (fromURL.section) state.section = fromURL.section;
    writeURL(state, true);

    var url = global.location.href;
    if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(url).then(
        function () {
          log('copied', url);
          return true;
        },
        function () {
          return fallbackCopy(url);
        }
      );
    }
    return Promise.resolve(fallbackCopy(url));
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      log('copied (fallback)', text);
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  var api = {
    version: VERSION,
    init: init,
    destroy: destroy,
    getState: getState,
    setState: setState,
    copyLink: copyLink,
    // Exposed for advanced / testing use
    parseHash: function (h) {
      if (!cfg) cfg = extend({}, DEFAULTS);
      return parseLegacyHash(h);
    },
    parseQuery: function (search) {
      if (!cfg) cfg = extend({}, DEFAULTS);
      return parseQuery(search);
    },
    serializeState: function (s) {
      if (!cfg) cfg = extend({}, DEFAULTS);
      return serializeState(s);
    },
    applyState: applyState
  };

  global.URLSync = api;
})(typeof window !== 'undefined' ? window : this);
