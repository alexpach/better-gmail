(() => {
  function $(sel, root = document) {
    return root.querySelector(sel);
  }
  function $all(sel, root = document) {
    return Array.from(root.querySelectorAll(sel));
  }

  const PRESETS = {
    unread: { name: "Unread", query: "is:unread", color: null, icon: "unread" },
    yellow: { name: "Yellow", query: "has:yellow-star", color: BGS.COLORS.yellow, icon: "star" },
    red: { name: "Red", query: "has:red-star", color: BGS.COLORS.red, icon: "star" },
    green: { name: "Green", query: "has:green-star", color: BGS.COLORS.green, icon: "star" },
    blue: { name: "Blue", query: "has:blue-star", color: BGS.COLORS.blue, icon: "star" },
    purple: { name: "Purple", query: "has:purple-star", color: BGS.COLORS.purple, icon: "star" },
    attachments: { name: "Attachments", query: "has:attachment", color: "#4285f4", icon: "dot" },
    week: { name: "Last 7 days", query: "newer_than:7d", color: "#0f9d58", icon: "dot" },
    "inbox-unread": { name: "Inbox unread", query: "in:inbox is:unread", color: "#db4437", icon: "dot" },
  };

  let __pillTimer = null;
  function setStatus(msg) {
    const pill = $("#save-pill");
    if (!pill) return;
    if (__pillTimer) { clearTimeout(__pillTimer); __pillTimer = null; }
    if (msg) {
      pill.textContent = msg;
      pill.classList.add("is-visible");
      __pillTimer = setTimeout(() => {
        pill.classList.remove("is-visible");
        pill.textContent = "";
      }, 1200);
    } else {
      pill.classList.remove("is-visible");
      pill.textContent = "";
    }
  }

  function newId() {
    return "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function buildRow(item) {
    const li = document.createElement("li");
    li.draggable = true;
    li.tabIndex = 0;
    li.dataset.id = item.id;
    li.dataset.icon = item.icon;
    li.dataset.builtin = BGS.BUILTIN_IDS.includes(item.id) ? "1" : "";

    const handle = document.createElement("span");
    handle.className = "handle";
    handle.setAttribute("aria-hidden", "true");
    handle.textContent = "⋮⋮";

    const sw = document.createElement("label");
    sw.className = "switch";
    sw.setAttribute("aria-label", `Enable ${item.name}`);
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.className = "in-enabled";
    cb.checked = !!item.enabled;
    const track = document.createElement("span");
    track.className = "track";
    sw.appendChild(cb);
    sw.appendChild(track);

    const color = document.createElement("input");
    color.type = "color";
    color.className = "in-color";
    color.value = item.color || "#454746";
    color.setAttribute("aria-label", `Color for ${item.name}`);
    if (item.icon === "unread") color.style.visibility = "hidden"; // theme-colored icon, no accent

    const name = document.createElement("input");
    name.type = "text";
    name.className = "in-name";
    name.value = item.name;
    name.placeholder = "Name";
    name.setAttribute("aria-label", "Name");

    const query = document.createElement("input");
    query.type = "text";
    query.className = "in-query";
    query.value = item.query;
    query.placeholder = "Gmail search query";
    query.setAttribute("aria-label", "Search query");

    const placement = document.createElement("select");
    placement.className = "in-placement";
    placement.setAttribute("aria-label", "Show as");
    [["sidebar", "Sidebar"], ["tab", "Tab"], ["both", "Both"]].forEach(([v, t]) => {
      const o = document.createElement("option");
      o.value = v;
      o.textContent = t;
      placement.appendChild(o);
    });
    placement.value = item.placement;

    const del = document.createElement("button");
    del.type = "button";
    del.className = "del";
    del.title = "Delete";
    del.setAttribute("aria-label", `Delete ${item.name}`);
    del.textContent = "✕";
    if (li.dataset.builtin) del.disabled = true; // builtins toggle off, never delete

    li.append(handle, sw, color, name, query, placement, del);
    return li;
  }

  function render(items) {
    const list = $("#rows-list");
    list.textContent = "";
    items.forEach((item) => list.appendChild(buildRow(item)));
  }

  function itemsFromUI() {
    return $all("#rows-list li").map((li) => ({
      id: li.dataset.id,
      name: $(".in-name", li).value.trim() || "Untitled",
      query: $(".in-query", li).value.trim(),
      color: li.dataset.icon === "unread" ? null : $(".in-color", li).value,
      icon: li.dataset.icon,
      placement: $(".in-placement", li).value,
      enabled: $(".in-enabled", li).checked,
    }));
  }

  function save() {
    BGS.set({ version: 2, items: itemsFromUI() }).then(() => setStatus("Saved"));
  }
  let __saveTimer = null;
  function saveDebounced() {
    if (__saveTimer) clearTimeout(__saveTimer);
    __saveTimer = setTimeout(save, 400);
  }

  function move(li, dir) {
    const parent = li.parentElement;
    if (!parent) return;
    if (dir === -1 && li.previousElementSibling) {
      parent.insertBefore(li, li.previousElementSibling);
    } else if (dir === 1 && li.nextElementSibling) {
      parent.insertBefore(li.nextElementSibling, li);
    }
  }

  function bindList() {
    const list = $("#rows-list");
    let dragging = null;

    list.addEventListener("dragstart", (e) => {
      // Don't hijack text selection drags inside inputs
      if (e.target && e.target.closest && e.target.closest("input, select")) { e.preventDefault(); return; }
      const li = e.target && e.target.closest && e.target.closest("li[draggable]");
      if (!li) return;
      dragging = li;
      li.classList.add("dragging");
      try { e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", li.dataset.id || ""); } catch (_) {}
    });
    list.addEventListener("dragover", (e) => {
      if (!dragging) return;
      e.preventDefault();
      const over = e.target && e.target.closest && e.target.closest("li[draggable]");
      if (!over || over === dragging) return;
      const rect = over.getBoundingClientRect();
      const before = (e.clientY - rect.top) < rect.height / 2;
      over.classList.add("drag-over");
      if (before) list.insertBefore(dragging, over); else list.insertBefore(dragging, over.nextSibling);
    });
    ["dragleave", "drop"].forEach((ev) => {
      list.addEventListener(ev, (e) => {
        const li = e.target && e.target.closest && e.target.closest("li[draggable]");
        if (li) li.classList.remove("drag-over");
        if (ev === "drop") { e.preventDefault(); save(); }
      });
    });
    list.addEventListener("dragend", () => {
      if (dragging) dragging.classList.remove("dragging");
      dragging = null;
      save();
    });

    // Keyboard fallback: Alt+ArrowUp/Down on a row moves it (delegated)
    list.addEventListener("keydown", (e) => {
      if (!e.altKey) return;
      const li = e.target && e.target.closest && e.target.closest("li[draggable]");
      if (!li) return;
      if (e.key === "ArrowUp") { move(li, -1); save(); e.preventDefault(); }
      else if (e.key === "ArrowDown") { move(li, 1); save(); e.preventDefault(); }
    });

    // Immediate save for toggles/selects/colors; debounced for text
    list.addEventListener("change", (e) => {
      if (e.target.matches(".in-enabled, .in-placement, .in-color")) save();
      else if (e.target.matches(".in-name, .in-query")) save();
    });
    list.addEventListener("input", (e) => {
      if (e.target.matches(".in-name, .in-query")) saveDebounced();
    });

    // Delete (customs only)
    list.addEventListener("click", (e) => {
      const btn = e.target && e.target.closest && e.target.closest(".del");
      if (!btn || btn.disabled) return;
      const li = btn.closest("li");
      if (li) { li.remove(); save(); }
    });
  }

  function addItem() {
    const key = $("#preset-select").value;
    const p = PRESETS[key] || { name: "", query: "", color: "#4285f4", icon: "dot" };
    const item = {
      id: newId(),
      name: p.name || "New tab",
      query: p.query,
      color: p.color,
      icon: p.icon,
      placement: "tab",
      enabled: true,
    };
    const li = buildRow(item);
    $("#rows-list").appendChild(li);
    $(".in-name", li).focus();
    $(".in-name", li).select();
    save();
  }

  function reset() {
    BGS.set({ version: 2, items: BGS.defaultItems() }).then(() => {
      load().then(() => setStatus("Reset"));
    });
  }

  async function load() {
    const s = await BGS.get();
    render(s.items);
  }

  function setHeaderFromManifest() {
    try {
      const m = chrome.runtime.getManifest();
      const pill = $("#version-pill");
      const sub = $("#subtitle");
      if (pill && m && m.version) pill.textContent = `v${m.version}`;
      if (sub && m && m.description) sub.textContent = m.description;
    } catch (e) {}
  }

  document.addEventListener("DOMContentLoaded", () => {
    setHeaderFromManifest();
    bindList();
    $("#add").addEventListener("click", addItem);
    $("#reset").addEventListener("click", reset);
    load();
  });
})();
