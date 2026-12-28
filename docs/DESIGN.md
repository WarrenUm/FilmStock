# Film Stock Tracker — how it works

The how-it-works file. The [quick start](../README.md#quick-start) is enough to use the app, and the
[sheet connection](Google%20Auth%20Setup.md#setting-up-the-sheet-connection) covers hooking it up to a
spreadsheet. Come here when you want to know where something is kept, or why the app did something you
did not expect.

[What it keeps](#what-it-keeps) · [the two lists](#the-two-lists) · [the five tabs](#the-five-tabs) ·
[using it](#using-it) · [where your work is saved](#where-your-work-is-saved) ·
[getting your list in](#getting-your-list-in) · [attached to the spreadsheet](#when-it-is-attached-to-the-spreadsheet) ·
[what a line holds](#what-a-line-holds) · [decisions and open questions](#decisions-and-open-questions) ·
[roadmap](#roadmap) · [files in this folder](#files-in-this-folder)

## What it keeps

Five questions: what film do I have and how much of each; where is it; what is expired or nearly; what
should I buy more of; how does it break down by brand, format, type or place.

One owner, no logins, one person editing at a time. Built to be opened throwaway-fast, because the usual
reason for opening it is standing in a shop asking whether you already own Ektar.

## The two lists

Everything else follows from splitting what looks like one list into two:

- **Catalog** — one entry per film stock, holding the facts that do not change about it. `Kentmere 100`
  in 35mm and in 120 is two entries; `shelf` and `Shelf` is one bucket.
- **Holdings** — where the rolls actually are. Two rolls of Gold 200 in the fridge and two on the shelf
  are two lines that add up to one card reading *4 rolls, 2 fridge / 2 shelf*.

A fact therefore lives in one place: fix a wrong ISO and every batch of that film changes with it. A film
is known by **name + format + box speed**, and how many exposures a roll holds is not part of that — so
`24 exp × 3 rolls` and `36 exp × 4 rolls` are two lines and one card reading *7 in hand, 216 exposures*.

No status is set by hand. In stock, running low, expired and cold-stored are read from which fields have
something in them, so anything can be entered in any order and corrected later without fighting the app.

## The five tabs

Made by **Film Stock ▸ Set up the tabs**, safe to run again, and it never deletes anything.

| Tab | What it holds |
|---|---|
| **Film Stocks** | The catalog: one row per film, plus a column for each of your own fields. |
| **Holdings** | One row per batch somewhere — which film, where, how many, how long, expiry as written. The only place a quantity exists. |
| **Locations** | Your places, each with frozen / cold / room temp. Holdings' location column is checked against this list, which is what stops `shelf` coming back as a second bucket. |
| **Frame Sizes** | How many exposures a 120 roll gives at each frame size. Yours to edit — see [roll formats](#roll-formats). |
| **Import Report** | What the last import did: every row it combined, merged or could not read. |

## Using it

### Finding film

Pick-lists for tapping on a phone (format, type, brand, location) and a sort control (name, most rolls,
expiry soonest, brand). The chips above the list are the same choices in one tap: **In stock only**,
**♥ Favorites**, **Running low**, **Expired**, **Expires within a year**, **Date unknown**,
**Out of Stock**, **❄ Cold stored**.

The box takes plain words — matched against name, brand, emulsion, type and location — and `field:value`
queries, which you can combine on one line:

| You type | It means |
|---|---|
| `format:120` | only 120 rollfilm |
| `brand:harman` | brand contains *harman* |
| `stock:tri-x` | film name contains *tri-x* (`name:` too) |
| `emulsion:vision` | the emulsion inside, e.g. CineStill → Vision 500T |
| `iso:<=200` | box speed up to 200 — `>`, `>=`, `<` work as well |
| `iso:100-400` | a range |
| `qty:>2` | more than two rolls on the line |
| `location:Fridge` | stored somewhere named *Fridge* (`loc:` too) |
| `exp:1989` | batch expiry containing *1989*, or `exp:>=01/2027` for dates |
| `expired:yes` | past its date, or expiring within a year; `expired:expired` / `expired:soon` for one or the other |
| `low:yes` · `cold:yes` | running low · frozen or refrigerated |
| `unit:feet` · `unit:exp` | bulk film · canned rolls |
| `frame:6x9` | lines tagged with that frame size (`6×9`, `6 9` and `69` all work) |

They combine on one line — `brand:harman iso:<=200` — and quotes hold a space when a value has one:
`stock:"tri-x pan"`. Whatever filter is on, the totals under it describe what the
filter left — which is how "how many rolls of 120 colour negative are in the freezer?" is a screen you
look at rather than arithmetic you do.

### Favourites

The heart pins a film into a **Favorites** section above the location groups, totalled across every place
and batch it lives in. It belongs to the film rather than to one line, so one tap covers every copy you
own, and it changes no quantity and no fact. **Clear favorites** (top right) empties the section.

A file you load has the last word: its `Favorite` column wins, so a film the file leaves unpinned comes
unpinned. A file with no `Favorite` column leaves your pins alone.

### Adding, moving and using up

- **Add film to inventory** (blue button, or **Add roll** on a catalog row): pick the film so its facts
  fill themselves in, set rolls and location, and optionally an expiry — `05/2027`, or blank, because not
  knowing is a real answer and not an error.
- **120 and 220 fill in their own length** from the [frame table](#roll-formats). Type over the number if
  your camera winds differently and the line keeps yours. Nothing else has a frame size: 35mm lengths and
  bulk feet are still typed.
- **Move**: how many rolls, and where to. Fewer than the line holds splits it into two lines, which is how
  one film ends up in two places with two dates.
- **✕ on a row** deletes that line only — a used-them-up act — and the toast carries an **Undo** that puts
  it back where it stood. The catalog entry is untouched, so the film is there to add again.

### Editing a film, and your own fields

**Edit** on a catalog row opens that film's facts — name, brand, emulsion inside, type, format, box speed,
shoot-at rating — plus its own fields, and saving rewrites them on every batch of that film at once. Two
things are deliberately not in it: quantity, location and expiry, which belong to one line and are edited
where they are shown; and deleting, which is also line by line, because you run out of a film gradually.

Under **Fields on this film** you add fields of your own — `Purchase ref`, `Developer`, `Price paid` — and
take them off with ✕. They are searchable in the catalog box, a name once invented is suggested again on
other films so the same thing keeps the same name, and a name nothing uses any more retires. Clearing an
optional field sets it back to blank, not to the word "none". Renaming a film onto another film's full
identity (name + format + ISO + exposures) merges the two.

### Roll formats

120 and 220 film is sold by the roll and shot by the frame, so how many exposures a roll holds depends on
what the camera behind it exposes. The table says it:

| Frame size | On a 120 roll | On a 220 roll |
| --- | --- | --- |
| 6×4.5 | 16 | 32 |
| 6×6 | 12 | 24 |
| 6×7 | 10 | 20 |
| 6×9 | 8 | 16 |

Four sizes ship and the table is yours: rename one, change a count, add one (6×12, 6×17, 6×24), remove
one. The 220 column is never typed, because a 220 backing is two loads of the same length.

Adding offers the sizes with the number each gives and fills the box from your choice, and that number
stays editable — a camera that gives nine shots from a 6×7 roll is not a mistake to correct. Reading goes
both ways: a line naming a size but no count gets the count, and a line with a count but no size is tagged
with whichever size gives it, which is how a file saying `120, 8` shows `8 exp · 6×9` before you type
anything. A size the table has never heard of is kept as written rather than snapped to the nearest guess,
and the import says so. Removing a size takes its label off the lines that used it and leaves their counts
alone: what you counted is yours, not the table's.

The control in the header beside the title *does* rewrite: every 120 and 220 line takes that size and the
count that goes with it, 220 doubled, and nothing else is in its reach — 35mm lengths and bulk feet stay
as they were. The toast hands back what was there, so the whole rewrite is one click to undo.

### Locations

A name and a **storage type** — frozen, cold or room temp — because where film is kept changes how much
its expiry date means. **Move rolls from here** shifts film to another place. **Delete** asks where the
rolls should go if it still holds any, and does the move as one action, so a location can never swallow
your film.

### Stats

**Overview** — rolls per brand, format and type, exposures available, stocks owned versus tracked.
**Placement** — rolls per location, and a brand × location table. **Expiry** — past date, expiring within
a year, unknown, by film and by place. **Shopping** — running low with a **+ add** shortcut, and everything
in the catalog you own none of.

The strip above counts what the list under it is showing, so a search or a chip moves every figure on it.
Two things deliberately do not move: the line below it, the header's rolls-and-locations and the tab badges
always describe the whole collection; and *running low* stays a rule about a film across everywhere it
lives, not about one line inside the filter, because that is what the low badge on a card means.

### Dark and light

The toggle is top right. The first visit follows your computer's setting; after that your own choice is
remembered.

## Where your work is saved

Opened from **Film Stock ▸ Open the dashboard** the page has one store: your spreadsheet. The line above
the list says so — `the spreadsheet is the file` — and there is nothing to press afterwards. A change
travels to the workbook on its own about three-quarters of a second after you make it, and when it lands
the line reads `last saved 6:52 PM`. A save that worked makes no announcement, because that line is the
announcement.

| The line says | What it means |
|---|---|
| `the spreadsheet is the file` | Safe: the workbook is what you are looking at. Before anything has been written it says `read 6:51 PM` where it would say `last saved`. |
| `saving` | It is writing right now. |
| `3 changes not sent yet` | Three lines are still held in this window — not three taps, three lines that differ from the workbook. Give it a moment before closing: reloading drops what never got sent. |
| `no file attached` | The workbook has not answered yet. It clears by itself; if it stays, the page is not reaching the spreadsheet. |

**This window also keeps a copy of its own** so the next one opens fast: it paints from that copy first,
then lets the spreadsheet say what is actually true. The spreadsheet has the last word, and two windows
open at once means whichever saved last is the collection — one person at a time. See
[when it is attached to the spreadsheet](#when-it-is-attached-to-the-spreadsheet).

**Reset** (↺) throws away whatever this window was still holding that the workbook had not been told about,
then re-reads the spreadsheet. Nothing you own is lost by it: what comes back is the workbook's own copy.

**Undo** on a toast puts back a line you deleted. Toasts share a single slot, so use it before the next
thing you do.

What you type is tidied on the way into the workbook — two batches of the same film combine, `shelf`
becomes `Shelf` — which is why saving the same thing twice changes nothing the second time. One thing to
watch: a date the page cannot read goes in blank, so `06/200` arrives as *no date* rather than as the odd
text you typed. See [getting your list in](#getting-your-list-in).

## Getting your list in

Both ways in are on the **Film Stock** menu — **Import CSV from Drive…**, which asks for the name of a CSV
already in your Drive, and **Import CSV pasted into cell A1**, which wants the whole file in that one cell
of the tab you are on. A messy file is normal, and this is what becomes of it:

| What your file says | What you end up with |
|---|---|
| Two rows for the same film, place, batch and length | One batch, quantities added, both rows named in the report |
| `Shelf` and `shelf` | One location, spelled the way it was first seen, with the merge reported |
| `35`, `135` | `35mm` |
| `1989`, `02/1993`, `1.2005` | A sortable date (`202706`) plus your text as written. `Unknown` is a *known* unknown, not junk |
| `06/200` | Date unknown, and a report line saying which row and why |
| A box marked `100-400` | ISO `100`, with *box speed 100-400* kept as a note |
| Columns this app does not know | Their own columns on *Film Stocks*, usable as your own fields |
| `Total Exposures` | Left out. It is worked out, never stored |

Over the export this folder started with that is 73 rows into 73 batches across 55 films and 2 locations —
82 rolls, 1,954 exposures — and **Import Report** names everything it had to interpret. Once the page has
saved into the workbook, importing that same film again has nothing left to explain: the duplicate batches
are already one, the two `shelf` spellings already merged, the dates already in order. That is the point of
the page and the spreadsheet following the same rules.

## When it is attached to the spreadsheet

The page reads and writes the workbook itself, and what it sends is the same list it would have written to
a file — one set of rules, no second version of your film. What that changes for you:

- **The whole state is saved, not the tap.** Two tabs open at once and whichever saved last is the truth;
  nothing merges two people's changes.
- **Reloading discards edits that never got written.** The spreadsheet is the file, the way an opened file
  always was the truth.
- **The frame table travels one way.** The tab reaches the page; a size you invent in the page reaches the
  spreadsheet only as a word on a line, because only **Set up the tabs** writes that tab.
- **The spreadsheet keeps the row numbers.** The CSV has no id column, so the page never has to keep
  numbers in step.
- **A change lands all at once**, so a move that fails halfway cannot leave film in two places, and a
  full location cannot be deleted until you say where its rolls go.

## What a line holds

| Field | Where it comes from |
|---|---|
| Name, Brand, Type, Format | Required. Picked rather than typed, so one film never appears twice under two spellings. |
| Location, ISO | Required — one of your Locations, and the box speed. |
| Emulsion Name | Optional, and the useful one: what is actually inside (CineStill 800T → Vision 500T) is how you spot duplicates and substitutes. |
| Modified ISO | An optional note: a rating to shoot at, mostly for expired film (`shoot at 12`). Never used in a calculation. |
| Length | Required. Exposures on a canned or ready roll (24, 36, 8, 16), **feet** on a bulk roll (100, 400). |
| Unit | Says which of those two a length is. Only written when the file holds bulk film. |
| Frame | What a 120 or 220 roll is wound for. Written only when some line has one; on 220 it means double. Ignored on 35mm and bulk. |
| Quantity | Required, and `0` is allowed — that film is tracked, just empty right now. |
| Expiration | Optional. Unknown is allowed, and so are partial dates like `1989` or `02/1993`. |
| Total Exposures | Worked out from quantity × length, never typed. On a bulk line the feet number stands in its place. |
| Purchase ref, Cost paid, Notes | Optional. Cost is a column to read and sort by, not its own stats tab. |
| Favorite | The ♥. It belongs to the film, so it is written on every line of that film. |
| Your own fields | Anything the list above does not carry — developer used, which shop, "the one from Dad's bag" — one column each, dropped when nothing uses them. |

**A naming trap, kept here so it stays fixed:** the spreadsheet's `Exp` column means *exposures per roll*,
while `Expiration` means the date. In the page it is labelled **Exposures per roll**.

## Decisions and open questions

Settled, except the one at the end.

- **An expired batch is its own line**, so the list totals by date — *5 rolls good to 02/2027, 3 expired
  01/2005* — rather than an average that describes no film you own.
- **Running low means fewer than 3 rolls of that film**, counted across everywhere it lives. One roll in
  the fridge and four on the shelf is not low.
- **Rolls, not parts of rolls.** No loose sheets, no half-used roll, and a box of sheet film is one line.
- **Length belongs to the line, not the film** — which is why a film is name + format + box speed, and why
  one card can add two lengths together.
- **For 120 and 220 the frame table decides the length.** Three parts are deliberate: the number stays
  editable, the 220 doubling is never typed, and only the result goes into the file, so the file still
  opens anywhere with no table to consult.
- **Bulk film is counted in feet and never turned into exposures** — how many cartridges 100 feet becomes
  depends on how tightly you wind and how much leader you throw away. A film's card shows both:
  `36 exp × 4 rolls · 100 ft × 2 bulk rolls`.
- **A bulk roll stays a roll:** `2 × 100 ft`, not `200 ft`, and − takes a whole roll off. What is left on
  the spool is not tracked — once film goes onto a spool it has left the inventory, and whatever you wound
  from it is a canister line like any other.
- **Storage type lives on the location**, in one place, so a location header can name what it holds and
  dates can be read in that light.
- **Expired is a warning, never a ban**, because cold-stored film stays usable.
- **Unknown expiry is a real state**, not a blank to fill in — expired film, bulk-bought film and lab
  leftovers usually have no date at all.
- **Film in a camera is not tracked.** No status for it and no location pretending to be one; it is out of
  the inventory until it comes back.
- **The query box stays `field:value`** — equality, `>` `<` `>=` `<=`, a dash range for ISO, quotes for a
  name with a space, and nothing else. If it ever needs more, saved views come first.
- **The page is the only reporting surface.** The spreadsheet stays plain rows: no Sheets charts, no
  Sheets pivot tables.
- **Costs get no stats tab, and Modified ISO is only a note** — exposure maths always uses box speed.
- **One owner.** No login, no second editor, no write-safety beyond not corrupting the file.

Still open:

- Now that a length shows on every line, junk in the exposures column is impossible to miss — the
  *Agfa Agfapan APX 25* 120 line claims **258 exposures**, which is neither a length 120 comes in nor a
  bulk-roll size. Should the importer flag a number that is not a plausible length for its format, and
  should the field become a pick-list of real lengths with an "other" escape?

---

## Roadmap

### In this prototype

- [x] Holdings view grouped by location, in-stock-only by default
- [x] Favorite / pin to top, with a Favorites section and totals
- [x] Quantity steppers at the head of the row
- [x] Move film between locations, partial moves splitting a line
- [x] Delete a line, with an undo; add a line from the catalog with expiry
- [x] Confirmation before Reset; a change count measured against the file rather than against clicks
- [x] Locations CRUD, storage classes, and the move-on-delete prompt
- [x] A user-editable frame-size table that sets 120 and 220 roll lengths, read and written both ways
- [x] Catalog as one entry per film, with owned / out-of filters
- [x] Edit a catalog film — every field, applied to all its holding lines
- [x] Add and remove custom fields per film; searchable
- [x] Derived signals: low, expired, expiring soon, date unknown, cold stored
- [x] `field:value` query box plus chips, pick-lists and sorting
- [x] Tabbed stats and a brand × location table
- [x] Dark / light theme with system default and persistence
- [x] Phone-to-desktop layout down to 320px, keyboard access, AA contrast in both themes
- [x] **Reading a CSV** — an export loads in the browser, with the tidying rules applied and every
      interpretation reported
- [x] **Writing a CSV** — autosave into an attached file where the browser allows it, a downloaded
      replacement where it does not
- [x] Everything persisted between reloads: quantities, moves, adds, deletes, edits, custom fields,
      favorites, locations and their storage classes
- [x] Custom fields written as their own columns; favorites as a `Favorite` column
- [x] Favorites follow the loaded file's `Favorite` column instead of only accumulating
- [x] One card per film whatever its roll lengths — `24 exp × 3 rolls · 36 exp × 4 rolls` — with
      rolls and exposures-added-together totals
- [x] Roll length set when a line is added, kept per line after that; **Edit** leaves each line's
      length alone unless you type one number to change them all
- [x] "Running low" = fewer than 3 rolls of a film counted across all locations, not any one line of
      2 or fewer
- [x] The open questions settled into the decisions [above](#decisions-and-open-questions)
- [x] **The spreadsheet side** — `Code.gs` builds *Film Stocks*, *Holdings* and *Locations* from a
      CSV export and reports everything it had to interpret; locations arrive on their own sheet with
      their storage class, and expiry arrives as a sortable date (`202706`) with the text as written beside it
- [x] One door for the page to ask for its data and make changes, with each change applied all at once
      so a half-finished edit cannot exist
- [x] Bulk rolls counted in **feet** next to canned exposures — separate lines, one card, a
      *feet of bulk film* total that never pretends to be exposures, and `Unit` / `Total Feet`
      columns that appear in the written file only when there is bulk film in it

### Not built yet

In build order: the data, then the wiring, then the safety net.

- [x] **Wire the page to the sheet** — the page loads the live collection and writes the whole CSV
      back through the importer, so the spreadsheet is the file rather than a copy of it. See
      [setting up the sheet connection](Google%20Auth%20Setup.md#setting-up-the-sheet-connection)
- [x] **Run it against a live spreadsheet** — 73 rows imported into the real workbook, the menu
      dialogs and Drive reads all run for real, and a `+` in the deployed page moved a holding from 2
      rolls to 3 and back again, read out of the tabs afterwards
- [ ] **Duplicate-line action** — the fastest way to add a second roll of the same film
- [ ] **Autocomplete** on film name when adding, instead of the current pick-list
- [ ] **Plausible lengths** — 120 and 220 now get their lengths from the [frame table](#roll-formats)
      instead of being guessed at; still to do is flagging an `Exp` that is not a length 35mm or
      127 comes in, or feet that are not a bulk-roll size, once [the open question](#decisions-and-open-questions)
      settles how loud that warning should be
- [ ] Optional: thaw-before-use reminders on cold locations, box-art thumbnails, barcode entry

## Files in this folder

| File | What it is |
|---|---|
| `prototype.html` | The app. Open this. Everything is in here — styles, data, logic. |
| `README.md` | The front door: what this is, the picture of it, the quick start. |
| `docs/DESIGN.md` | This file: how it behaves, why it works that way, and the roadmap. For whoever uses and edits it, not only whoever built it. |
| `docs/Google Auth Setup.md` | The clasp route in: your own OAuth client, binding this folder to a spreadsheet, pushing, making the tabs, deploying. |
| `exampleFilmStock.csv` | A CSV of the collection: what **Import CSV from Drive…** reads, and the copy baked into `prototype.html` as the starting collection — 76 export rows become 73 lines once duplicate batches combine. Not the live store; opened from the spreadsheet, the workbook is. |
| `Code.gs` | The Google Sheets side: tabs, importer, operations, `doGet` / `doPost`. Its `put_` sizes each tab from the data, so saving twice adds no rows. |
| `appsscript.json` | Apps Script manifest. |
| `.claspignore` | What stays out of the pushed Apps Script project. |
| `.gitignore` | What stays out of git: the two files below, plus scratch and tooling. |
| `test-sheets.js` | `node test-sheets.js` — runs `Code.gs` over a messy fixture this folder owns, and over the CSV above with the expected numbers recomputed from the file rather than remembered. Its stand-in spreadsheet models tab row growth, which is how the 99-a-save bloat was caught. |
| `docs/filmstock-main.png` | The picture at the top of the README: the My stock tab in dark mode, shot in a headless browser at 1280 wide. |
| `.agent/conventions.md` | House rules for editing this folder — UI copy, code, and how to test. |
| `.clasp.json` | Stays on your machine, out of git: this folder's binding — script id, spreadsheet id, `rootDir`. |
| `oauth-client.json` | Stays on your machine, out of git, `chmod 600`: your own Desktop OAuth client. See [Google auth](Google%20Auth%20Setup.md#google-auth). |
