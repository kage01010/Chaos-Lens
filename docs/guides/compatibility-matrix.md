# Chaos Lens 0.3.1 compatibility

Windows x64, build 26300.10251, Node 24.24.0. VERIFIED means a local test produced the observation. UNSUPPORTED means deliberately excluded by the adapter. FAILED is an observed failure. ENVIRONMENT BLOCKED identifies a demonstrated host barrier. NOT TESTED means there is no result to rely on.

The 0.3.1 verification with Fastify 5.12.10 covered 21 Chromium runs and three WebKit runs. Firefox observations below are historical.

## npm release scope

Use Node 24.x from 24.14.0. Windows x64 with Node 24.24.0 is the measured environment. [Exact runner versions and browser builds](compatibility.md) apply to registered projects. Chromium covers ten playground scenarios and six registered disruptions. WebKit covers registered comparisons only. The browser dashboard runs from the local CLI without a native desktop host. Firefox is excluded from stable support. Its historical probe results below are retained for diagnosis.

## Playwright 1.66.0 on Windows

| Check                                    | Chromium 160.0.8195.19 | WebKit 27.2 | Firefox 162.0 |
| ---------------------------------------- | ---------------------- | ----------- | ------------- |
| Distribution, launch and context         | VERIFIED               | VERIFIED    | VERIFIED      |
| Empty page                               | VERIFIED               | VERIFIED    | FAILED        |
| Local page, click and raw PNG            | VERIFIED               | VERIFIED    | NOT TESTED    |
| Registered Field Notes baseline          | VERIFIED               | VERIFIED    | FAILED        |
| Checks, timeline and offline save        | VERIFIED               | VERIFIED    | NOT TESTED    |
| Narrow viewport control                  | VERIFIED               | VERIFIED    | NOT TESTED    |
| CPU, latency, download and upload        | VERIFIED               | UNSUPPORTED | UNSUPPORTED   |
| Offline comparison, HTML, Markdown, JSON | VERIFIED               | VERIFIED    | NOT TESTED    |
| Cancel at context readiness, twice       | VERIFIED               | VERIFIED    | NOT TESTED    |
| Direct context and browser close         | VERIFIED               | VERIFIED    | VERIFIED      |
| Registered screenshot capture            | UNSUPPORTED            | UNSUPPORTED | UNSUPPORTED   |

The standalone probe checks a PNG from the raw browser. Registered projects omit screenshots. The built-in playground uses Chromium and has its own screenshot option. The two working engines recorded five baseline assertions and seven in the queued offline path. Both observed HTTP 204 on POST. Two separate context cancellations per engine ended after one cancelled run with a browser-close event. Neither secondary engine can execute a CPU control. The adapter rejects it before contacting the app.

Only Chromium is allowed with Playwright Test 1.64.1 and 1.65.2. Each project's own matching Chromium (156.0.8078.4 and 159.0.8154.6 respectively) passed the baseline and all six profiles. Doctor defers their browser check to the trusted execution process. Do not infer another patch or platform. The versions, hints and capabilities used by the UI, service and CLI live in `packages/shared/compatibility.ts`. Experimental Firefox remains selectable for diagnosis only. Use a single reviewed, local origin without redirects. WebKit routing cannot guarantee redirect containment. A rejected result does not undo network activity.

## Deferred Firefox investigation with a new browser cache

In an empty directory install the official Playwright distribution. Copy `scripts/browser-probe.mjs` here from the release. It imports no Chaos Lens code. Use a fresh cache path for each installation.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path (Get-Location) ([guid]::NewGuid().ToString())
npm install --save-exact playwright@1.66.0
npx --offline playwright install firefox
node browser-probe.mjs firefox
```

If needed, set DEBUG to pw:browser for this terminal. Redact private paths from logs. An empty page must precede the local HTTP listener, click, PNG and clean disconnect. Only if that probe succeeds, run `node scripts/verify-browser.ts firefox` from the source checkout to verify the timeline, offline branch, reports and cleanup. With the same cache, run `pnpm chaos-lens ci --sample --browser firefox --profile offline --policy strict`. Require two passing runs, a real save and exit zero. Repeat for WebKit and Chromium using their respective installs. No fallback, launch flags or permission changes are required by this procedure.

A fresh official Firefox revision 1586 matched all 62 cached distribution files. The executable SHA-256 was 7f2fc85c8894bae2375ecf223cca30b93078837e2979bc0bbb5fe48f26cc5ee3. These are local comparisons, not independent publisher authentication. The clean run launched at 1154 ms and created the context at 1268 ms. Firefox reported a failed tab subprocess launch at SB::LA::SpawnTarget with error -2147024809 (0x80070057). The first newPage rejected at 1934 ms. Context closed at 1964 ms, and the parent exited zero by disconnect at 2381 ms. Parent exit does not make this a pass.

The same stage failed with a second temporary root and a second binary location. Profiles and temporary files were creatable. Other engines worked. The machine had spare memory and disk. No missing library was reported. These observations narrow the issue to child launch before content and leave host policy, runtime compatibility and a browser defect open. The [Playwright browser guide](https://playwright.dev/docs/browsers) describes matching distributions. [Mozilla bug 2100269](https://bugzilla.mozilla.org/show_bug.cgi?id=2100269) discusses a similar launch symptom during updates. No update race was established here. No version change, alternate executable or sandbox workaround is justified.

## Repository verification

On 17 December 2026 the local Windows probes again passed for Chromium and WebKit. Both integrated comparisons recorded 5 baseline and 7 disrupted checks, HTTP 204, reconnection, matching stored timelines, three report formats and browser closure. Firefox launched, created a context and crashed at the first empty page. The independent probe returned failure. The integrated Firefox check was skipped on this pass. That local probe did not exercise hosted runners.

## Platform scope

| Platform            | npm CLI and browser dashboard             | Hosted jobs |
| ------------------- | ----------------------------------------- | ----------- |
| Windows x64         | Locally verified within the runner matrix | NOT TESTED  |
| Ubuntu x64          | NOT TESTED                                | NOT TESTED  |
| macOS ARM64 and x64 | NOT TESTED                                | NOT TESTED  |

This table records local testing. For hosted results on a specific revision, see [Verify Chaos Lens](https://github.com/kage01010/Chaos-Lens/actions/workflows/ci.yml). Desktop and installer qualification are deferred.
