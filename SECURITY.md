# Security and local data

This pre-release is for one trusted local user. The control server has no account or password. It binds to 127.0.0.1, checks host and origin, requires a custom header for writes and serves its own assets. Do not expose it through forwarding, proxies or public interfaces. Other local processes may access data or submit jobs.

## Registered projects

**Treat registration like running a local test command.** Trust only a local repository and dependency tree you have reviewed. Config modules, specs and imported fixtures are executable code with your filesystem, environment, network access and user permissions. Re-review changes before each run. Trust applies to the registered location, without pinning its contents. The fingerprint helps compare two results. It does not provide integrity enforcement. The runner spawns Node with an argument list, without accepting shell commands from dashboard inputs. It does not sandbox developer code.

The adapter checks a single registered origin, blocks service workers and limits HTTP traffic on the instrumented Chromium target. The supported contract excludes extra origins, pages and sockets. Browser controls cannot confine Node code, background activity, unsupported targets or backend integrations. Use an appropriately isolated QA environment, public labels, synthetic records and limited test accounts. Never put credentials in registration fields, URLs, test names or labels. Never register production. Staging requires permission at registration and each run. [Staging policy](docs/guides/staging.md)

SQLite stores local paths, the approved origin, configuration, suite aliases and a sanitized record of observations. Local dashboard and project management CLI output can reveal that registration. Project reports include names, IDs, versions, source positions, fingerprints, timing and optionally request methods, types and statuses. They exclude configuration paths, URLs, raw logs, exception text, screenshots, cookies, headers, assertion values and bodies. Use `--summary-only` to omit request events. Review exports before sharing. SQLite files are unencrypted. Protect backups and downloaded files.

The adapter uses a temporary directory and private browser per run. Normal teardown removes temporary runner output. Crashes or forced process termination may leave temporary data and interrupt developer cleanup. Tests and their dependencies can write artifacts or contact services independently. Inspect your own test configuration. No built-in telemetry or external analytics are required.

## Playground

The playground runner constructs destinations from a fixed fixture catalog and a fresh loopback port. Workflows do not accept URLs, JavaScript, arbitrary selectors, shell commands or request headers. Synthetic 401 responses stand in for authentication. There are no real tokens.

Only enter synthetic values. The full validated scenario, target values, environment information, optional screenshot and trace remain in the configured SQLite file. The recorder omits request bodies, URL queries and raw console strings outside a fixed fixture message pattern. It records response status, mock delay and browser network errors. No project telemetry is sent. Reports embed field values. Exported regression files and minimization evidence contain workflow inputs. Reduction traces are independent local exports outside automatic database retention. Inspect them before sharing. Deletion and retention do not securely erase disk pages, backups or exported artifacts.

## Reporting issues

Only the current development line receives fixes. Use the repository's private vulnerability reporting channel if enabled. Otherwise request a private contact from the maintainer without posting technical details publicly. Include a minimal synthetic reproduction, version, impact and affected boundaries in the private report.

## Desktop, profiles and automation

The native app loads local assets with renderer sandboxing and context isolation enabled. Node integration is disabled. The bridge exposes a directory picker to the main frame only. The local service and selected project run with the user's privileges. The unsigned build is for local evaluation. Respect OS trust warnings. No automatic updater or remote dashboard is included.

Secondary browser interception is best effort for single-origin applications without redirects. Browser rules cannot secure untrusted code. Do not grant sensitive environment variables or repository write permissions to a test job. Use the manual [workflow](.github/workflows/reliability.yml) only on reviewed code. Inspect exported metadata before sharing. Profiles contain declarative values only. Treat names and descriptions as public. Browser cache downloads contact package or browser vendors explicitly during setup.
