# GK | Security Hub — Dynamic GitHub Pages build

This version is based on the `GK_Security_Hub_Local.zip` package you supplied. It keeps the existing four-tab design and portfolio, but changes document discovery for the published GitHub Pages website.

## What is dynamic

When the website is hosted on GitHub Pages, `js/app.js` reads the repository's current file tree using the public GitHub REST API.

- **Daily Brief:** automatically selects the newest `.html` or `.htm` file under `Report/`.
- **Reports:** lists every `.html` and `.htm` file under `Report/`, newest dated filename first, with search.
- **Resource:** lists every file under `Resource/`, including files in any depth of nested subfolders. Folder names appear as expandable folder icons.
- **Refresh:** each listing has a Refresh button. The page also checks for changes every five minutes.
- **About:** keeps the existing portfolio and `profile/profile.jpg`.

You do not need to edit `index.html`, `app.js`, or a JSON catalogue when adding documents to the hosted repository.

## Repository configuration

The current JavaScript configuration is set to:

```js
owner: "ganeshkrishnan-gk",
repo: "ganeshkrishnan-gk.github.io",
branch: "main",
reportFolder: "Report",
resourceFolder: "Resource"
```

If the repository branch is not `main`, change only the `branch` value in `js/app.js`.

## Required repository layout

Upload the *contents* of this package into the root of:

`https://github.com/ganeshkrishnan-gk/ganeshkrishnan-gk.github.io`

Keep this structure:

```text
repository root/
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── app.js
│   └── catalog.js
├── profile/
│   └── profile.jpg
├── Report/
│   ├── report-2026-12-25.html
│   └── ...
└── Resource/
    ├── Network Security/
    ├── Cloud Security/
    └── ...
```

Folder names are case-sensitive on GitHub Pages. Keep the names exactly `Report` and `Resource`.

## How to add future documents

1. Add the new report file inside the repository's `Report/` folder, or add a resource anywhere inside `Resource/`.
2. Commit the new file(s) to the `main` branch.
3. Open or reload the GitHub Pages website. You can also click Refresh in the Reports or Resource tab.

No website source file needs to be edited for routine document additions.

The Daily Brief identifies the newest report from a date in its filename, such as `2026-12-26.html` or `Cyber_Intelligence_Daily_2026-12-26.html`. Use `YYYY-MM-DD` in report filenames for reliable chronological sorting.

## Local preview

You can still double-click `index.html` to preview the package locally. Browsers do not allow a `file://` page to enumerate arbitrary folders, so local preview uses the bundled `js/catalog.js` snapshot. If you add files and want the local preview catalogue updated, run:

```powershell
python generate_catalog.py
```

The published GitHub Pages website does **not** depend on this generator or on `catalog.js`; it discovers the repository contents from GitHub automatically.

## API limits and refresh

The website makes one unauthenticated GitHub API request on page load and then checks every five minutes while the page is open. GitHub applies an unauthenticated API rate limit (commonly 60 requests per hour per IP), so the refresh interval is deliberately conservative. A manual Refresh button is also available.

If the repository is private, the API request will not work without authentication. Do not put a personal access token in public website JavaScript. The repository must be public for this no-token approach.

## Notes

- The report folder is filtered to HTML files only.
- Resource lists all files found under `Resource/`.
- Empty folders are not represented by Git because Git does not track empty directories; add a placeholder file if you need an empty folder to exist in the repository.
- GitHub Pages must be enabled for the repository, with the correct publishing source/branch.
