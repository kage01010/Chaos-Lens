# Setup and error reference

Run `npx --offline chaos-lens doctor` for browser and storage or add `--project notes` after registration. Inspect metadata with `npx --offline chaos-lens projects inspect node_modules/chaos-lens/samples/field-notes`. In the form use **Inspect project**, review the suggested files, confirm trust and choose **Check readiness**. Changing the target clears consent. The scan ignores hidden and dependency folders, considers up to 1,500 entries, four directory levels and 100 candidate specs. Enter relative paths manually when needed.

Ready describes the named probe. Information and Warning can indicate a deferred check. Error and Unsupported require a correction. A file can be readable while the executable configuration remains incompatible. Run a baseline to check actual execution. Copy diagnostics exports codes, fields and actions. Inspect the text before sharing it.

## CL-1001

Select an accessible local directory with a package manifest. Check path spelling and read access.

## CL-1002

Install the reviewed lockfile in that project. Inspect the resolved Playwright Test version and matching browser.

## CL-1003

Doctor distinguishes a missing executable from a failure during launch, first tab creation or shutdown. For a missing browser, install the distribution that matches the reviewed runner. For an installed browser, run `node scripts/browser-probe.mjs firefox` from the Chaos Lens source directory, substituting the selected engine. This isolates the browser from project code. Keep the browser sandbox enabled. An empty-page failure leaves that engine unverified.

## CL-1004

Use relative config and spec paths inside the chosen project. Review unsupported config features.

## CL-1005

Start the approved application and check the scheme and root response. Staging is deferred until authorization.

## CL-1006

Stop other writers. Check capacity, version and access. Back up the store before recovery.

## CL-1007

Cancellation can leave partial evidence. Check application state before repeating a test.

## CL-1008

Inspect the last observed step. Set a project budget of 3,000–300,000 ms per mode.

## CL-1009

Check engine support, profile identifier, versioned format and numeric bounds.

## CL-1010

Choose dashboard --port 0 or free the requested local port. Use one Field Notes server at a time.

## CL-1011

Check file permissions, available space and existing report names. Save to a new destination.

## CL-1012

Close duplicate desktop instances. Check per-user storage and the complete extracted runtime.

## CL-1013

Refresh the selected item. If it is unreadable, preserve the file and recover a separate backup.

## CL-1014

Check public IDs, required fields and trust. Reload stale settings or choose a unique ID.

## CL-1015

Check the Node runtime before diagnosing browser dependencies. The package requires Node 24.14.0 or newer. The tested line is 24.x.

## CL-1099

An operation stopped without a recognized cause. Check server availability and existing results before retrying.

[Browser matrix](compatibility.md) · [Recovery](migration.md) · [Troubleshooting](troubleshooting.md)
