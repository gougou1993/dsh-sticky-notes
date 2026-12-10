# Sticky Notes (dsh-sticky-notes)

A lightweight sticky-notes panel for DSH (DeepSeek Harness). It adds a left-sidebar entry with colorful note cards; notes are persisted on the Host and shared with Agent tools and slash commands.

## Plugin Info

- **Package name**: `@oakzhong/dsh-sticky-notes`
- **Version**: `1.1.27`
- **Entry**: `index.js` (package / Host half) and `client.js` (Client half); the UI entry is the left sidebar item **Sticky notes**
- **Type**: DSH Cordis bundle (`dsh.client.platform: web`, `immediately: true`); the Client owns the UI, the Host owns persistence, agent tools and slash commands

## Tech Stack

| Layer | Technology |
|---|---|
| Plugin framework | DSH Cordis bundle (`cordis.patch.yml` inserts the Loader line) |
| Host half | ESM `export function apply() {}`, no backend routes |
| Client half | Frontend module registered via `window.__ModuleLoader__`; React without JSX (`React.createElement`) |
| UI styling | Injected `<style>` (`data-plugin-css` marker), uses DSH theme tokens, adapts to light/dark themes |
| Internationalization | `ctx.locale.register / bind`, zh / en bilingual |
| Storage | Host-side JSON file `harness/storages/dsh-sticky-notes.json` (the Client reads/writes via `/api`; legacy localStorage data is migrated on first upgrade) |
| Graphics | CSS-drawn cards (folded corner simulated with a gradient), no image dependency |

## Features

### 1. Note management

- **Create** a note — a new card is added with an automatically assigned color.
- **Title + body** editing — two input areas, edited directly and auto-saved on every change.
- **Delete** a single note with a confirmation prompt.
- **6 colors** — switch a card's background in one click (yellow / pink / green / blue / orange / purple).

### 2. Browsing & display

- Cards are laid out in a fixed 4-per-row grid (drops to 3/2/1 columns on narrow screens), leaving ample room for title and body.
- A card's footer shows **creation time / update time** on the same row.
- **Search** filters notes fuzzily by title or body.
- **Zoom** via `−` / percentage / `+` in the toolbar, ranging from 60% to 200%; clicking the percentage resets to 100%.

### 3. Data, themes & security

- All notes are persisted by the Host to a JSON file, surviving refresh and restart; the panel, agent tools and slash commands share one data source.
- Reads are backward-compatible: missing titles are filled in, colors are validated, and timestamps are backfilled.
- zh / en bilingual, following the DSH language setting.
- Uses host theme tokens so text and backgrounds adapt to light and dark themes.
- Note text is rendered only as React elements and is never interpreted as HTML.

### Notes data structure

Each note is an object:

```js
{
  id: string,          // unique identifier
  heading: string,     // title
  text: string,        // body
  color: string,       // background color (one of COLORS)
  createdAt: number,   // creation timestamp
  updatedAt: number,   // last update timestamp
}
```

## Directory Structure

```
dsh-sticky-notes/
├── package.json        # manifest, bundle config, client injection declaration
├── cordis.patch.yml    # Loader insertion line
├── index.js            # Host half (no-op)
├── client.js           # Client half: UI, state, storage, styles
├── locale/
│   ├── zh.json         # Chinese display metadata
│   └── en.json         # English display metadata
├── icon.svg            # plugin icon
├── README.md           # English documentation
└── README.zh.md        # Chinese documentation
```

## Installation & Usage

1. Install the bundle through the Plugin Manager (`install_bundle` pointing to this directory).
2. Click **Sticky notes** in the left sidebar.
3. Click **New note** to start writing; the title and body can be edited at any time and are saved automatically.
4. Use the color buttons to distinguish notes, search to find them quickly, and zoom to adjust card size.

