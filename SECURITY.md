# Security policy

## Report a vulnerability

**Keep the technical details private.** Please report suspected data exposure, access outside an approved origin, unsafe report rendering, or unexpected code execution through a confidential channel. Avoid posting a public issue, pull request, screenshot or workflow log that describes the flaw.

1. Open the repository's **Security** or **Security and quality** tab. If **Report a vulnerability** is available, follow [GitHub’s private reporting instructions](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately).
2. If the option is absent, use a private channel you already have with the maintainer. Otherwise open a [contact request](https://github.com/kage01010/Chaos-Lens/issues/new?title=Security%20contact%20request) containing only “How can I contact the maintainer privately about security?” Wait for a verified private route before sharing details. An issue is visible to other repository readers.

In the **private report**, include the affected version or commit, OS, Node and Playwright versions, browser, interface used, expected behavior, observed impact and the smallest synthetic example that demonstrates it. Mention any workaround and whether you want credit. Omit tokens, cookies, personal paths, real account data, browser profiles and database files. Revoke any exposed credentials through their provider.

## Coordinated disclosure

Use disposable data and systems you own or have permission to test. Stop if you encounter someone else's data. Do not access further records, disrupt services, or test production through Chaos Lens.

Keep follow-up discussion in the private channel. The maintainer can confirm the scope, reproduce the issue, and coordinate a fix, regression test and disclosure date with the reporter. Please raise any disclosure deadline early and allow time for affected users to update. If you need a status update, follow up privately. See [GitHub's coordinated disclosure guidance](https://docs.github.com/en/code-security/concepts/vulnerability-reporting-and-management/coordinated-disclosure).

## Supported versions

The npm scope covers the engine, CLI, browser dashboard and CI integration. Native desktop code and installer tooling are separate and deferred. Security fixes target the latest npm release and the current main branch. Older snapshots and unsigned desktop previews have no separate maintenance branch. Reports about older builds are welcome, especially when the behavior also occurs on `main`.

## Local data and access

This pre-release is for one trusted local user. The dashboard and playground explicitly disable HTTP/2 and pin Fastify 5.12.10. The [upstream advisory](https://github.com/fastify/fastify/security/advisories/GHSA-7qrp-hgc9-5878) concerns HTTP/2 stream resets. Check your archive checksum and run `npm ls fastify --all` to identify an older installation. Include the archive hash or Git revision when reporting a problem with a local build.

The dashboard is a loopback service. The control server has no account or password. It binds to 127.0.0.1, checks host and origin, requires a custom header for writes and serves its own assets. Do not expose it through forwarding, proxies or public interfaces. Other local processes may access data or submit jobs.

## Registered projects

**Treat registration like running a local test command.** Trust only a local repository and dependency tree you have reviewed. Config modules, specs and imported fixtures are executable code with your filesystem, environment, network access and user permissions. Re-review changes before each run. Trust applies to the registered location, without pinning its contents. The fingerprint helps compare two results. It does not provide integrity enforcement. The runner spawns Node with an argument list, without accepting shell commands from dashboard inputs. It does not sandbox developer code.

The adapter checks a single registered origin, blocks service workers and limits HTTP traffic on the instrumented Chromium target. The supported contract excludes extra origins, pages and sockets. Browser controls cannot confine Node code, background activity, unsupported targets or backend integrations. Use an appropriately isolated QA environment, public labels, synthetic records and limited test accounts. Never put credentials in registration fields, URLs, test names or labels. Never register production. Staging requires permission at registration and each run. [Staging policy](docs/guides/staging.md)

SQLite stores local paths, the approved origin, configuration, suite aliases and a sanitized record of observations. Local dashboard and project management CLI output can reveal that registration. Project reports include names, IDs, versions, source positions, fingerprints, timing and optionally request methods, types and statuses. They exclude configuration paths, URLs, raw logs, exception text, screenshots, cookies, headers, assertion values and bodies. Use `--summary-only` to omit request events. Review exports before sharing. SQLite files are unencrypted. Protect backups and downloaded files.

The adapter uses a temporary directory and private browser per run. Normal teardown removes temporary runner output. Crashes or forced process termination may leave temporary data and interrupt developer cleanup. Tests and their dependencies can write artifacts or contact services independently. Inspect your own test configuration. No built-in telemetry or external analytics are required.

## Playground

The playground runner constructs destinations from a fixed fixture catalog and a fresh loopback port. Workflows do not accept URLs, JavaScript, arbitrary selectors, shell commands or request headers. Synthetic 401 responses stand in for authentication. There are no real tokens.

Only enter synthetic values. The full validated scenario, target values, environment information, optional screenshot and trace remain in the configured SQLite file. The recorder omits request bodies, URL queries and raw console strings outside a fixed fixture message pattern. It records response status, mock delay and browser network errors. No project telemetry is sent. Reports embed field values. Exported regression files and minimization evidence contain workflow inputs. Reduction traces are independent local exports outside automatic database retention. Inspect them before sharing. Deletion and retention do not securely erase disk pages, backups or exported artifacts.

## CI logs and artifacts

Use `chaos-lens ci` for sanitized comparisons. Its summaries contain outcomes, counts, durations, profile, browser and runner versions, policy and fixed guidance. The CLI can print fixed usage hints in the terminal. Review summaries before sharing. Ordinary commands such as `doctor`, `projects` and `run` can reveal paths, versions or project metadata. Keep their output private.

Keep secrets out of command arguments. A workflow can log the command before Chaos Lens starts. Shell tracing, package managers, crashes and trusted suite code can produce their own output. Set `GITHUB_STEP_SUMMARY` and `--output` only to trusted, dedicated destinations. Keep jobs isolated, use read-only access and avoid production secrets. Never upload raw logs or the whole workspace.

## Desktop, profiles and automation

The deferred native app is absent from the npm package. Its source loads local assets with renderer sandboxing and context isolation enabled. Node integration is disabled. The bridge exposes a directory picker to the main frame only. The local service and selected project run with the user's privileges. The unsigned build is for local evaluation. Respect OS trust warnings. No automatic updater or remote dashboard is included.

Secondary browser interception is best effort for single-origin applications without redirects. Browser rules cannot secure untrusted code. Do not grant sensitive environment variables or repository write permissions to a test job. Keep [pull request checks](docs/guides/ci.md) read-only and run optional manual workflows only on reviewed code. Inspect exported metadata before sharing. Profiles contain declarative values only. Treat names and descriptions as public. Browser cache downloads contact package or browser vendors explicitly during setup.
