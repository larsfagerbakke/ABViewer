# ABViewer

Live Azure DevOps work item tree viewer. Cross-platform desktop app built with Electron.

## Folder overview

```
ABViewer/
├── .github/
│   └── workflows/
│       └── release.yml      Builds the RPM and MSI and creates a release on every push to main
├── .gitignore               Ignore rules (node_modules/, dist/, logs, IDE files)
├── CLAUDE.md                This file
├── LICENSE                  MIT license, requires keeping the copyright notice
├── README.md                Project description, requirements, install and build instructions
├── packaging/
│   ├── build-rpm.sh         Builds the unpacked app and the RPM into dist/
│   ├── abviewer.spec        RPM spec for the unpacked Electron output
│   ├── ABViewer.desktop     Desktop entry installed by the RPM
│   └── abviewer.png         256px icon installed by the RPM
└── src/
    └── app/                 Electron application
        ├── package.json            Version, scripts, dependencies
        ├── electron-builder.yml    Packaging configuration (MSI and unpacked Linux build)
        ├── main.js                 Main process: az token, Azure DevOps requests, polling, settings
        ├── preload.js              contextBridge API exposed to the page as window.api
        ├── index.html              Page markup and content security policy
        ├── renderer.js             Tree rendering and UI events
        ├── styles.css              Dark theme styles
        ├── make-icon.js            Renders icon.svg to icon.png and icon.ico (npm run icon)
        └── icon.svg, icon.png, icon.ico   Application icon
```

The tree lists only files that are not ignored by `.gitignore`. Update it whenever files or folders are added, moved or removed.

## Stack

- Electron 33, plain JavaScript, no bundler or UI framework
- Font Awesome Free for icons, loaded from `node_modules` (the content security policy allows only local resources)
- `electron-builder` for the MSI; the RPM is built by `rpmbuild` from `packaging/abviewer.spec`

## Behavior

- The user enters a work item ID. `main.js` fetches the item and all descendants through the `System.LinkTypes.Hierarchy-Forward` relation, one `workitemsbatch` request per 200 items per level.
- The `az` CLI is spawned only for the access token (cached until 5 minutes before expiry) and the default organization (`az devops configure --list`). `shell` is enabled only on Windows, where `az` is `az.cmd`.
- The tree is polled every 30 seconds. The renderer receives a new tree only when its hash changed. Polling pauses while the window is minimized or hidden.
- The last ID is stored in `settings.json` in the Electron user data folder.
- Only `https://` URLs are opened externally.

## Run and build

```
cd src/app
npm install
npm start
npm run dist:rpm     # Linux with rpmbuild
npm run dist:msi     # Windows
```

## Versioning and releases

- The version is `MAJOR.MINOR.PATCH` in `src/app/package.json`. Keep `package-lock.json` in sync by running `npm install` after changing it.
- Every push to `main` needs a new version. The release workflow fails when a release for the current version already exists.
- `.github/workflows/release.yml` builds the RPM (ubuntu) and the MSI (windows), then creates the release `v<version>` with both files.

## Conventions

- Markdown files state facts in the present tense. They contain no changelogs, history or dated entries.
- No personal or employer-specific data appears in code, comments or docs.
- `CLAUDE.md` is kept in sync with the code: update it in the same change that alters structure, behavior or conventions.
