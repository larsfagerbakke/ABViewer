# ABViewer

A live tree view of an Azure DevOps work item. Enter the ID of an epic, feature or story and ABViewer shows everything below it, then keeps the tree up to date while you work. Built with Electron. Runs on Windows and Linux.

## Features

- Shows a work item and all of its child items as a tree
- Refreshes every 30 seconds and redraws only when something changed
- Pauses while the window is minimized or hidden and refreshes when it returns
- Work item type icons and state colors; abandoned and removed items sort last and are dimmed
- Assignee shown as the mail alias
- Linked GitHub pull requests shown on each item and opened in the browser on click
- Opens any item in Azure DevOps with one click
- Remembers the last work item ID
- Signs in through the Azure CLI, so there is no token or password to manage

## Requirements

- [Azure CLI](https://learn.microsoft.com/cli/azure/install-azure-cli) signed in with `az login`
- The Azure DevOps extension: `az extension add --name azure-devops`
- A default organization, set once with:

  ```
  az devops configure --defaults organization=https://dev.azure.com/<your-organization>
  ```

ABViewer calls `az` only to get an access token (cached until shortly before it expires) and to read the default organization. All work item data is fetched from the Azure DevOps REST API in batches of 200.

## Install

Packages are published on the [releases page](https://github.com/larsfagerbakke/ABViewer/releases).

### Fedora

1. Download `abviewer-<version>-1.x86_64.rpm` from the latest release.
2. Install it with `dnf`, which also pulls in missing dependencies:

   ```
   sudo dnf install ./abviewer-*.rpm
   ```

3. Start ABViewer from the application menu or run `abviewer`.

The package installs the app to `/usr/lib/abviewer`, the `abviewer` command to `/usr/bin`, a desktop entry and an icon. Install a newer RPM the same way to update. Remove it with:

```
sudo dnf remove abviewer
```

### Windows

1. Download `abviewer-<version>-x64.msi` from the latest release.
2. Run it and follow the installer. ABViewer is installed per user and appears in the Start menu.

Uninstall it from Settings, Apps.

## Usage

1. Type a work item ID and press Watch.
2. The tree loads and updates itself. The time of the last refresh is shown next to the button.
3. Click the arrow on a row to open the item in Azure DevOps, or a pull request badge to open it on GitHub.

## Run from source

Requires [Node.js](https://nodejs.org) 20 or newer.

```
cd src/app
npm install
npm start
```

## Build packages

Packages are written to `dist/`.

| Package | Command | Must run on | Also needs |
| --- | --- | --- | --- |
| Fedora RPM | `npm run dist:rpm` | Linux | `rpmbuild` |
| Windows MSI | `npm run dist:msi` | Windows | none, WiX is downloaded by electron-builder |

Run both commands from `src/app`.

## Releases

Every push to `main` builds the RPM on Ubuntu and the MSI on Windows, then creates a GitHub release named after the `version` in `src/app/package.json`. The workflow fails if a release for that version already exists, so increase the version before merging.

## Project layout

| Path | Purpose |
| --- | --- |
| `src/app/main.js` | Main process: `az` calls, Azure DevOps requests, polling |
| `src/app/preload.js` | Safe bridge between the main process and the page |
| `src/app/renderer.js`, `index.html`, `styles.css` | The user interface |
| `src/app/electron-builder.yml` | Packaging configuration |
| `packaging/` | RPM spec, desktop entry and build script |
| `.github/workflows/release.yml` | Release pipeline |

## License

[MIT](LICENSE). The copyright notice and license text must be kept in all copies or substantial portions of the software.
