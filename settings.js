// settings.js — shared settings model (v2), loaded by content script and Options page.
// v2 model: { version: 2, items: [{ id, name, query, color, icon, placement, enabled }] }
//   icon: "unread" | "star" | "dot"
//   placement: "sidebar" | "tab" | "both"
// Migrates transparently from v1 { order, enabled }.
var BGS = (function () {
  var STORAGE_KEY = "betterGmailSidebar";

  // Gmail-ish star palette
  var COLORS = {
    yellow: "#f4b400",
    red: "#db4437",
    green: "#0f9d58",
    blue: "#4285f4",
    purple: "#a142f4",
  };

  var BUILTINS = [
    { id: "unread", name: "Unread", query: "is:unread", color: null, icon: "unread" },
    { id: "yellow", name: "Yellow", query: "has:yellow-star", color: COLORS.yellow, icon: "star" },
    { id: "red", name: "Red", query: "has:red-star", color: COLORS.red, icon: "star" },
    { id: "green", name: "Green", query: "has:green-star", color: COLORS.green, icon: "star" },
    { id: "blue", name: "Blue", query: "has:blue-star", color: COLORS.blue, icon: "star" },
    { id: "purple", name: "Purple", query: "has:purple-star", color: COLORS.purple, icon: "star" },
  ];
  var BUILTIN_IDS = BUILTINS.map(function (b) { return b.id; });

  function builtinDef(id) {
    for (var i = 0; i < BUILTINS.length; i++) if (BUILTINS[i].id === id) return BUILTINS[i];
    return null;
  }

  function defaultItems() {
    return BUILTINS.map(function (b) {
      return {
        id: b.id, name: b.name, query: b.query, color: b.color,
        icon: b.icon, placement: "sidebar", enabled: true,
      };
    });
  }

  function sanitizeItem(raw) {
    if (!raw || typeof raw !== "object") return null;
    var id = typeof raw.id === "string" && raw.id ? raw.id : null;
    var query = typeof raw.query === "string" ? raw.query.trim() : "";
    if (!id) return null;
    return {
      id: id,
      name: typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "Untitled",
      query: query,
      color: typeof raw.color === "string" && /^#[0-9a-fA-F]{3,8}$/.test(raw.color) ? raw.color : null,
      icon: raw.icon === "unread" || raw.icon === "star" || raw.icon === "dot" ? raw.icon : "dot",
      placement: raw.placement === "tab" || raw.placement === "both" ? raw.placement : "sidebar",
      enabled: !!raw.enabled,
    };
  }

  function migrateV1(s) {
    var order = (s && Array.isArray(s.order) ? s.order : BUILTIN_IDS).filter(function (k) {
      return BUILTIN_IDS.indexOf(k) !== -1;
    });
    BUILTIN_IDS.forEach(function (k) { if (order.indexOf(k) === -1) order.push(k); });
    var enabled = Object.assign(
      { unread: true, yellow: true, red: true, green: true, blue: true, purple: true },
      s && s.enabled
    );
    return {
      version: 2,
      items: order.map(function (k) {
        var b = builtinDef(k);
        return {
          id: b.id, name: b.name, query: b.query, color: b.color,
          icon: b.icon, placement: "sidebar", enabled: !!enabled[k],
        };
      }),
    };
  }

  function normalize(raw) {
    if (!raw) return { version: 2, items: defaultItems() };
    if (raw.version !== 2) return migrateV1(raw);
    var items = (Array.isArray(raw.items) ? raw.items : [])
      .map(sanitizeItem)
      .filter(Boolean);
    // Dedupe by id, keep first
    var seen = new Set();
    items = items.filter(function (it) {
      if (seen.has(it.id)) return false;
      seen.add(it.id);
      return true;
    });
    // Ensure every builtin exists (disabled builtins persist as enabled:false; missing = corrupt/new)
    BUILTINS.forEach(function (b) {
      if (!seen.has(b.id)) {
        items.push({ id: b.id, name: b.name, query: b.query, color: b.color, icon: b.icon, placement: "sidebar", enabled: true });
      }
    });
    return { version: 2, items: items };
  }

  function get() {
    return new Promise(function (resolve) {
      try {
        if (typeof chrome !== "undefined" && chrome.storage && chrome.storage.sync) {
          chrome.storage.sync.get(STORAGE_KEY, function (obj) {
            resolve(normalize(obj && obj[STORAGE_KEY]));
          });
        } else {
          resolve(normalize(null));
        }
      } catch (e) {
        resolve(normalize(null));
      }
    });
  }

  function set(settings) {
    return new Promise(function (resolve) {
      try {
        var payload = {};
        payload[STORAGE_KEY] = settings;
        chrome.storage.sync.set(payload, resolve);
      } catch (e) {
        resolve();
      }
    });
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    BUILTINS: BUILTINS,
    BUILTIN_IDS: BUILTIN_IDS,
    COLORS: COLORS,
    defaultItems: defaultItems,
    normalize: normalize,
    get: get,
    set: set,
  };
})();
