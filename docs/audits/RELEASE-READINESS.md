# Release readiness · 0.3.1-rc.2

## Decisions

| Deliverable       | Recommendation                            | Conditions                                                                                                                                                                                                       |
| ----------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Source            | Candidate evaluation only                 | Restrict claims to the [verified matrix](../guides/compatibility-matrix.md). Gate any public prerelease on a clean extracted-tree verification, expected controls and documentation checks. No stable promotion. |
| CLI               | Candidate evaluation from a local tarball | Require a clean install outside the repository, doctor, real strict comparisons, correct negative controls and generated spec. No registry publication in this cycle.                                            |
| Windows portable  | Hold public release                       | Unsigned. Node-mode service and component tests cannot qualify the window, native exports or packaged app lifecycle.                                                                                             |
| Windows installer | Hold public release                       | Unsigned. No disposable Windows VM was available. Installation, upgrade and removal need separate native evidence.                                                                                               |

Final artifact results and any stricter decision accompany the archives. Do not transfer historical native passes to this build. Hosted Actions, Linux and macOS await actual execution. Firefox remains experimental and failed here. Source and CLI with Chromium can be assessed independently.

## Native Windows verification still required

1. Use a disposable, standard-user Windows x64 VM with default protections. Snapshot it before testing. Never point at a real installation or data folder. The installer shares its application ID and previous-version detection with earlier releases. Changing destination alone cannot isolate an upgrade.
2. Verify archive hashes, executable signatures and icon. With Node 24 and the prescribed managers run `pnpm setup:local`, `pnpm desktop:setup`, `pnpm desktop:build` and `pnpm desktop:smoke`. For an independent Electron check, put this in `desktop/ready.cjs` in a disposable checkout.

```js
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const dir = fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(), 'lens-qa-'))
app.setPath('userData', dir)
app.setPath('sessionData', dir)
console.log('entry', app.requestSingleInstanceLock())
const deadline = setTimeout(() => app.exit(2), 30000)
app
  .whenReady()
  .then(async () => {
    console.log('ready')
    const win = new BrowserWindow({
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false },
    })
    console.log('created')
    await win.loadFile(__dirname + '/loading.html')
    console.log('loaded')
    clearTimeout(deadline)
    win.close()
    app.quit()
  })
  .catch(() => app.exit(1))
```

3. From the root run `desktop\node_modules\.bin\electron.cmd desktop\ready.cjs`. Require all four messages and exit zero. Then set `$env:CHAOS_LENS_DIAGNOSTICS='1'` and launch the actual application in that VM. Use an external watchdog if the runtime never enters JavaScript. Capture stderr and stage names. Never bypass a trust warning. Verify Chromium detection for a clean profile, skip, no network, a failed cache location, an interrupted download, explicit retry and recovery. Require a successful tab before calling installation complete.
4. On separate snapshots test the full portable folder and assisted per-user installation. Check destination, app name, icon, version, Start menu and desktop shortcuts. Launch each way, launch twice, require one focused window, then close and relaunch. Test service failure, restart and monitor removal. Resize, reposition and check visible normal bounds under multiple DPI settings.
5. Complete onboarding, change system, dark and light themes, register the independent sample, edit and archive a profile, and retain a passing pair and a cancellation. Check these values after restart. Save HTML, Markdown and JSON through native dialogs, reopen saved files offline and compare identifiers, timeline and verdicts. Cancel a dialog and induce a failed save to an unwritable test destination. Confirm useful feedback without deleting prior exports.
6. Close idle, during execution, after cancellation and during failed browser startup. Check owned browser, helper and service processes, loopback listeners, temporary jobs and SQLite handles. Repeat after an upgrade from an earlier installed release with seeded history. Check path-dependent registrations and all preferences after migration.
7. Uninstall normally. Check shortcut and executable removal, absence of running helpers and retention of expected user data. Reinstall and reopen the same records. Restore the VM snapshot. Verify signed release files using the [desktop signing procedure](../guides/desktop.md).

No code-signing keys were supplied or requested. A passing signature check and an actual native lifecycle run remain independent release requirements.
