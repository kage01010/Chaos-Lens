# Runner and browser compatibility

The playground owns its browser. Registered projects supply their own Playwright Test runner. The adapter reads the installed version rather than trusting a range in package.json. It accepts exactly 1.64.1, 1.65.2 and 1.66.0. Other patches, prereleases and malformed versions are rejected until tested.

| Playwright Test | Browser observed on Windows x64 | Verified here                                                                      |
| --------------- | ------------------------------- | ---------------------------------------------------------------------------------- |
| 1.66.0          | Chromium 160.0.8195.19          | Baseline, latency, download, upload, offline, CPU and viewport                     |
| 1.65.2          | Chromium 159.0.8154.6           | Same seven cases with matching project browser                                     |
| 1.64.1          | Chromium 156.0.8078.4           | Same seven cases with matching project browser                                     |
| 1.66.0          | WebKit 27.2                     | Baseline, temporary offline and viewport. CPU rejected.                            |
| 1.66.0          | Firefox 162                     | Experimental only. Page creation failed in a direct Playwright probe on this host. |

Use your reviewed project's lockfile and its own browser install command, such as `npx --offline playwright install chromium --only-shell` or `npx --offline playwright install webkit`. Select the engine on registration or pass `--browser webkit`. Chromium is the default. CPU, bandwidth and latency rely on Chromium DevTools Protocol. WebKit and experimental Firefox use context offline and viewport methods. The UI disables unsupported settings. For older Playwright releases only Chromium is enabled. Doctor reports the older project browser as unchecked until execution.

[Playwright connection compatibility](https://playwright.dev/docs/api/class-browsertype#browser-type-connect) requires matching major and minor versions. The default server comes from Chaos Lens. An older reviewed runner starts its own matching server in a disposable process. No project dependency is installed by inspection or registration.

## Supported tests

Choose a single reviewed config and explicit spec using the built-in page and Playwright expect. Use a root page returning 2xx, deterministic readiness checks and visible assertions after the change. A comparison runs the same code twice. Use public labels and disposable data. The runner uses one worker, zero retries and a bounded deadline. It does not reproduce every top-level config option. Multi-project matrices, webServer, global setup or teardown, configured launch or connect settings, proxies, repeated tests, extra windows, external origins, live reload and sockets are outside the supported contract. Check [registration details](projects.md).

Browser controls cannot isolate executable Node code. Use a single-origin app without redirects. In particular, routing in secondary engines cannot confine a redirect chain. A detected out-of-scope request invalidates the result. Avoid services with real integrations or secrets. Chromium shell and Playwright WebKit are distinct from installed desktop Chrome and Safari. Linux, macOS and hosted Actions remain unverified. See [current verification and the independent browser probe](compatibility-matrix.md).

## Root probes and HTTP error pages

The readiness probe requires a 2xx response at the HTTP or HTTPS root within 3.5 seconds. It never follows a redirect, even to the same origin. Start the application first. Staging probes wait for an authorized run.

A main-frame HTTP 4xx or 5xx response gives ENVIRONMENT_UNAVAILABLE even if the test deliberately asserts that status. The message identifies the test number, document response number within the test and HTTP status. Redirect responses count toward that number. The URL stays private. Run intentional error-page checks directly in Playwright.
