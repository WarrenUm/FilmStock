# Film Stock Tracker

![The My stock tab in dark mode: the file and theme bar, the search box and filter chips, a pinned favourites strip, then films grouped by storage location with quantity steppers and exposure counts.](docs/filmstock-main.png)

A film stock tracker based on Apps Script. It uses google sheets to store film info. Then, displays an html page for the UI. It provides quick stats and filtering to better understand the film I have and where I put it.

# Quick start

Copy the Code.gs and prototype.html file into the Apps Script project in your spreadsheet — open that from the spreadsheet's **Extensions → Apps Script** menu. Reload the spreadsheet and confirm any authorizations; Google asks once, so allow it. In the **Film Stock** menu, click **Set up the tabs**. You may import existing info directly into the sheets if you want: **Import CSV from Drive…** asks for the name of a CSV file already in your Drive, or paste the whole file into cell A1 of the tab you are on and click **Import CSV pasted into cell A1**. Click **Open the dashboard** from the same menu to show the Film Stock Tracker interface. It opens inside the spreadsheet, so nothing needs deploying or starting.

That route is copy and paste. To work from this folder with clasp instead — your own OAuth client, this folder's binding to the spreadsheet, pushing, versions and deployments — see [Google Auth Setup](docs/Google%20Auth%20Setup.md). You can also double-click `prototype.html` to look around on its own; changes stay in that browser and never reach the spreadsheet.
