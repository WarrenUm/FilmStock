# Google auth

You only need this page if you want to change the code from your own computer. If you copied the two
files into the Apps Script editor, the spreadsheet's **Film Stock** menu does everything else.

This project uses **an OAuth client** to auth with Google and use clasp for deploying.

1. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create a project
   and, under *OAuth consent screen*, choose **External** and add your own address as
   a **test user**.
2. *Credentials → Create credentials → OAuth client ID*, type **Desktop app**, create it,
   **Download JSON**.
3. Save that file in the project folder as `oauth-client.json` and tighten it: `chmod 600 oauth-client.json`.
   It holds a secret, so it is gitignored — as is `.clasp.json` below.
4. Run `clasp login --creds oauth-client.json` in your terminal. Click allow on the browser window that opens. 
5. `clasp show-authorized-user` to see who you are, `clasp open-api-console` if a call says an API is
   off — the Apps Script API has to be enabled for the project. Enable it in the Apps Script API settings in the browser.

# Setting up the sheet connection

## 1. Bind this folder to a spreadsheet

Write `.clasp.json` here, or `clasp clone <scriptId>` into an empty folder. The two ids are all a
binding is:

```json
{
  "scriptId": "<your-scriptid>",
  "parentId": "<your-parent-id>",
  "rootDir": "./"
}
```

`parentId` is the spreadsheet itself; `scriptId` is the container-bound script behind it
(*Extensions → Apps Script*, then look at the URL).

## 2. Push the code and make the tabs

```
clasp push
```

Open the spreadsheet, reload, and choose **Film Stock ▸ Set up the tabs**. That creates *Film Stocks*,
*Holdings*, *Locations*, *Frame Sizes* and *Import Report* with headers, widths, frozen header rows
and pick-lists.

## 3. Deploy it

The `/exec` URL is what serves the page, and it only ever serves a saved **version**:

```
clasp version "what changed"
clasp create-deployment -V 7 -d "Film Stock page"     # first time; note the deployment id
clasp redeploy <deploymentId> -V 8                    # every time after
```

The page then has its own web address, ending in `/exec`. Run `clasp open-web-app <deploymentId>` to
open it, and **Deploy → Manage deployments** in the Apps Script editor shows the same address — that is
the one to bookmark. If the deployment id gets lost, `clasp list-deployments` prints them.
