# Windows desktop preview archive

> Native desktop distribution is deferred. The commands and filenames below document earlier local builds. Use the [browser dashboard](../../README.md#get-started) for 0.3.1.

The per-user installation observations below apply to 0.3.0. The 0.3.1-rc.2 builds were local previews. Smoke tests simulate browser installer failures and verify temporary file cleanup. The separate [stabilization exercise](../audits/STABILIZATION.md) interrupted a live download. The packaged smoke suite simulates installer events and interrupts a local experiment. Native prompts, full upgrades and recovery still need manual checks.

The Windows x64 installer and portable ZIP are **unsigned local candidates**. Windows may warn or block execution. Do not bypass trust warnings. Use [the source route](setup.md) if your machine requires signed software. Earlier native observations belong to 0.3.0 only. No native installation, shortcut, launch or export pass is claimed for rc.2. See the [release gates](../audits/RELEASE-READINESS.md).

1. Verify the supplied SHA-256 checksum. For the portable build, extract the **whole** ZIP into a normal user-readable directory. Keep the resources folder beside `Chaos Lens.exe`. For a trusted signed release use the assisted per-user installer.
2. Start Chaos Lens. The isolated window serves local assets. The app checks the matching Playwright shell. With an empty browser cache it offers an installation or the option to continue without a browser. Pressing Escape or accepting the default continues without downloading anything. You can inspect saved results without Chromium. Execution requires the browser. You can install it separately with `npx playwright@1.66.0 install chromium --only-shell`.
3. Use Ctrl+O for Projects, Ctrl+N for a new experiment and Ctrl+, for preferences. **Browse folders** opens the native picker. Choose an export from a result to request a save location.
4. Use **View → Open data folder** to locate settings, bounds and history. Back up the entire directory with the app closed before an upgrade or uninstall. The installer is configured to preserve user data. The portable app also uses per-user storage.

![Historical 0.3.0 Windows desktop first launch](../images/desktop-03.jpg)

## Building

Start from a source archive with Node 24, npm and pnpm 10.34.10. Run on the OS you intend to target. The desktop build uses separate npm lockfiles and the compiled service. Browser downloads and Electron packaging resources require network access on an empty cache.

```sh
pnpm setup:local
pnpm desktop:setup
pnpm desktop:build
pnpm desktop:smoke
```

On Windows, run `node --test desktop/packaging.test.mjs` after building to check the actual app archive and build-tool resolution. The desktop lock scopes semver and minimatch overrides to the affected builder and universal packager consumers. Keep these aligned with the reviewed lockfiles and retest file filtering before changing them. The Windows packaging workflow checks both dependency resolution and the archived shell files.

The two older build tools, @electron/asar 3.4.1 and rimraf 2.6.3, expect the callback API of glob 7. The desktop lock resolves those imports to a private adapter in `desktop/callback-glob`. It uses glob 14.0.9 from the existing runtime lock under the `modern-glob` alias and handles Windows separators. The npm override paths are relative to each consumer under node_modules. The `desktop/.npmrc` file enables `install-links` to install this local dependency as a copy. Use `npm ci --prefix desktop --ignore-scripts` after adapter changes and verify `npm ls --all --prefix desktop`. Recheck the consumer paths and remove the adapter when both tools support the current API. The desktop runtime has a separate lock and does not use the adapter.

On a disposable Windows desktop with the matching browser installed, run `pnpm desktop:native` after building. The service smoke test runs a Field Notes comparison and reads its saved report after restart. The native test first asks the locked Electron runtime to open a local loading screen in an isolated profile. It then uses Playwright to exercise the unpacked executable with a fresh profile, check the preload bridge, change a preference, quit, verify both loopback listeners closed and check the preference after relaunch. This test uses local automation endpoints. Run it only on a trusted, isolated test machine.

After the browser process starts, the service allows ten seconds for its first tab. A timeout closes the probe browser, reports CL-1003 and lets the dashboard start for inspection. Stopping the service or losing its parent cancels this wait. The packaged smoke test uses the real browser with a deliberately stalled first tab to exercise these paths. Doctor applies the same first-tab deadline.

If the app reports CL-1012 while acquiring the instance lock, close any other instance and check that the application data directory is accessible to this user. A second launch with a functioning lock focuses the original window.

An exit before the entry marker means the control did not record its first JavaScript milestone. Keep the exact exit code and stage. The code alone cannot identify the cause. Keep Windows protections and renderer sandboxing enabled. A successful service test cannot establish window readiness.

The same command selects Windows NSIS, Linux AppImage or macOS DMG on the corresponding native host. Linux and macOS configurations have no verified artifacts here. Packaging tools or platform libraries may be required. To produce a portable ZIP on Windows, install 7-Zip with its command line on PATH. Start in the repository root with a new output filename and check the result before distributing it.

```powershell
$archive = Join-Path (Get-Location) 'Chaos-Lens-Portable-0.3.1-rc.2-x64.zip'
if (Test-Path -LiteralPath $archive) { throw 'Choose an unused archive name' }
Push-Location desktop/dist/build/win-unpacked
try {
  7z a -tzip -mx=4 $archive '.\*'
  if ($LASTEXITCODE) { throw 'Compression failed' }
  7z t $archive
  if ($LASTEXITCODE) { throw 'Integrity check failed' }
} finally {
  Pop-Location
}
```

The installer and unpacked directory are in `desktop/dist/build`. The command above places the ZIP in the repository root. Smoke tests cover the service lifecycle separately from native controls. Before public desktop release, sign the final binaries with the publisher's certificate, verify trust and test the installer, upgrade, data retention, export and uninstall on a clean account. [Architecture](../../ARCHITECTURE.md) · [NSIS options](https://www.electron.build/nsis/)

## Future Windows signing

These binaries are **unsigned previews**. A release publisher needs a current publicly trusted code-signing identity for its real organization and access to a controlled signing service or hardware-backed key. Use a dedicated Windows build agent. Follow [electron-builder signing](https://www.electron.build/docs/features/code-signing/code-signing-win/) and its [environment reference](https://www.electron.build/docs/environment-variables/). Supported routes include Windows certificate store with SignTool, and a managed signing service with the appropriate provider configuration. Where certificate policy allows a file credential, the builder recognizes WIN_CSC_LINK and WIN_CSC_KEY_PASSWORD. Supply secrets only via the build agent's protected credential mechanism. Keep keys, passwords and temporary certificates out of this project and logs.

Use a clean official build with the matching version, approved timestamp service and signing identity configured. Set CHAOS_LENS_REQUIRE_SIGNING=1 on that agent and run the desktop build. The configuration disables publishing and requires a signature when this variable is set. Confirm the publisher, trusted chain and timestamp on both the packaged Chaos Lens.exe and the final Setup executable. Verify the extracted executable again after creating the portable ZIP. Recompute hashes after signing.

```powershell
signtool verify /pa /all /v "desktop/dist/build/win-unpacked/Chaos Lens.exe"
signtool verify /pa /all /v "desktop/dist/build/Chaos-Lens-Setup-0.3.1-rc.2-x64.exe"
```

Use [Microsoft's verification procedure](https://learn.microsoft.com/en-us/windows/win32/seccrypto/using-signtool-to-verify-a-file-signature). No certificate or authenticated signing run was available in this audit.
