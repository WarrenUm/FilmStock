# Film Stock Tracker

![The My stock tab in dark mode: the file and theme bar, the search box and filter chips, a pinned favourites strip, then films grouped by storage location with quantity steppers and exposure counts.](docs/filmstock-main.png)

My film stocks: what I have, where it is, when it expires, what it cost. It is one HTML page and one
Apps Script file, and they agree on a single thing — a CSV, with one line per holding. That file is
the whole interface between them, which is why the page is useful on its own and why the spreadsheet
is never a second copy that can drift.

Open `prototype.html` and it runs with no server, no build, no dependencies: it carries a copy of the
collection, everything you change is kept in the browser, and **Save to CSV** writes the file. Push it
to Google Sheets and the same page reads and writes the spreadsheet instead — the tabs become the
file. [docs/DESIGN.md](docs/DESIGN.md) is the long version: how the app behaves, what the importer
does with a messy file, the design it grew from, the roadmap.

## Table of contents

**[Quick start](#quick-start)** — [open it](#open-it) · [the Google auth](#the-google-auth)

**[Setting up the sheet connection](#setting-up-the-sheet-connection)** —
[bind this folder](#1-bind-this-folder-to-a-spreadsheet) · [push and make the tabs](#2-push-the-code-and-make-the-tabs) ·
[get the film in](#3-get-the-film-in) · [deploy](#4-deploy-it) ·
[open it from the spreadsheet](#open-it-from-the-spreadsheet) ·
[what the page does when it is connected](#what-the-page-does-when-it-is-connected) ·
[checking the access](#checking-it-is-still-private)

**[The detail](#the-detail)** — [docs/DESIGN.md](docs/DESIGN.md)

---

# Quick start

## Open it

1. Open `prototype.html` in any modern browser. Double-click it, or right-click → *Open With*.
2. Click through the four tabs along the top: **My stock**, **Catalog**, **Locations**, **Stats**.
3. Try: the **−/+** on any row, the **♥**, the **Edit** button on a catalog row, and the **☾ Dark**
   toggle at the top right.
4. Change something and look at the thin gray strip at the very top: it now tells you where that
   change lives. **Load CSV** and **Save to CSV** sit there too.

Nothing needs a Google account for this. The page ships with the collection in it, and edits stay in
that browser. To get to *Served over http — full write access*, where the page writes the CSV in
place, run `python3 -m http.server 8000` in this folder and open
<http://localhost:8000/prototype.html>.

## The Google auth

The shared OAuth clients that clasp and the Cloud SDK ship with are refused for personal accounts —
Google answers *This app is blocked*, or *User has not enabled the Apps Script API* — and a service
account cannot drive a container-bound script on your behalf. So this project uses **an OAuth client
of your own**, which gets its own consent screen and works. Five minutes, once per person:

1. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create a project
   (or reuse one) and, under *OAuth consent screen*, choose **External** and add your own address as
   a **test user**.
2. *Credentials → Create credentials → OAuth client ID*, type **Desktop app**, create it,
   **Download JSON**.
3. Save that file in this folder as `oauth-client.json` and tighten it: `chmod 600 oauth-client.json`.
   It holds a secret, so it is gitignored — as is `.clasp.json` below.
4. `clasp login --creds oauth-client.json`. A browser opens; allow the four scopes. clasp writes
   `~/.clasprc.json` and never needs the file again.
5. `clasp show-authorized-user` to see who you are, `clasp open-api-console` if a call says an API is
   off — the Apps Script API has to be enabled for the project.

| Symptom | What it means |
|---|---|
| *This app is blocked* | You logged in with a shared client. Repeat step 4 with `--creds`. |
| *User has not enabled the Apps Script API* | Enable it in the console, then `clasp login --creds` again. |
| clasp works, `clasp run` does not | Google's run endpoint answers `NOT_FOUND` for this account, on every project. Run things from the spreadsheet's **Film Stock** menu or through a deployment instead. |

An access token lasts about an hour and clasp refreshes it itself. If you are on a machine with no
browser, add `--no-localhost` to `clasp login` and paste the code by hand.

# Setting up the sheet connection

`Code.gs` is the same rules the page applies, running inside the spreadsheet: the tabs, the importer,
the operations, and the seam the page uses. `appsscript.json` is its manifest — V8, four scopes, and
the web app's run-as and access.

## 1. Bind this folder to a spreadsheet

Write `.clasp.json` here, or `clasp clone <scriptId>` into an empty folder. The two ids are all a
binding is:

```json
{
  "scriptId": "1K8G5sIV0UvdRAy64kPninlJLDCmSjz_tSc2P4ksHD2qZhQQxgy91lcpl",
  "parentId": "16n8nu-_PHY4XiA8-NOLKbpkYoBJfyARLDrmEgSHe_eU",
  "rootDir": "./"
}
```

`parentId` is the spreadsheet itself; `scriptId` is the container-bound script behind it
(*Extensions → Apps Script*, then look at the URL). Do not reach for `clasp create --type sheets` to
attach: it makes a **new** spreadsheet even when you pass `--parentId`, and clasp walks *up* from the
current folder for an existing `.clasp.json` — which is how a binding you already have gets used by
accident.

## 2. Push the code and make the tabs

```
clasp push
```

Open the spreadsheet, reload, and choose **Film Stock ▸ Set up the tabs**. That creates *Film Stocks*,
*Holdings*, *Locations*, *Frame Sizes* and *Import Report* with headers, widths, frozen header rows
and pick-lists. Re-run it whenever you like — it adds, never deletes — and saving does not swell the
tabs, because each one is sized from the data it holds plus a hundred spare rows.

## 3. Get the film in

Upload `exampleFilmStock.csv` to Drive, then **Film Stock ▸ Import CSV from Drive…**. The importer
combines duplicate batches, settles `shelf` into `Shelf`, makes a sortable expiry key out of whatever
date was typed, and keeps columns it does not own as custom fields; **Import Report** names every row
it combined, merged or refused. Over the export this folder started with, it reads 73 rows into 73
holdings across 55 films and 2 locations — 82 rolls, 1,954 exposures.

That report is worth reading once. [What the importer does with a messy
file](docs/DESIGN.md#what-the-importer-does-with-a-messy-file) is the table of it.

## 4. Deploy it

The `/exec` URL is what serves the page, and it only ever serves a saved **version**:

```
clasp version "what changed"
clasp create-deployment -V 7 -d "Film Stock page"     # first time; note the deployment id
clasp redeploy <deploymentId> -V 8                    # every time after
```

Who may open it comes from `appsscript.json`, not from a flag — the manifest's `webapp` block holds
`executeAs` and `access`, and `access` is one of `MYSELF`, `DOMAIN`, `ANYONE`, `ANYONE_ANONYMOUS`.
This folder is left at `MYSELF`: the URL only opens for a signed-in owner. Changing it means push,
new version, redeploy.

## Open it from the spreadsheet

**Film Stock ▸ Open the dashboard** puts the app in a window over your sheet — 1200×800, the same
`prototype.html`, reading and writing this spreadsheet as you. It needs only `clasp push` and a reload
of the spreadsheet, not a deployment, which makes it the quickest way to see a change you just made.
Two things to expect: the sheet underneath may say *changes were made elsewhere* when the dashboard
saves, because something outside the tab you are looking at just rewrote the rows; and browser find
does not reach inside the window, so use the page's own search box.

The deployment URL from step 4 is the same dashboard, for a full browser tab or a phone.

## What the page does when it is connected

Serve it and the status line stops saying `no file attached`. It reads:

```
FilmStocks · the spreadsheet is the file · read 3:50 PM
```

Change a quantity and it goes `saving`, then `last saved 3:50 PM` — about three-quarters of a second
after the last change, so a burst of taps is one write. If the round trip fails the line keeps
counting: `1 change not sent yet`, and a toast says what the sheet answered.

One control moves many lines at once: the **Frame size** selector beside the title rewrites every 120
and 220 line to the count that size gives, and the toast that follows puts the old numbers back.

What it writes is the same CSV **Save to CSV** would have written, and the importer is what receives
it. The browser still paints itself from `localStorage` first, so the page is never blank while the
sheet is thinking. Four consequences, all deliberate:

- **The whole state is written, not the tap.** Two tabs open and the last one to save wins; nothing
  merges two sets of edits.
- **A reload discards edits that never got written**, the way attaching a file always did.
- **Frame sizes travel one way** — the tab reaches the page, a size invented in the page reaches the
  sheet only as a word on a line, because the importer reads that tab and only Setup writes it.
- **The sheet owns the ids.** `FS-` and `H-` numbers come from the importer; the CSV has no id column.

## Checking it is still private

A signed-out request to the deployment should bounce to Google's sign-in wall:

```
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' https://script.google.com/macros/s/<deploymentId>/exec
302 https://accounts.google.com/ServiceLogin?...
```

`200` means it is public. `clasp list-deployments` shows what is out there; `clasp
delete-deployment <id>` removes one, except the automatic `@HEAD` entry, which is read-only and
harmless. To test a page change anonymously without making your own deployment public, put
`ANYONE_ANONYMOUS` in the manifest, push a throwaway version, deploy it, then delete that deployment
and restore the manifest.

`GET <exec URL>?action=inventory` answers with films, holdings, locations and frame sizes as JSON,
and `POST` takes one operation at a time — that is the seam for anything that is not this page.

# The detail

[docs/DESIGN.md](docs/DESIGN.md) holds the rest, and it is the longer, more careful half:

- **Basic usage** — features, searching and the `field:value` query box, favorites, adding and moving
  film, the catalog and custom fields, roll formats, locations, statistics, dark mode, and exactly
  what is saved where.
- **How the sheet side works** — what the importer does with a messy file, the four tabs, the HTTP
  seam and its operations.
- **Project Design** — the document the prototype grew from, with its original section numbers.
- **Roadmap** — what is in the prototype and what is not yet.
- **Files in this folder** — every file, including the two that never get committed.
