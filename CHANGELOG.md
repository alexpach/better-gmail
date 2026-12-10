Changelog

All notable changes to Better Gmail Sidebar will be documented here.

1.3.0 (Unread keyboard shortcut)
- Press `g` then `u` to open the unread search in the current Gmail account.

1.2.2 (Search result visibility)
- Fixed an overlap with Simplify Gmail's Trash or Spam notice that hid the last search result until hover.

1.2.1 (Gmail navigation)
- Sidebar shortcuts, custom tabs, and Primary now change only the URL fragment, preserving Gmail account and query parameters.

1.2.0 — Custom inbox tabs
- New: custom inbox tabs next to Gmail's Primary/Promotions strip. Each item has a name, Gmail search query, color accent, and a placement selector (Sidebar or Tab).
- New: unified Options list — the existing Unread/star rows and new custom items live in one list with add, delete (customs), color, query editing, and drag reorder. Presets included (stars, Unread, Attachments, Last 7 days, Inbox unread).
- New: on search views (where Gmail hides its tab strip) the extension renders its own strip with a Primary link back to the inbox, so custom tabs stay reachable.
- Internal: settings model v2 with automatic migration from v1; shared `settings.js`; sidebar row builders unified into one generic renderer.

1.1.2 — Theming + hygiene
- Theming: icons use CSS variable `--bgs-icon` with automatic light/dark contrast fallback (white on dark, #454746 on light).
- Code hygiene: add minimal ESLint + Prettier configs (no build step required).
- Docs: README notes theming; TODO updated.

1.1.1 — Options robustness fix
- Fixed: Options checkboxes no longer use invalid `querySelector` IDs for keys that may contain `:` (future-proof for dynamic star keys). Row‑scoped selectors used instead.
- Minor: Options CSS now uses variables for easier theming (no behavioral change).

1.1.0 — Options redesign and usability
- New Options UI styled like Chrome Settings (header, card, toggles, drag reorder).
- Instant apply: changes save automatically and update Gmail without refresh.
- “Saved” status pill in card header; no layout shift.
- Toolbar action opens Options.

1.0.3 — Icon and theming polish
- Theme-aware icons: white on dark backgrounds; #454746 on light.
- Minor UI polish and documentation updates.

1.0.2 — Packaging polish
- Added short_name and proper icons (16/24/32/48/128) for identity and store.
- Options page added; minimal permissions (`storage`) and Gmail host permissions.

1.0.0 — Initial version
- Adds quick Unread link and Star-color shortcuts to Gmail’s left sidebar.
- Keyboard accessible (Enter/Space), minimal footprint.
