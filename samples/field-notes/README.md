# Field Notes

A single-page synthetic survey journal. It runs independently with Node, its own package, a loopback server and a native Playwright test. No playground registration or Chaos Lens import is used.

![A synthetic marsh observation saved in the running journal](../../docs/images/project-field-notes.png)

## Run on its own

Use Node 24.14+ and pnpm 10.34.10. From this directory in a standalone copy run the following. In the full Chaos Lens workspace use the root frozen installation instead.

```sh
pnpm install
pnpm exec playwright install chromium --only-shell
pnpm start
```

Open [Field Notes](http://127.0.0.1:4399). Select **Marsh**, enter a synthetic observation and save. Reload the same tab. The journal stores the fields and pending state in session storage. The server acknowledges a POST with 204 and discards the content. This sample measures tab-level preservation and feedback, without durable backend storage.

In another terminal here, run `pnpm test`. [The spec](tests/save.spec.ts) checks for a POST to the local notes endpoint with the expected site and text, HTTP 204, the saved status and both fields after reload. When offline, it additionally checks the queued status and unchanged text. The app retries pending saves on an online event.

For a different port set `PORT` for the server and `NOTES_ORIGIN` to the matching loopback origin for the native test. The integrated test uses the registered base URL. Stop the server with Ctrl+C.

## Connect

Follow [the project quick start](../../README.md#try-field-notes) from the Chaos Lens root. If you copied the journal outside the workspace, replace `samples/field-notes` with its absolute directory. For a source copy register `playwright.config.ts` and `save=tests/save.spec.ts`. The compiled npm and desktop copies use `playwright.config.js` and `save=tests/save.spec.js`. The test logic is the same.
