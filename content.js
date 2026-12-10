// content.js — sidebar rows + custom inbox tabs, driven by BGS settings (settings.js)
(function () {
  var ROW_PREFIX = "bgs-row-";
  var TAB_CLASS = "bgs-tab";
  var OWN_STRIP_ID = "bgs-strip";

  function listRoot() {
    return document.getElementsByClassName("TK")[0];
  }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // Gmail hash encodes spaces as "+" (e.g. #search/is:unread+has:attachment).
  function canonicalHash() {
    try {
      return decodeURIComponent(location.hash || "").replace(/\+/g, " ");
    } catch (e) {
      return location.hash || "";
    }
  }
  function searchHash(query) {
    return "#search/" + encodeURIComponent(query);
  }

  var unreadShortcutDeadline = 0;
  function resetUnreadShortcut() {
    unreadShortcutDeadline = 0;
  }

  window.addEventListener("blur", resetUnreadShortcut);
  window.addEventListener("focusin", resetUnreadShortcut, true);
  window.addEventListener("pointerdown", resetUnreadShortcut, true);
  window.addEventListener("keydown", function (event) {
    var pending = performance.now() < unreadShortcutDeadline;
    resetUnreadShortcut();
    if (event.key !== "g" && event.key !== "u") return;
    if (event.repeat || event.isComposing || event.ctrlKey || event.altKey ||
        event.metaKey || event.shiftKey || event.defaultPrevented) return;
    var target = event.composedPath()[0];
    if (target instanceof Element && (target.isContentEditable ||
        target.closest('input, textarea, select, [role="textbox"], [role="combobox"], [role="searchbox"]'))) return;

    if (event.key === "g") {
      // Gmail also needs the prefix for its own shortcuts, including g then i.
      unreadShortcutDeadline = performance.now() + 1000;
    } else if (pending) {
      event.preventDefault();
      event.stopImmediatePropagation();
      window.location.hash = searchHash("is:unread");
    }
  }, true);

  function itemActive(item) {
    return !!item.query && canonicalHash() === "#search/" + item.query;
  }

  // Decide icon color based on Gmail theme. On light backgrounds use #454746,
  // on dark backgrounds keep icons white for sufficient contrast.
  function computeIconColor() {
    try {
      var label = document.querySelector(".TK .aim .nU");
      var cs = label && window.getComputedStyle(label);
      if (cs) {
        var m = (cs.color || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
        if (m) {
          var r = parseInt(m[1], 10), g = parseInt(m[2], 10), b = parseInt(m[3], 10);
          var brightness = (r * 299 + g * 587 + b * 114) / 1000; // 0..255
          if (brightness > 200) return "#ffffff";
        }
      }
    } catch (e) {}
    return "#454746";
  }

  function applyIconThemeVar() {
    try {
      document.documentElement.style.setProperty("--bgs-icon", computeIconColor());
    } catch (e) {}
  }

  function debounce(fn, wait) {
    var t = null;
    return function () {
      if (t) clearTimeout(t);
      var args = arguments, self = this;
      t = setTimeout(function () { fn.apply(self, args); }, wait);
    };
  }

  var cachedSettings = null;
  async function getItems() {
    if (!cachedSettings) cachedSettings = await BGS.get();
    return cachedSettings.items;
  }
  function invalidateSettings() {
    cachedSettings = null;
  }

  // Wait until the sidebar stops changing before inserting (prevents flicker/dupes)
  async function waitForStableTK(maxMs, probeEvery, stableNeeded) {
    maxMs = maxMs || 2000; probeEvery = probeEvery || 150; stableNeeded = stableNeeded || 4;
    var start = Date.now(), lastSig = null, stable = 0;
    while (Date.now() - start < maxMs) {
      var root = listRoot();
      if (!root) { await sleep(probeEvery); continue; }
      var labels = Array.from(root.querySelectorAll(".aim .nU"))
        .slice(0, 8)
        .map(function (s) { return (s.textContent || "").trim(); })
        .join("|");
      var sig = root.childElementCount + ":" + labels;
      if (sig === lastSig) {
        if (++stable >= stableNeeded) return root;
      } else {
        stable = 0;
        lastSig = sig;
      }
      await sleep(probeEvery);
    }
    return listRoot();
  }

  // ---------------------------------------------------------------------------
  // Sidebar rows
  // Key selector reference:
  // - Sidebar root: `.TK`
  // - Row container: `.aim` (active gets `.ain`)
  // - Inner wrapper: `.TO` (active adds `.nZ.aiq`)
  // - Row parts: icon box `.qj`, content `.aio`, label `.nU`, right `.nL`
  // ---------------------------------------------------------------------------

  var SVG_PATHS = {
    star: "M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z",
    // Material "mark_email_unread"
    unread:
      "M22 8.98V18c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2h10.1c-.06.32-.1.66-.1 1 0 1.48.65 2.79 1.67 3.71L12 11 4 6v2l8 5 5.3-3.32c.54.2 1.1.32 1.7.32 1.13 0 2.16-.39 3-1.02zM16 5c0 1.66 1.34 3 3 3s3-1.34 3-3-1.34-3-3-3-3 1.34-3 3z",
  };

  // Icon glyph (svg star / unread envelope, or a color dot). Shared by sidebar rows and tabs.
  function buildGlyph(item, size) {
    var kind = item.icon === "star" || item.icon === "unread" ? item.icon : "dot";
    var g;
    if (kind === "dot") {
      g = document.createElement("span");
      g.className = "bgs-dot";
    } else {
      var svgNS = "http://www.w3.org/2000/svg";
      g = document.createElementNS(svgNS, "svg");
      g.setAttribute("viewBox", "0 0 24 24");
      g.setAttribute("width", String(size));
      g.setAttribute("height", String(size));
      var path = document.createElementNS(svgNS, "path");
      path.setAttribute("d", SVG_PATHS[kind]);
      path.setAttribute("fill", "currentColor");
      g.appendChild(path);
    }
    g.classList.add("bgs-glyph");
    g.style.color = item.color || "var(--bgs-icon, #454746)";
    return g;
  }

  function buildIcon(item) {
    var icon = document.createElement("div");
    icon.className = "qj";
    if (item.icon === "unread") return icon; // Gmail default sprite box, matches original Unread row
    icon.classList.add("bgs");
    icon.style.background = "none";
    icon.style.backgroundImage = "none";
    icon.style.display = "flex";
    icon.style.alignItems = "center";
    icon.style.justifyContent = "center";
    icon.appendChild(buildGlyph(item, 18));
    return icon;
  }

  function buildSidebarRow(item) {
    var active = itemActive(item);

    var m = document.createElement("div");
    m.id = ROW_PREFIX + item.id;
    m.className = active ? "aim ain" : "aim";

    var i1 = document.createElement("div");
    i1.className = active ? "TO aS3 nZ aiq" : "TO aS3";
    i1.setAttribute("data-tooltip", item.name);
    i1.setAttribute("data-tooltip-align", "r");

    var i2 = document.createElement("div");
    i2.className = "TN UKr6le";

    var icon = buildIcon(item);

    var wrap = document.createElement("div");
    wrap.className = "aio UKr6le";
    var span = document.createElement("span");
    span.className = "nU";

    var a = document.createElement("a");
    a.className = "J-Ke n0";
    a.href = searchHash(item.query);
    a.target = "_top";
    a.setAttribute("aria-label", item.name);
    // Anchor hidden from tab order; container is the focusable link
    a.setAttribute("tabindex", "-1");
    a.setAttribute("aria-hidden", "true");
    a.setAttribute("draggable", "false");
    a.textContent = item.name;

    m.setAttribute("role", "link");
    m.setAttribute("tabindex", "0");
    m.setAttribute("aria-label", item.name);
    m.addEventListener("click", function (e) {
      e.preventDefault();
      window.location.hash = a.hash;
    });
    m.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        window.location.hash = a.hash;
      }
    });

    span.appendChild(a);
    var right = document.createElement("div");
    right.className = "nL aif";

    wrap.appendChild(span);
    i2.appendChild(icon);
    i2.appendChild(wrap);
    i2.appendChild(right);
    i1.appendChild(i2);
    m.appendChild(i1);
    return m;
  }

  // Find the first user label row (top of the Labels section)
  function firstLabelRow(list) {
    if (!list) return null;
    var anchors = list.querySelectorAll('a.J-Ke.n0[href*="#label/"]');
    for (var i = 0; i < anchors.length; i++) {
      var aim = anchors[i].closest && anchors[i].closest(".aim");
      if (aim && aim.parentNode === list) return aim;
    }
    return null;
  }

  function ourSidebarRows(list) {
    return Array.from(list.children).filter(function (el) {
      return el.id && el.id.indexOf(ROW_PREFIX) === 0;
    });
  }

  function sidebarSig(items) {
    return items.map(function (it) { return it.id + ":" + it.name + ":" + (it.color || "") + ":" + it.query; }).join("|");
  }

  var isReconciling = false;
  async function ensureSidebarRows() {
    if (isReconciling) return;
    var list = listRoot();
    if (!list) return;
    isReconciling = true;
    try {
      var items = await getItems();
      var desired = items.filter(function (it) {
        return it.enabled && (it.placement === "sidebar" || it.placement === "both") && it.query;
      });

      // If the set/content changed, rebuild from scratch (rare: options edits)
      var existing = ourSidebarRows(list);
      var existingSig = existing.map(function (el) { return el.getAttribute("data-bgs-sig"); }).join("|");
      var want = desired.map(function (it) { return it.id + ":" + it.name + ":" + (it.color || "") + ":" + it.query; });
      if (existingSig !== want.join("|")) {
        existing.forEach(function (el) { el.remove(); });
        var topLabel = firstLabelRow(list);
        desired.forEach(function (it, i) {
          var row = buildSidebarRow(it);
          row.setAttribute("data-bgs-sig", want[i]);
          if (topLabel) list.insertBefore(row, topLabel);
          else list.appendChild(row);
        });
      }
      applyIconThemeVar();
    } catch (e) {
      // swallow to avoid impacting page
    } finally {
      isReconciling = false;
    }
  }

  async function refreshActiveStates() {
    var items = await getItems();
    items.forEach(function (it) {
      var el = document.getElementById(ROW_PREFIX + it.id);
      if (!el) return;
      var active = itemActive(it);
      el.classList.toggle("ain", active);
      var inner = el.firstElementChild;
      if (inner) {
        inner.classList.toggle("nZ", active);
        inner.classList.toggle("aiq", active);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // Inbox tabs
  // Native strip markup (observed, Gmail 2026):
  //   div.aKh > table.aKk > tbody > tr.aAA[role=tablist]
  //     > td.aRz.J-KU[role=heading] > div.aAy[role=tab] (+.J-KU-KO when selected)
  //       > div.aKu.aKo.aKq, div.aKo, div.aKu.aKo.aKr, div.aKp (icon slot),
  //         div.aKw > div.aKy > div.aKx > div.aKz (label), div.aKv ; div.aKn ; div.aKs
  // Gmail only renders the strip when >=1 category besides Primary is enabled.
  // When it is absent we render the same markup ourselves (#bgs-strip) so Gmail's
  // own CSS styles it, and keep it on inbox + our search views.
  // ---------------------------------------------------------------------------

  function el(tag, cls) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    return e;
  }

  // Build one <td> tab cell. opts: { hash, active, iconClass, id }
  function buildTabCell(item, opts) {
    opts = opts || {};
    var active = !!opts.active;
    var hash = opts.hash || searchHash(item.query);

    var td = el("td", "aRz J-KU bgs-td");
    td.setAttribute("role", "heading");
    td.setAttribute("aria-level", "3");

    var tab = el("div", "aAy " + TAB_CLASS + (active ? " J-KU-KO bgs-tab-active" : "") + (opts.iconClass ? " " + opts.iconClass + "-aLe" : ""));
    tab.setAttribute("role", "tab");
    tab.setAttribute("tabindex", "0");
    tab.setAttribute("aria-selected", active ? "true" : "false");
    tab.setAttribute("aria-label", item.name);
    tab.setAttribute("data-bgs-id", opts.id || item.id);
    if (item.color) tab.style.setProperty("--bgs-tab-color", item.color);

    tab.appendChild(el("div", "aKu aKo aKq"));
    tab.appendChild(el("div", "aKo"));
    tab.appendChild(el("div", "aKu aKo aKr"));
    var iconSlot = el("div", "aKp" + (opts.iconClass ? " " + opts.iconClass + "-aLf" : ""));
    if (!opts.iconClass) iconSlot.appendChild(buildGlyph(item, 20));
    tab.appendChild(iconSlot);

    var w = el("div", "aKw"), y = el("div", "aKy"), x = el("div", "aKx");
    var label = el("div", "aKz bgs-tab-label");
    label.textContent = item.name;
    label.setAttribute("data-tooltip", item.query || "");
    label.setAttribute("data-tooltip-align", "t,l");
    x.appendChild(label);
    y.appendChild(x);
    y.appendChild(el("div", "aKv"));
    w.appendChild(y);
    tab.appendChild(w);
    tab.appendChild(el("div", "aKn"));
    tab.appendChild(el("div", "aKs"));

    function go(e) {
      e.preventDefault();
      e.stopPropagation();
      window.location.hash = hash;
    }
    tab.addEventListener("click", go);
    tab.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") go(e);
    });

    td.appendChild(tab);
    return td;
  }

  // Inbox category strip only. (div[role=tablist] elsewhere is the right-side add-ons panel.)
  function nativeTablist() {
    var rows = document.querySelectorAll('table.aKk tr[role="tablist"]');
    for (var i = 0; i < rows.length; i++) {
      if (!rows[i].closest("#" + OWN_STRIP_ID)) return rows[i];
    }
    return null;
  }

  // Gmail positions its toolbar/chips with JS-computed fixed offsets; a resize
  // makes it re-measure the main pane (including our .aKh strip).
  function nudgeLayout() {
    setTimeout(function () { window.dispatchEvent(new Event("resize")); }, 0);
  }

  function removeOwnStrip() {
    var s = document.getElementById(OWN_STRIP_ID);
    if (s) { s.remove(); nudgeLayout(); }
  }
  function removeInjectedTabs() {
    document.querySelectorAll("td.bgs-td").forEach(function (td) {
      if (!td.closest("#" + OWN_STRIP_ID)) td.remove();
    });
  }

  function onInbox() {
    return canonicalHash().indexOf("#inbox") === 0;
  }

  function tabsSig(tabItems) {
    return tabItems
      .map(function (it) {
        return it.id + ":" + it.name + ":" + (it.color || "") + ":" + it.query + ":" + (itemActive(it) ? 1 : 0);
      })
      .join("|");
  }

  async function ensureTabs() {
    var items = await getItems();
    var tabItems = items.filter(function (it) {
      return it.enabled && (it.placement === "tab" || it.placement === "both") && it.query;
    });
    if (!tabItems.length) {
      removeInjectedTabs();
      removeOwnStrip();
      return;
    }

    var native = nativeTablist();
    if (native) {
      removeOwnStrip();
      var sig = tabsSig(tabItems);
      if (native.getAttribute("data-bgs-sig") === sig) return; // idempotent
      removeInjectedTabs();
      tabItems.forEach(function (it) {
        native.appendChild(buildTabCell(it, { active: itemActive(it) }));
      });
      native.setAttribute("data-bgs-sig", sig);
      return;
    }

    // No native strip. Show ours on the inbox and on our own search views only.
    var anyActive = tabItems.some(itemActive);
    if (!anyActive && !onInbox()) {
      removeOwnStrip();
      return;
    }
    var main = document.querySelector('div[role="main"]');
    if (!main) return;
    var sig2 = "own:" + (onInbox() ? 1 : 0) + ":" + tabsSig(tabItems);
    var strip = document.getElementById(OWN_STRIP_ID);
    if (strip && strip.getAttribute("data-bgs-sig") === sig2 && main.contains(strip)) return;
    removeOwnStrip();

    strip = el("div", "aKh");
    strip.id = OWN_STRIP_ID;
    strip.setAttribute("data-bgs-sig", sig2);
    var table = el("table", "aKk"), tbody = el("tbody"), tr = el("tr", "aAA J-KU-Jg J-KU-Jg-K9");
    tr.setAttribute("role", "tablist");
    tr.appendChild(
      buildTabCell(
        { id: "__primary", name: "Primary", query: "", color: null },
        { hash: "#inbox", active: onInbox(), iconClass: "aIf", id: "__primary" }
      )
    );
    tabItems.forEach(function (it) {
      tr.appendChild(buildTabCell(it, { active: itemActive(it) }));
    });
    tbody.appendChild(tr);
    table.appendChild(tbody);
    strip.appendChild(table);
    main.insertBefore(strip, main.firstChild);
    nudgeLayout();
  }

  // Gmail rebuilds the main pane asynchronously after navigation; retry a few times.
  function ensureTabsWithRetries() {
    [0, 300, 900, 1800].forEach(function (ms) {
      setTimeout(ensureTabs, ms);
    });
  }


  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------

  var reconcileDebounced = debounce(function () {
    ensureSidebarRows();
    refreshActiveStates();
    ensureTabsWithRetries();
  }, 200);

  async function boot() {
    var list = await waitForStableTK();
    if (!list) return;
    await ensureSidebarRows();
    await refreshActiveStates();
    applyIconThemeVar();
    ensureTabsWithRetries();

    window.addEventListener("hashchange", function () {
      refreshActiveStates();
      ensureSidebarRows();
      ensureTabsWithRetries();
      applyIconThemeVar();
    });

    // Post-boot reconcile to catch late UI shifts
    setTimeout(function () {
      ensureSidebarRows();
      ensureTabs();
      applyIconThemeVar();
    }, 1200);

    // Guard: Gmail occasionally rebuilds the tab strip without a hashchange.
    // ponytail: cheap 3s poll instead of a MutationObserver on the whole main pane.
    setInterval(ensureTabs, 3000);

    // Live-update on options changes
    try {
      if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener(function (changes, area) {
          if (area === "sync" && changes && changes[BGS.STORAGE_KEY]) {
            invalidateSettings();
            reconcileDebounced();
          }
        });
      }
    } catch (e) {}
  }

  if (document.readyState === "complete" || document.readyState === "interactive") boot();
  else window.addEventListener("load", boot, { once: true });
})();
