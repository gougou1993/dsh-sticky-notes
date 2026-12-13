# Sticky Notes (dsh-sticky-notes)

A lightweight notepad in the DSH sidebar. Colorful cards, auto-saved as you type — and AI can add, list and organize notes for you.

## What you can do

- **Jot down ideas**: create a note and just type — title and body are saved automatically, no save button needed.
- **Color-code**: 6 colors (yellow / pink / green / blue / orange / purple) to tell things apart at a glance.
- **Pin & search**: pin important notes to the top (highlighted in gold); search by title or body to find things fast.
- **Archive & trash**: tuck away old notes in Archive; deleted notes go to Trash first and can be restored — no accidental loss.
- **Bulk actions**: select several notes to archive or delete them at once.
- **Import / export**: back up notes to JSON, or import them back.
- **Let AI help**: say a sentence in chat to add a note, or ask AI to list, archive and delete notes.

## Getting started

1. Open **Sticky Notes** from the DSH left sidebar.
2. Click **New note** and type a title and body — it saves itself as you go.
3. Use colors to categorize, search to find, and the pin in the corner to keep important notes on top.

> Notes are stored locally — refreshing or restarting DSH won't lose them.

## Organizing notes

- **Pin**: click the pin (📍/📌) in a note's corner; pinned notes sort first with a gold border.
- **Archive**: click 📁 on a card to hide it from the main list into the "Archived" view, where ↩ unarchives it.
- **Trash**: deleted notes move to Trash (not gone immediately); in the 🗑 view you can "Restore" or "Delete forever".
- **Three views**: Active / Archived / Trash; switching clears the selection.
- **Zoom**: use `−` / percentage / `+` in the toolbar to resize cards (60%–200%); click the percentage to reset to 100%.

## Let AI do it

Just describe what you want in chat — or name the tool explicitly.

| Say this | Under the hood |
| --- | --- |
| "Add a note: shopping list, eggs and milk" | `sticky_note_add` |
| "List my notes" / "Show notes in the archive" | `sticky_note_list` |
| "Archive the 'shopping list' note" | `sticky_note_archive` |
| "Unarchive the 'shopping list' note" | `sticky_note_unarchive` |
| "Move 'shopping list' to trash" | `sticky_note_delete` |
| "Restore 'shopping list' from trash" | `sticky_note_restore` |

Or type a slash command:

| Command | Purpose |
| --- | --- |
| `/note add title\|body` | Add a note (`\|` separates title and body; body-only works too) |
| `/note list [active\|archive\|trash]` | List notes |
| `/note archive keyword` | Archive |
| `/note unarchive keyword` | Unarchive |
| `/note delete keyword` | Move to Trash |
| `/note restore keyword` | Restore from Trash |

> You can find notes by a keyword from their title instead of an id. All AI tools and commands are **reversible** — archiving and soft-delete can be undone, nothing is permanently removed.

> If AI doesn't see these tools right after installation, start a new chat.
