A new note opens beside your current tab, not instead of it.

- **Import highlights of a book…** and the note-format commands now open the note they made in a new tab next to the one you are in, and only when every highlight went into it. If the note is already open in some tab, the plugin switches to that tab instead of opening a second one. If the note could not be written in full — the template failed, the write was put off because the note has unsaved edits, or a pass refused — no tab is opened, and the plugin says what happened, as before.
- A book that already has a note opens the same way: beside your tab, or by switching to the tab where it is open.
- Your current tab is never replaced. On a phone the note opens as a new tab in the tab switcher.
- The template-file suggestion in the format settings lists the vault's notes once when it opens, not on every keystroke (a recommendation of the community directory review of 0.4.0). The README has a new section, **Vault enumeration**: where and why the plugin lists the vault.

Install by hand: put `main.js`, `manifest.json` and `styles.css` into `<vault>/.obsidian/plugins/beresta/` and enable the plugin in settings.
