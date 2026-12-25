# Film Stock Tracker

![The My stock tab in dark mode: the file and theme bar, the search box and filter chips, a pinned favourites strip, then films grouped by storage location with quantity steppers and exposure counts.](docs/filmstock-main.png)

This is a personal web app to help keep track of my film stocks. It is currently an html page that reads a csv file from the project root. It will eventually integrate with Google Sheets using clasp to deploy App Script.

## Table of contents

**[Basic Usage](#basic-usage)**

- [Quick start](#quick-start)
- [Features](#features)
- Using it: [searching, filtering and sorting](#searching-filtering-and-sorting) ·
  [favorites](#favorites) · [adding, moving and removing film](#adding-moving-and-removing-film) ·
  [catalog](#catalog) · [editing a film and custom fields](#editing-a-film-and-custom-fields) ·
  [locations](#locations) · [stats](#stats) · [dark and light mode](#dark-and-light-mode)
- Saving: [what is saved, and where](#saving) · [saving to the CSV file](#saving-to-the-csv-file)
- [Running it on Google Sheets](#running-it-on-google-sheets) — deploy it, import into it, use its API

**[Project Design](#project-design)** — sections keep the numbers they had when this was a separate
goals document, so a gap means a section was dropped, not lost.

- [1. Summary](#1-summary)
- [3. What the app does](#3-what-the-app-does) — [holdings view](#31-my-stock--the-holdings-view),
  [the catalog](#32-the-film-catalog--the-reference-sheet), [locations](#33-storage-locations),
  [moving film](#34-changing-stock-and-moving-film), [signals](#35-signals-low-stock-expired-expiring),
  [filters and the query box](#36-filtering-sorting-and-a-field-query-box),
  [totals and charts](#37-totals-charts-and-pivot-style-tables),
  [access and ergonomics](#38-access-and-ergonomics), [quick entry](#39-quick-entry),
  [derived state](#310-derived-state)
- [4. What gets tracked about a film](#4-what-gets-tracked-about-a-film)
- [7. Open questions](#7-open-questions) — all settled but one

**[Roadmap](#roadmap)** — [in this prototype](#in-this-prototype) · [not built yet](#not-built-yet) ·
[Files in this folder](#files-in-this-folder)

---

# Basic Usage


## Quick start

1. Open `prototype.html` in any modern browser. Double-click it, or right-click → *Open With*.
2. Click through the four tabs along the top: **My stock**, **Catalog**, **Locations**, **Stats**.
3. Try: the **−/+** on any row, the **♥**, the **Edit** button on a catalog row, and the **☾ Dark**
   toggle at the top right.
4. Change something and look at the thin gray strip at the very top: it now tells you where that
   change lives. **Load CSV** and **Save to CSV** sit there too.


## Features

- **My stock** grouped by storage location, showing only lines with film in stock by default.
- **Favorites** — a heart on a film puts it at the top of the list.
- **Quantity Management** (− / +) Buttons right next to eac films' name.
- **Move film** between locations, including moving select quantities to different locations.
- **Delete a film stock** for one film. 
- **delete a storage location** with a prompt to move any film stored to another location.
- **Catalog** of film facts, one entry per stock, with **Edit** to change any field or add your own.
- **Custom fields** per film — developer, price paid, purchase ref — added and removed freely, and searchable.
- **Derived warnings**: running low, expired, expiring within a year, expiry date unknown, cold stored.
- **Filter chips, pick-lists, sorting, and a `field:value` query box** (`iso:<=200 brand:kodak`).
- **Stats**: collection shape, brand × location table, expiry by stock and location, shopping list.
- **Writes back to `exampleFilmStock.csv`** — autosaved into the file itself where the browser allows
  it, otherwise downloaded as a replacement copy. **Load CSV** reads any export back in.
- **Dark and light mode**, following your system preference until you override it.
- **Phone-width layout** with nothing hidden behind a sideways scroll, verified down to 320px — the
  tab bar wraps rather than scrolling away.

### Searching, filtering and sorting

Pick-lists for tapping on a phone (format, type, brand, location) and a sort control (name, most
rolls, expiry soonest, brand). The search box takes plain words *and* field queries, combinable in
one line:

| Query | Means |
|---|---|
| `format:120` | only 120 rollfilm |
| `brand:harman` | brand contains *harman* |
| `iso:<=200` | box ISO up to 200 — `>=`, `>`, `<` and `=` work too |
| `iso:100-400` | a range |
| `qty:>2` | more than two rolls on the line |
| `location:Fridge` | stored in a location containing *Fridge* |
| `expired:yes` | past its date, or expiring within a year |
| `exp:1989` | batch expiry containing *1989* |
| `stock:tri-x` | film name contains *tri-x* |
| `emulsion:vision` | the emulsion inside, e.g. CineStill → Vision 500T |
| `low:yes` / `cold:yes` | running low / frozen or refrigerated |

Anything without a `field:` is free text across name, brand, emulsion and type. Chips above the
list do the same things in one tap: **In stock only**, **♥ Favorites**, **Running low**,
**Expired**, **Expires within a year**, **Date unknown**, **Out of Stock**, **❄ Cold stored**.

### Favorites

Tap the heart on any film — on My stock or in the Catalog — and it gets pinned into a **Favorites**
section above the location groups, with its rolls totalled across every location and batch. It is a
view preference, so it does not touch the inventory columns, and it follows the film if you later
rename it in the catalog. **Clear favorites** (top right) empties the section.

A loaded file has the last word on pins: `Favorite` is read as what the file says, so a film the file
leaves unpinned comes unpinned. A file with no `Favorite` column at all leaves your pins as they are.

### Adding, moving and removing film

- **Add film to inventory** (blue button, or **Add roll** on a catalog row): pick a film from the
  catalog so the facts fill themselves in, set rolls and location, and optionally an expiry
  (`05/2027`, or leave blank — unknown dates are a real state, not an error).
- **120 and 220 rolls pick their own length.** For those two formats the dialog asks which **frame
  size** the film is wound for — 6×4.5, 6×6, 6×7, 6×9, or any other you add — and writes in how many
  exposures that comes to, so the number comes from a rule rather than memory. A 220 roll is two
  loads of the same length, so it is always double the 120 number. Type over it if your camera winds
  differently and the line keeps what you typed. Nothing else has a frame size: 35mm lengths and
  bulk feet are still typed. See [Roll formats](#roll-formats).
- **Move**: choose how many rolls and where to. Moving fewer than the line holds splits it into two
  lines, which is how the same film ends up in two places with different expiry dates.
- **✕ on a row** deletes just that line (a "used them up" act), and the toast that follows carries an
  **Undo** that puts it back where it stood. It never touches the catalog entry, so the film is still
  there to add again later.

## Catalog

There is one entry per film stock with info about it. For example, `Kentmere 100` in 35 and 120 is two entries and `shelf`/`Shelf` is one bucket. Search it (custom
fields included), narrow it with **Only what I own** / **Only what's not in stock**, and **Add roll**
straight into inventory. The note on each film stock describes stock status.

### Editing a film, and custom fields

**Edit** on any catalog row opens that film's fields — name, brand, emulsion inside, type, format,
box ISO, shoot-at (modified ISO), exposures per roll . Saving updates every stock entry for that film.

Under **Fields on this film** you can add new fields — `Purchase ref`,
`Developer`, `Price paid` — with a value, and take them off again with ✕. New Field names are
suggested on other films. Custom fields are searchable in the catalog box. Clearing an optional built-in field sets it
back to blank. Renaming a film onto another film's full identity
(name + format + ISO + exposures) merges the two entries.

## Roll formats

120 and 220 film is sold by the roll and shot by the frame, so how many exposures a roll holds is
decided by what the camera behind it exposes. The Locations tab carries that table:

| Frame size | On a 120 roll | On a 220 roll |
| --- | --- | --- |
| 6×4.5 | 16 | 32 |
| 6×6 | 12 | 24 |
| 6×7 | 10 | 20 |
| 6×9 | 8 | 16 |

Four sizes ship, and the table is yours to change: rename one, change a count, add a size (6×12,
6×17, 6×24), remove one. The 220 column is never typed — it is double the 120 number, because a 220
backing is two loads of the same length, and on the Sheets side it is literally a formula.

Two things follow from the table, and neither rewrites what you have already counted:

- **Adding** a 120 or 220 line offers the sizes with the number each one gives, and fills the
  exposures box from your choice. The number stays editable, because a camera that gives nine shots
  out of a 6×7 roll is real, and the line then keeps the number you typed.
- **Reading** works in both directions. A line naming a frame size but no count gets its count from
  the table; a line with a count and no frame size is tagged with whichever size produces it — which
  is how a file that says `120, 8` comes up showing `8 exp · 6×9` before you have typed anything. A
  frame size the table has never heard of is kept exactly as written rather than snapped to the
  nearest guess, and the import says so.

The table lives where the app's other settings live: `localStorage` for the page, a *Frame Sizes*
tab for the spreadsheet. It reaches the CSV as a `Frame` column, written only when some line has
one, so a number can still be explained a year later. Removing a size takes the label off the lines
that used it and leaves their counts alone — what you counted is yours, not the table's.

## Locations

Add a location with a name and a **storage type** — frozen, cold or room temp. These are the functions available:
- **Move rolls from here** — shift film stock from one location to another.
- **Delete** — if the location still holds film, you're asked where it goes.

## Stats

Four sub-tabs, plus the KPI strip above them. **Overview** — rolls per brand, format and type,
exposures available, stocks owned versus tracked. **Placement** — rolls per location and a
brand × location table. **Expiry** — past date, expiring within a year, unknown, by stock and by
location. **Shopping** — running low with a **+ add** shortcut, and everything in the catalog you
own none of.

### Dark and light mode

The toggle is top right. First visit follows your operating
system; choice is remembered.

### Saving

**In the browser** (`localStorage`, per folder location, nothing leaves the machine): every quantity,
move, split, added line and deleted line, catalog edits, custom fields, favorites, the locations you
add and their storage classes, the theme, and the [roll-format table](#roll-formats). Reload the
page and the collection is exactly as you left it. The status line at the top counts the lines that
differ from the file, counting them from the file's own contents — so after a reload it still reports
the deletion you made, rather than announcing *no changes* over a collection that has one.

**In `exampleFilmStock.csv`** once you tell the page it may write — see below.

**Reset** (↺) asks before it acts: with a file attached it says the file wins, and with none it says
that every browser edit, move, custom field and added location is about to be undone. A deleted line
can be put back with **Undo** on its toast. The previously-edited file itself is a record you can
reload.

### Saving to the CSV file

Two buttons above the header: **Load CSV** and **Save to CSV**.

| What you do | What happens |
|---|---|
| **Load CSV** | Picks `exampleFilmStock.csv` and loads the page with that data |
| Change anything | Written to the browser immediately. If a file is attached, it is also written into that file about three-quarters of a second later. |
| **Save to CSV** | Writes the file now. The badge next to the button counts the lines that differ from the file — gone, new, or changed — not the number of taps you made. |

**Whether the page can write into your folder depends on how you opened it**

- **Served over http — full write access.** Run `python3 -m http.server 8000` in this folder and open
  <http://localhost:8000/prototype.html> **Load CSV** picks the real file, the page
  keeps hold of it, asks your permission once per session, and then autosaves into it silently. It
  remembers which file it was even across a restart; the permission click is the one thing that has to
  be repeated.
- **Double-clicked from disk (`file://`), or Firefox.** No browser lets a page write back into its own
  folder from a `file://` URL, and Firefox has no file-writing API at all. **Save to CSV** then
  downloads a fresh `exampleFilmStock.csv`; drop it over the old one in this folder. Everything else
  behaves the same, and the browser keeps your work between visits either way.

The status line tells you which of these you are in: `autosaving`, `read-only in this browser`, or
`no file attached`.

Writing the file is also when the cleanup becomes permanent: duplicate batches come back as one
line, `shelf` becomes `Shelf`, `1989` stays `1989`, and `1.2005` is written as `01/2005`. One thing
is lost on the way out — a date the page could not read is written as blank, so `06/200` disappears
rather than being kept as written. Fix those in the file if you want the original kept.

## Running it on Google Sheets

`Code.gs` is the Apps Script side: the same rules the page applies, running inside the spreadsheet.
It lives here as source — push it with [clasp](https://github.com/google/clasp) and it takes over.

| File | What it is |
|---|---|
| `Code.gs` | The tabs, the importer, the operations, and the `doGet` / `doPost` seam |
| `appsscript.json` | Manifest: V8 runtime, four scopes, web app run-as |
| `.claspignore` | Keeps the README and the CSV out of what gets pushed |
| `test-sheets.js` | Runs `Code.gs` over the real CSV against a stand-in `SpreadsheetApp`: `node test-sheets.js` |

**Put it on a spreadsheet**

1. `clasp login`, then `clasp create --type sheets --title Film Stocks` — or `clasp attach` to a
   spreadsheet you already keep.
2. `clasp push`, open the spreadsheet, reload so the menu appears.
3. **Film Stock ▸ Set up the tabs**. That makes *Film Stocks*, *Holdings*, *Locations*, *Frame
   Sizes* and *Import Report* with headers, widths, frozen header rows and pick-lists. Re-run it whenever you
   like: it adds, never deletes. Saving does not swell the tabs: each one is sized from the data it
   holds, plus a hundred spare rows, and a second save adds nothing.
4. Upload `exampleFilmStock.csv` to Drive, then **Film Stock ▸ Import CSV from Drive…**. To skip
   Drive, paste the whole file into cell A1 of a blank sheet and choose
   **Film Stock ▸ Import CSV pasted into cell A1**.

**What the importer does with a messy file**

| What the CSV says | What the sheet ends up holding |
|---|---|
| Two rows for the same film, place, batch and length | One holding, quantities added, both rows named in the report |
| `Shelf` and `shelf` | One location spelled the way it was first seen, with the merge reported |
| `35`, `135` | `35mm` |
| `1989`, `02/1993`, `1.2005` | A sortable expiry key (`202706`) plus the text as written; `Unknown` stays a *known* unknown and is not treated as junk |
| `06/200` | Expiry unknown, and a line in the report saying which row and why |
| A box marked `100-400` | ISO `100`, with `box speed 100-400` kept as a note |
| Columns the tracker does not own | Their own columns on *Film Stocks*, usable as custom fields |
| `Total Exposures` | Dropped. It is worked out, never stored |

Over the export this folder started with, it reads 73 rows into 73 holdings across 55 films and 2
locations — 82 rolls, 1,954 exposures — and **Import Report** names every row it combined, merged or
refused. Once the prototype has written that file, the same import has nothing left to explain: the
duplicate batches are already combined, the two `shelf` spellings are already one, the dates are
already canonical. That is the point of the two files agreeing.

`node test-sheets.js` runs `Code.gs` against a stand-in spreadsheet, over a messy fixture this
folder owns *and* against `exampleFilmStock.csv` with the expected numbers recomputed from the file
rather than remembered — because that file is alive, and the prototype keeps rewriting it.

**The three tabs**

- **Film Stocks** — one row per film: name, format, box speed, brand, emulsion, type, the suggested
  rating, `Favorite`, and one column per custom field. Fix a wrong ISO here and every batch of that
  film sees the fix.
- **Holdings** — one row per holding: `Stock ID`, `Location`, `Unit` (exposures or feet), `Length`,
  `Quantity`, the sortable expiry, expiry-known flag, the date as written, batch notes. This is the
  only place a quantity exists.
- **Locations** — the place, its storage class (`room` / `cold` / `frozen`), a note. Holdings'
  location column is validated against this tab, which is what keeps `shelf` from coming back.
- **Frame Sizes** — the frame size, its exposures on a 120 roll, and a `=B*2` formula for 220. Edit
  it by hand and the importer uses what it says; it is what fills in a length when a file names a
  frame size but gives no count.

**The seam the web UI uses**

`GET <deployment URL>?action=inventory` returns films, holdings and locations as JSON.
`POST` takes `{"action":"adjust","id":"H-012","delta":1}` and answers with the whole collection
again, so a client never has to guess what changed. Actions: `adjust`, `move`, `add`, `delete`,
`editFilm`, `favorite`, `setField`, `addLocation`, `deleteLocation`, `setStorage`. All of them run
under a script lock and are written back in one pass, so a half-applied move cannot exist; a
location that still holds film cannot be deleted until you say where its rolls go.

**Not wired yet.** The page still reads the CSV and writes the CSV — it has never met the
spreadsheet. `doGet` will serve `prototype.html` if you push it into the project, but the page is not
pointed at `google.script.run` yet, so editing in the page does not reach the sheet. And none of this
has run against a real spreadsheet: the importer and every operation are tested against a stand-in
`SpreadsheetApp`, which proves the logic and nothing about the API.

## Project Design

## 1. Summary

This is a small, self-hosted inventory app for tracking film rolls.

- What film do I have, and how many rolls of each?
- Where is it — fridge, freezer, shelf?
- What's expired, what expires soon?
- What ado I need more of?
- How does my collection break down by brand, format, type, or location?

## 3. What the app does

### 3.1 My stock — the holdings view
The home screen is the actual inventory: one row per *film stock × location × expiry batch*, with quantity, exposures per roll, and box ISO. "2 rolls of Kodak Gold 200 in the fridge, 2 on the shelf" is two lines, and they also roll up into one card reading *4 rolls, 2 fridge / 2 shelf*. Two defaults decide how this screen feels:

- **Only lines with stock show by default.** A zero-quantity line means "I track this film but have no stock right now" — useful in the catalog, noise in the pantry. Those lines sit behind a one-tap *include the ones with no stock* link, and a **showing 34 of 73 lines · 82 rolls** readout always sits above the list, so hiding things never looks like losing things.
- **Pinned favorites float to the top.** The ♥ on a film puts it in a **Favorites** section above the location groups, rolled up across everywhere it lives (*Kodak ProImage 100 — 9 rolls · ❄ Fridge · Shelf*) with Move and ＋add on the card. Favoriting belongs to the **film**, not the line: one tap covers every copy you own.

### 3.2 The film catalog — the reference sheet
A second sheet holds the *stable* facts about each film: name, brand, emulsion, type, format, box speed, typical exposures. Stocks are picked from this catalog rather than typed, so the same film never appears twice under two spellings. It doubles as a wishlist: browse what exists, see which ones you own none of, add one to your holdings in a tap.

The catalog entry is also the one place its facts get *changed*. **Edit** opens the film's fields plus its custom fields, and saving rewrites every holding line for that film — a wrong ISO is fixed once rather than eleven times (§4).

### 3.3 Storage locations
Locations are first-class records with user-invented names: `Freezer`, `Freezer 1`, `Fridge 2`, `Shelf 120`, `Camera bag`, `Desk drawer`. Add and remove them freely. Two rules matter:

- **Deleting a location that still holds film must never lose that film.** The app prompts — *"Fridge 2 holds 7 rolls across 3 stocks — move them all to which location?"* — and performs the move as one operation.
- **Names are matched exactly.** `Shelf` and `shelf` must not become two buckets in a total. Locations come from a pick-list, and the free-text history is normalized once on the way in.

Each location also carries a storage class — frozen, refrigerated, or room temperature — because where film is kept changes how much its expiry date means.

### 3.4 Changing stock and moving film
For any stock: add rolls (bought), decrement (shot, lost, damaged), and move some or all rolls from one location to another. One screen handles *which stock → how many rolls → from where → to where*, including splitting a line across two destinations. Every change leaves the sheet consistent — no half-applied move if something fails partway.

### 3.5 Signals: low stock, expired, expiring
- **Running low:** a threshold per stock, or a simple default, marks stocks to reorder.
- **Expired:** a date in the past. Cold-stored film stays usable, so expired is a *warning* and the storage class is the context for judging it — never a ban.
- **Expiring soon:** a window ahead of today so film can be shot before it ages out.
- **Unknown expiry** is a real and common state — expired film, bulk-bought film, movie-lab leftovers — and must be representable rather than forced into a fake date.

### 3.6 Filtering, sorting, and a field query box
Two ways in, because they suit different moments:

- **Pick-lists** for tapping on a phone in a shop: brand, type, format, location, expiry state, ISO range, exposures per roll — combinable, each reflected in the totals.
- **A typed field query** for keyboard moments: `format:120 location:freezer expired:yes`, `brand:harman iso:<=200`, `stock:portra qty:>2`. Unprefixed text searches name and emulsion. The query is only a compact way to set the same filters the pick-lists set — one filter state, two editors.

Sort by quantity, expiry, name, or brand. **Filters drive the totals**, so "how many rolls of 120 color negative are in the freezer?" is a filtered screen, not arithmetic.

### 3.7 Totals, charts, and pivot-style tables
Aggregates over the *currently filtered* collection, in tabs rather than one long scroll:

- **Overview** — rolls per brand, format, and type; exposures available; stocks owned vs. stocks tracked.
- **Placement** — rolls per location, and the pivot table: rows = brand or stock, columns = location, cells = roll counts.
- **Expiry** — current, expiring soon, expired, unknown, by stock and by location, since storage changes what a date means.
- **Shopping** — low and zero-stock stocks ranked, plus what the catalog has that you own none of.

Charts and grouped tables are computed client-side in one pass, so they never drift out of step with the filters.

### 3.8 Access and ergonomics
Read and edit from a phone in the shop ("do I already have Ektar?"). Single-user and private by default; the URL is not the security model. Fast to the point of being throwaway-open — usefulness decays with every second of load time.

### 3.9 Quick entry
Data entry is where personal trackers die, so the cheap tricks matter:

- **Duplicate an existing line** to add another roll of the same film elsewhere — two taps, no typing. This is the most-used affordance when you come home from the shop with four rolls.
- **Pick from the catalog, never type it.** Autocomplete on the film name fills brand, type, format, box ISO, and exposures in one go, which is what keeps the data clean enough to group and chart later.
- **Adjust quantity with +/− steppers** rather than editing a cell. They sit at the head of the row, right of the ♥ and left of the film name, so the count and the two actions that change it are one tap-target cluster and the name keeps the wide column it needs.
- **Optional fields stay optional.** A line with only stock, location, and quantity is valid and complete.

### 3.10 Derived state
**Status is never stored, it is inferred from which fields are filled.** Nothing is a rigid state machine, so data can be entered in any order and corrected later without fighting the app:

| Derived state | Inferred from |
|---|---|
| In stock / not in stock | `Quantity` |
| Running low | `Quantity` vs. the stock's threshold |
| Expired / expiring soon / date unknown | `Expiration` (or its absence) vs. today |
| Cold-stored | Location's storage class (§7) |
| Total exposures available | `Quantity × Exposures per roll` |

The lifecycle other apps track — loaded into a camera, exposed, at the lab, scanned — stays out of scope. The seam that keeps it cheap to add later is that film in transit is expressed with primitives we already have: move it to a location called `Camera` or `At the lab`, and its rolls leave the pantry totals while staying visible. If that turns out too coarse, a per-roll flight list can be bolted on beside the inventory without disturbing it.

## 4. What gets tracked about a film

These are the fields from the current spreadsheet (`exampleFilmStock.csv`), restated with what's required and what the app infers.

| Field | Meaning | On entry |
|---|---|---|
| Name | Display name, e.g. *Kodak Tri-X Pan 400* | Required (picked from the catalog) |
| Brand | e.g. Kodak, FujiFilm, Harman, FPP | Required (pick-list) |
| Emulsion Name | What's actually inside, e.g. *CineStill 800T → Vision 500T* | Optional — but valuable: it's how you find duplicates and substitutes |
| Expiration | Batch expiry | Optional; must allow *Unknown* and partial dates like `1989` or `02/1993` |
| Type | BW / Color Negative / Color Positive / BW Positive (Reversal) | Required (pick-list) |
| Format | 35mm / 120 / 220 / sheet | Required (pick-list) |
| Location | Where it's stored | Required (pick-list from Locations) |
| Length (`Exp`) | What one of these is: **exposures** on a canister or ready roll (24, 36, 8, 16), **feet** on a bulk roll (100, 400) | Required; the `Unit` column says which |
| Unit | `exposures` or `feet` | Written only when the file holds bulk film; no `Unit` column means everything is exposures |
| Frame (`Frame`) | What a 120 or 220 roll is wound for: 6×4.5, 6×6, 6×7, 6×9, or anything you add | Written only when some line has one. On 120 the frame size *is* the length, on 220 double it — so either may be in the file and the app works out the other. Ignored on 35mm and on bulk |
| ISO | Box speed | Required |
| Modified ISO | A suggested rating to shoot at, mostly for expired film (`shoot at 12`) | Optional reference text; it never feeds a calculation |
| Quantity | Rolls held in that location — bulk rolls count as rolls | Required; `0` allowed |
| Total Exposures | Quantity × exposures per roll; blank on a bulk line, where `Total Feet` carries the number instead | **Computed, never typed** — storing it invites drift |
| Purchase ref | Where it came from / order number, for reordering | Optional |
| Cost paid | What the batch cost | Optional; feeds a stash-value number only, not cost-per-shot accounting |
| Notes | Anything about this batch ("sealed tin, flea market, no boxes") | Optional free text |
| Favorite | The ♥ that pins a film to the top of My stock | Flag on the *stock*, not the batch, so it is written on every line of that film. A view preference that would rather live in the view — but while a CSV is the only artifact, the view has nowhere else to be kept |
| Custom fields | Anything the schema does not carry — developer used, price paid, which shop, "the one from Dad's bag" | Added and removed per film; a name once invented is suggested again, so the same thing keeps the same name |

**Editing is a catalog act, not a row act.** Every catalog entry carries **Edit**, which opens that film's eight film facts plus its custom fields. Saving rewrites them on *every* holding line for that film at once — that is the point of splitting catalog from holdings: a mistyped ISO corrected in one place is corrected for all eleven rolls, and nothing is remembered twice. Two things stay out of that dialog deliberately:

- **Quantity, location and expiry**, which belong to the individual line and are edited where they are shown (§3.9).
- **Deletion**, which is also line-by-line — you run out of a film gradually, never all at once.

Removing a custom field clears it from that film, and if no other film carries that name the name retires too, so the field list never silts up. Clearing an optional field sets it back to blank rather than to the word "none". And since identity is what the dialog edits, renaming a film re-keys it: its favorite flag and custom fields ride along instead of being orphaned.

> **Naming trap:** the sheet's `Exp` column means *exposures per roll*, while `Expiration` means the date. Rename `Exp` to `Exposures per roll` in the UI so nothing reads it as an expiry.

## 7. Open questions

Settled, except the one at the end.

- **Expired batch: its own line.** An expired batch of Tri-X is a separate holding from the fresh
  Tri-X, so the list totals by date — *5 rolls good to 02/2027, 3 rolls expired 01/2005* — rather
  than an average that describes no film I own.
- **"Running low" means fewer than 3 rolls of that film.** Counted across every location, not per
  line: one roll in the fridge and four on the shelf is not low, and a film that is low is low
  wherever it happens to be stored. The prototype's constant is `LOW_AT = 3`.
- **Quantity is per roll.** No loose sheets, no partial rolls. Format carries 35mm, 120, 220 and
  sheet film, and a box of sheet film is one line.
- **Roll length belongs to the line, not the film.** Three rolls of Gold 200 at 24 exposures and
  four at 36 are two lines and one card: the card reads `24 exp × 3 rolls · 36 exp × 4 rolls`,
  *7 in hand*, *216 exp*. So a film is identified by **name + format + box speed** — roll length is
  out of the identity — and the exposures-available numbers add the lengths together.
- **For 120 and 220, the frame size decides the length, and the table is the user's.** How many
  exposures a roll holds is a property of the backing and the camera, not of the film: 6×4.5 gives 16
  on a 120 roll, 6×6 twelve, 6×7 ten, 6×9 eight — and a 220 roll is two loads of the same length, so
  it doubles. So the app asks which frame size the film is wound for and works the number out,
  instead of asking for a number to be remembered. Three parts of that are deliberate: the number
  stays editable, because a camera that gives nine shots out of a 6×7 roll is not a mistake to
  correct; the doubled 220 is never typed, because the doubling is what the backing *is*; and the
  table lives with the app's other settings (`localStorage`, the *Frame Sizes* tab) with only the
  result written into the CSV as a `Frame` value, so the file still opens anywhere with no table to
  consult.
- **A length is counted in exposures or in feet.** Canisters and ready-made rolls are counted in
  exposures; a bulk roll is counted in **feet**, because feet are what you buy and what you cut
  from. Bulk is never converted into exposures: `2 × 100 ft` puts *200 ft bulk* on the film's card
  and a *feet of bulk film* card in the totals, and leaves *total exposures* alone — how many
  cartridges 100 feet becomes depends on how tightly you wind and how much leader you throw away.
  A film's card shows both units side by side, `36 exp × 4 rolls · 100 ft × 2 bulk rolls`, and
  `unit:feet` / `unit:exp` find one or the other.
- **A bulk roll stays a roll.** It is counted `2 × 100 ft`, not `200 ft`, and the − stepper takes a
  whole roll off. Nothing here tracks cutting film from a bulk roll: no "60 feet left in this roll",
  no winding a cartridge out of the middle of the inventory. When a bulk roll goes onto the spool it
  has left the inventory, and whatever you wound from it is a canister line like any other.
- **Storage class lives on the location** (frozen / refrigerated / room temperature). One place to
  say it, so the location header can name what it is and expiry warnings can be read in that light.
- **Film in transit is not tracked.** No per-roll flight list, and no `Camera` or `At the lab`
  location pretending to be a status. Film in a camera is out of the inventory until it comes back.
- **The query box stays `field:value`.** Equality plus a few numeric comparisons (`qty:>2`,
  `iso:<=200`) and nothing else — no ranges, no `NOT`, no quoted phrases. If it ever needs more,
  saved views come first.
- **The web UI is the only reporting surface.** No server-rendered Sheets charts or pivot tables;
  the spreadsheet stays plain rows of data.
- **`Modified ISO` is a suggested rating to shoot at**, mostly for expired film — `shoot at 12`.
  Reference only: it never feeds a calculation, and the exposure math always uses box speed.
- **Costs get no stats tab.** A column to sort by and read, nothing more.
- **Custom fields are written to the CSV as their own columns**, one per field name, dropped when no
  line uses one. That settles the Sheets shape too: real columns, not a JSON blob, which is what
  will let them be filtered and charted later.
- **Single owner.** No login, no second editor, no multi-user write safety beyond not corrupting a
  file.

Still open:

- Now that a length shows on every line, junk in the `Exp` column is impossible to miss — the
  *Agfa Agfapan APX 25* 120 line claims **258 exposures**, which is neither a length 120 comes in
  nor a bulk-roll size. Should the importer flag a number that is not a plausible length for the
  format and unit, and should the field become a pick-list of real lengths with an "other" escape?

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
- [x] **CSV read path** — parse an export in the browser, with the normalization rules applied and
      every interpretation reported
- [x] **CSV write path** — autosave into an attached file where the browser allows it, download a
      replacement copy where it does not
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
- [x] The open questions settled into the decisions in [§7](#7-open-questions)
- [x] **Sheets and the importer** — `Code.gs` builds *Film Stocks*, *Holdings* and *Locations* from a
      CSV export and reports everything it had to interpret; locations arrive on their own sheet with
      their storage class, and expiry arrives canonical (`202706`) with the text as written beside it
- [x] An HTTP seam that answers JSON and applies every edit under a script lock
- [x] Bulk rolls counted in **feet** next to canned exposures — separate lines, one card, a
      *feet of bulk film* total that never pretends to be exposures, and `Unit` / `Total Feet`
      columns that appear in the written file only when there is bulk film in it

### Not built yet

In build order: the data, then the transport, then the safety net.

- [ ] **Wire the page to the sheet** — the importer, the operations, `doGet` and `doPost` under
      `LockService` are all written; the page still reads and writes the CSV, so the two have never
      met. This is the next thing
- [ ] **Run it against a live spreadsheet** — `node test-sheets.js` proves the logic against a
      stand-in `SpreadsheetApp`; menus, dialogs, Drive reads and real range writes need the real thing
- [ ] **Duplicate-line action** — the fastest way to add a second roll of the same film
- [ ] **Autocomplete** on film name when adding, instead of the current pick-list
- [ ] **Plausible lengths** — 120 and 220 now get their lengths from the [frame table](#roll-formats)
      instead of being guessed at; still to do is flagging an `Exp` that is not a length 35mm or
      127 comes in, or feet that are not a bulk-roll size, once [§7](#7-open-questions) settles how
      loud that warning should be
- [ ] Optional: thaw-before-use reminders on cold locations, box-art thumbnails, barcode entry

## Files in this folder

| File | What it is |
|---|---|
| `prototype.html` | The app. Open this. Everything is in here — styles, data, logic. |
| `README.md` | This file: how to use the prototype, and the design it is testing. |
| `exampleFilmStock.csv` | The store. **Load CSV** reads it; **Save to CSV** rewrites it in the app's own settled shape — 76 export rows become 73 lines once duplicate batches combine. |
| `Code.gs` | The Google Sheets side: tabs, importer, operations, `doGet` / `doPost`. Its `put_` sizes each tab from the data, so saving twice adds no rows. |
| `appsscript.json` | Apps Script manifest. |
| `.claspignore` | What stays out of the pushed Apps Script project. |
| `test-sheets.js` | `node test-sheets.js` — runs `Code.gs` over a messy fixture and over the CSV above, with the CSV's expected numbers recomputed from the file itself. Its stand-in spreadsheet models tab row growth, which is how the 99-a-save bloat was caught. |
| `docs/filmstock-main.png` | The picture at the top of this file: the My stock tab in dark mode, shot in a headless browser at 1280 wide. |
| `.agent/conventions.md` | House rules for editing this folder — UI copy, code, and how to test. |
