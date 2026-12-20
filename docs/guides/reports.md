# Reports and reproduction

Choose **HTML**, **MD** or **JSON** in a project result. To include a baseline, select a compatible peer before exporting. Open HTML offline and use Print to save a PDF. It embeds styles and uses system fonts. JSON retains the structured runs, comparison, reproduction commands, instructions and limits. The playground keeps its own scenario-based format.

```sh
npx --offline chaos-lens history --project notes
npx --offline chaos-lens report RUN_ID --with BASELINE_ID --format html
npx --offline chaos-lens report RUN_ID --format md
npx --offline chaos-lens report RUN_ID --format json
```

Replace the IDs with real history values. The CLI writes into the configured storage directory. Existing files are protected. Use the dashboard for a separate download. The recorded fingerprint covers the spec and config. It does not capture imported dependencies or external application state. Recheck any profile ID against its snapshot and review the revision, browser and test before reproducing.

Public project labels, source positions and timings may identify internal work. Project reports omit absolute registration paths, origins, error text, payloads, secrets and raw assertion values by design. Keep labels free of sensitive information. Playground reports can include the scenario and screenshot. Review every export before sharing. [Security](../../SECURITY.md)
