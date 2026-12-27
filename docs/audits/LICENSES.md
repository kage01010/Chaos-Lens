# License review for Chaos Lens 0.3.3

**Scope** — Repository manifests, locked dependency metadata, the public npm archives, and a local rebuild on Windows x64. This is an engineering inventory. It does not certify legal compliance or cover future releases.

## What ships

The [root manifest](../../package.json) declares `Apache-2.0`. The [license file](../../LICENSE) matches the [Apache Software Foundation text](https://www.apache.org/licenses/LICENSE-2.0.txt) after trimming surrounding whitespace and normalizing line endings. The bracketed copyright line is part of the standard appendix. [Contributing](../../CONTRIBUTING.md) uses the same license.

The root is a private build workspace. [Package assembly](../../scripts/package.mjs) copies the root license and generates the publishable manifest from the root metadata. Of the 17 tracked package manifests, the root, desktop shell, and callback adapter explicitly declare Apache-2.0. The other 14 are private and omit a license field. No tracked manifest declares a conflicting project license.

| Artifact                                                                                                      | Finding                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [0.0.0-stage](https://registry.npmjs.org/chaos-lens/0.0.0-stage)                                              | Temporary holding version. Only a README and manifest, with no license field or license file.                                                                                                                                                               |
| [0.3.1](https://registry.npmjs.org/chaos-lens/0.3.1) and [0.3.2](https://registry.npmjs.org/chaos-lens/0.3.2) | Both include the Apache-2.0 declaration and license text, 11 JavaScript dependency notices, and two font licenses. The CSS banner identifies Tailwind CSS as MIT. Its full text is missing from the notice file.                                            |
| Local build after this review                                                                                 | The [dashboard build](../../apps/dashboard/vite.config.ts) adds the full Tailwind and font licenses to Vite’s JavaScript notices. The standalone build and npm staging directory now share one `THIRD-PARTY.md`. Existing registry archives stay unchanged. |

Each registry tarball was checked against its published SHA-512 integrity value. The dashboard notice file lives at `apps/dashboard/dist/THIRD-PARTY.md` inside the package.

## Dashboard assets

The local build contains 14 sections. Each section was checked against the corresponding installed package’s license file.

| Bundled material                                | Declared terms and notices                                                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| D3 array, color, format, interpolate, and scale | [ISC](https://opensource.org/license/isc)                                                                                 |
| Lucide React                                    | ISC, plus the upstream [MIT](https://opensource.org/license/mit) notice for Feather-derived icons                         |
| React, React DOM, Scheduler, Zod, and Zustand   | MIT                                                                                                                       |
| Tailwind CSS                                    | MIT, including the Tailwind Labs copyright and permission text                                                            |
| Inter and JetBrains Mono variable fonts         | [SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/) with each project’s attribution |

Vite derives its list from JavaScript chunks. Check [CSS imports and font URLs](../../apps/dashboard/src/style.css) separately whenever assets change. Keep the notice file with the dashboard when copying the build.

## Dependency inventory

Counts below use the keys of `packages` in each lockfile, excluding the npm root entry. Rows overlap across environments. Optional platform packages and development tools are included. A count is neither a count of shipped files nor a count of unique copyright holders.

| Declared license                                 | [pnpm workspace](../../pnpm-lock.yaml) | [Desktop tools](../../desktop/package-lock.json) | [Desktop runtime](../../desktop/runtime/package-lock.json) |
| ------------------------------------------------ | -------------------------------------: | -----------------------------------------------: | ---------------------------------------------------------: |
| MIT                                              |                                    197 |                                              208 |                                                         57 |
| ISC                                              |                                     20 |                                               28 |                                                          6 |
| Apache-2.0                                       |                                     18 |                                                7 |                                                          3 |
| MPL-2.0                                          |                                     14 |                                                0 |                                                          0 |
| BlueOak-1.0.0                                    |                                      7 |                                               11 |                                                          6 |
| BSD-3-Clause                                     |                                      6 |                                                9 |                                                          4 |
| BSD-2-Clause                                     |                                      5 |                                                5 |                                                          0 |
| OFL-1.1                                          |                                      2 |                                                0 |                                                          0 |
| 0BSD, Python-2.0, WTFPL                          |                                      0 |                                     3 (one each) |                                                          0 |
| `WTFPL OR ISC`, `MIT OR CC0-1.0`, `WTFPL OR MIT` |                                      0 |                                     3 (one each) |                                                          0 |
| **Total**                                        |                                **269** |                                          **274** |                                                     **76** |

- **Workspace.** 233 declarations came from installed manifests at the locked versions. The remaining 36 came from exact-version npm metadata with matching lockfile integrity. The MPL-2.0 entries are axe-core, its Playwright integration, Lightning CSS, and platform builds. They are test or build dependencies. They do not appear in the bundled JavaScript notices or the clean npm runtime install.
- **npm runtime.** The seven direct dependencies install separately. Playwright and `@playwright/test` declare Apache-2.0, YAML declares ISC, and Commander, Zod, Fastify, and `@fastify/static` declare MIT. A clean install resolved 76 dependency entries beyond Chaos Lens. Keep upstream license, NOTICE, and third-party files if redistributing an installed tree. The npm tarball does not contain browser binaries.
- **Standalone license files.** Six installed workspace packages had no top-level file beginning with `LICENSE`, `LICENCE`, `NOTICE`, `COPYING`, or `ThirdParty`. These were `@humanfs/types`, `@rolldown/binding-win32-x64-msvc`, `@tailwindcss/oxide-wasm32-wasi`, `abstract-logging`, `imurmurhash`, and `natural-compare`. All six declare a license in metadata. Check upstream text before redistributing their files directly. The runtime dependency `abstract-logging` links to its MIT terms in its README.
- **Desktop.** Both npm locks contain license metadata for every non-root entry. The tools count includes the local [callback adapter](../../desktop/callback-glob/package.json). The desktop build is deferred. Its version and Fastify pin differ from the npm target, and the [build guard](../../desktop/build.mjs) checks both. A future installer needs a separate review of the actual Electron, Chromium, runtime, and installer notices.

## Release checks

1. Build with `pnpm pack:local`. Compare the staged `LICENSE` with the repository copy and check `dist/package/package.json`.
2. Review `apps/dashboard/dist/THIRD-PARTY.md` against the JavaScript chunks, CSS, and font files. Check that the staged and built notice files match.
3. Install the archive in an empty directory and follow the [CI workflow](../../.github/workflows/ci.yml). The [installed-package verifier](../../scripts/verify-installed.mjs) checks the Apache text and representative JavaScript, CSS, and font notices alongside the CLI and dashboard.
4. Repeat the inventory when a lockfile, asset, or distribution target changes. This review covers declarations and selected notice texts. It does not inspect every upstream source file or determine rights for externally supplied assets.