### Archive
- The 📁 button on a note archives it; archived notes are hidden from the main list and shown in the "Archived" view.
- The "Archived (N)" button switches views; archived cards offer ↩ unarchive and ✕ delete forever (irreversible, with confirmation).
- Archive state is saved with each note in the Host-side JSON file and is included in import/export.

## Publishing (GitHub Actions)
`.github/workflows/release.yml` runs when you push a version tag (e.g. `v1.1.27`): it reads the version from `package.json`, and if that version is not yet on npm it publishes with `npm publish --access public` and creates a GitHub Release from that tag (auto-generated notes, with a `.tgz` tarball from `npm pack` attached for offline install). Already-published versions are skipped to avoid duplicates. Requires a repo Secret `NPM_TOKEN` (npm publish token); `GITHUB_TOKEN` is provided automatically.

### Multi-select & bulk actions
- Each note has a checkbox in the bottom toolbar (after the archive button); the toolbar "Select all / Deselect all" toggles all notes in the current view.
- With a selection, a bulk bar appears: delete selected, archive selected (or unarchive in the archive view), both with confirmation. Switching views clears the selection.

### Trash
- Deleting a note moves it to Trash (soft delete); it is not removed immediately.
- The 🗑 toolbar button opens the Trash view: select all and restore in place, permanently delete with ✕, or "Empty trash" to purge all. Notes are sorted by deletion time.
- Three views: active / archive / trash; switching clears the multi-selection.


## Agent tools & commands

Notes live in a Host-side JSON file (`harness/storages/dsh-sticky-notes.json`), shared by the panel, agent tools and slash commands.

### Agent tools (called automatically in chat)

Just describe what you want in natural language; the model calls the right tool. You can also name the tool explicitly.

| Tool | Purpose | Parameters |
| --- | --- | --- |
| `sticky_note_add` | Add a note and return its id | `text` (required, body), `heading` (optional title), `color` (optional, e.g. `#ffd75e`) |
| `sticky_note_list` | List notes (index, id, title, body preview, update time) | `view` (optional: `active` default / `archive` / `trash`), `limit` (optional, default 20, max 100) |
| `sticky_note_archive` | Archive a note (hidden from active list, reversible) | `id` or `query` (keyword; id wins if both given) |
| `sticky_note_unarchive` | Unarchive a note back to the active list | same as above |
| `sticky_note_delete` | Move a note to Trash (soft delete, reversible; not permanent) | same as above |
| `sticky_note_restore` | Restore a note from Trash | same as above |

> Archive/delete tools locate a note by exact `id` or by `query` keyword matched against heading/body. If a keyword matches several notes, the first is operated on and a hint is returned; use `id` for precision. All operations are reversible; no permanent delete or empty-trash.


Example prompts:
- `Add a sticky note: title "Shopping list", text "eggs, milk, bread"`
- `Call sticky_note_list to show notes in the archive`

> Tools register at plugin activation. If the current session predates that and the model cannot see them, start a new session.

### Slash commands (typed by the user)

| Command | Purpose |
| --- | --- |
| `/note add heading|text` | Add a note; use `|` to separate title from body (body required; without `|`, the whole text becomes the body) |
| `/note list [active|archive|trash]` | List notes; defaults to `active` |
| `/note archive <keyword|id>` | Archive a note |
| `/note unarchive <keyword|id>` | Unarchive a note |
| `/note delete <keyword|id>` | Move a note to Trash (soft delete, reversible) |
| `/note restore <keyword|id>` | Restore a note from Trash |

> `<keyword|id>` follows the same lookup as agent tools: pass an exact note id, or a keyword matched against heading/body (first match used with a hint when several match).

Examples:
```
/note add Shopping list|eggs, milk, bread
/note add Bring materials to tomorrow's meeting
/note list
/note list trash
```

### Migration
On first upgrade, legacy notes in the browser (`desktop-storage.json` key `dsh-sticky-notes.notes.v1`) are merged into the Host JSON file (deduped by id, never overwriting existing notes); afterwards all reads/writes go through the Host.
