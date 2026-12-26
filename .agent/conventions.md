# Conventions

How to work in this folder. What the app does and why is in [docs/DESIGN.md](../docs/DESIGN.md), with
the quick start and the sheet setup in [README.md](../README.md) — those two are the design, don't
restate it here. These are rules about the editing.

## UI copy

- **Do not add helper text unless it was specifically asked for.** That means the `.hint` paragraphs
  under a field, the `.lead` line under a dialog heading, `title` tooltips, `placeholder` examples,
  empty-state sentences, and toast wording. New prose is a decision for the owner, not a step that
  comes with implementing a feature. `aria-describedby` and any other labelling attributes count as
  copy too.
- **Removed on request — do not put them back.** The edit dialog carries no helper text: the
  "Clearing a built-in field sets it back to blank…" note, the frame-size note ("Picking one writes
  the exposures number…"), and the second sentence of the lead ("Saving rewrites these facts on every
  row…") were all deleted on instruction. The lead keeps only the live count — *One film, 1 stock row
  — 5 rolls in Shelf* — because that is a reading of the data, not an explanation.
- **Existing copy stays exactly as written.** If a change makes a sentence untrue — it describes a
  thing the dialog no longer does — say so in the reply and let the owner write the replacement
  instead of quietly rewriting it.

## Code

- One file for the app: `prototype.html`, styles and data and logic in it. No build step, no
  framework, no dependencies fetched at runtime.
- **The page boots a long time before it is finished.** `reset()` runs at load, in the middle of
  the script, and reaches `applyEdits()` → `isBulk()`. Anything reachable from that path must be a
  `function` declaration, which hoists — a `const` arrow defined further down is still in its
  temporal dead zone and throws `can't access lexical declaration ... before initialization`, which
  kills the rest of the file: the page paints itself, but no button is bound and it looks dead.
  `isBulk` and `unitOf` are `function`s for exactly this reason; do not "tidy" them into arrows.
- **The brand blue is two tokens on purpose.** `--accent-fill` is the solid brand navy — the same
  `#004B87` in both themes, used for buttons, the brand block, the selected tab, pressed chips, bar
  fills and the thick accent bands. `--accent` is the same identity *as text or a hairline*, and in
  dark mode it is a lifted tint because navy lettering on black is 2.07:1. Don't collapse them into
  one variable, and don't use `--accent` for a fill.
- **Bar fills are `<span>`s.** `.fill` carries `display:block`; without it `height:100%` does nothing
  and the Statistics charts come out blank with the numbers still showing. Do not tidy that away.
- **Compare two versions of the model through the same parser.** The copy baked into the page predates
  the `unit` and `frame` columns, so comparing raw arrays called every 120 line changed. `changeCount`
  puts the shipped copy and the live one through `parseStockCSV` before it compares anything.
- **Size against the data, never against the current size of the thing.** `put_` used to ask
  `getMaxRows()` what the tab was and then grow it by 99 more rows on every save.
- Apps Script (`Code.gs`) is ES5-safe V8: no optional chaining, no `??` in paths that must run in
  Sheets. Plain modern JS is fine in the page.
- Keep the two halves agreeing: the page and `Code.gs` implement the same import rules, so a rule
  changed on one side needs the other side and a check in `test-sheets.js`.

## Testing

- `node test-sheets.js` must pass before a change is called done; it prints `TESTS: n FAILED: n`.
- **Boot the page with saved state in `localStorage`, not only in a clean profile.** Which code runs
  at load depends on what is stored: with `fst-edits` present the boot path takes a different branch
  than a fresh browser ever will, and a crash on that path leaves the page looking fine but inert.
  Seed `fst-state`, `fst-edits`, `fst-locs`, `fst-frames`, `fst-favs`, `fst-theme` and reload, then
  assert `typeof window.fst === 'object'`, no `window.onerror`, and that `#loadcsv` / `#theme` have
  handlers bound.
- The stand-in `SpreadsheetApp` in `test-sheets.js` has to model tab row growth
  (`getMaxRows`, `insertRowsAfter`). A no-op `insertRowsAfter` let a bloat bug pass 53 tests.
- Page changes get checked in a real browser (headless Firefox via selenium, `geckodriver` in
  `../tools/ddg-search/bin/`), not by reading the source. `window.fst` is the seam for poking at
  page state from `execute_script`; top-level `let`/`const` are invisible to it.
- Page tests are run over `file://` so the page cannot write into `exampleFilmStock.csv`. Never
  write that file from a test — it is the living store, and the app rewrites it under the user.
- A page test should end with a sweep for leaked source (`/*`, `*/`, `${`, `undefined`, `NaN`,
  `[object`) across every tab and dialog: template literals in this file have printed stray comment
  text to the screen before.
- Scratch test scripts get deleted when done; the folder holds only what the README's file table
  lists. Files stay `644`.
- **A deployed version carries the manifest's `webapp` access; redeploying does not take the access
  off the deployment.** After a live check: restore the manifest, push, cut a *new* version, then
  redeploy that. Redeploying the version cut while the manifest said `ANYONE_ANONYMOUS` left the
  permanent `/exec` URL readable by anyone for a quarter of an hour. `curl` giving `200` instead of
  a `302` to `accounts.google.com` is how to catch it.
- **The toast is one slot.** A control whose safety is its Undo must not be followed by a routine
  success toast — the save lands about a second later and takes the button with it. Over `file://`
  this cannot happen (there is no save), so check toast-and-undo flows against a live deployment.
- **`google.script.run` is not promised to exist when the page's script runs.** `sheetLoad` waits for
  it through `waitForSheet`; a page that reads it once decides there is no sheet, then quietly edits
  its stale cache and writes nothing. A status line saying `no file attached` while the workbook
  still changes is that bug.
