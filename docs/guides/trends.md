# Reading Trends

**Trends** uses registered project records. Select the last 24 hours, 7, 30 or 90 days or custom UTC dates inclusive of the selected end day. Combine project, environment, suite, browser, profile, application version, commit or release. Versions and revision labels are supplied by the user. No repository data is uploaded. Refresh to include a new run.

- Each recorded mode counts once. A complete pair contributes two runs. The daily chart groups by UTC start date and shows days with observations. The right-hand counts distinguish passes, recorded mismatches and other outcomes.
- Measured runs are passes, baseline assertion failures and disrupted assertion failures. The overall pass rate divides passes by measured runs. Each mode's failure rate uses measured runs of that mode. Empty denominators display a dash.
- Operational failures, timeouts, unavailable environments and unsupported configurations are separate from cancellations and inconclusive results. None count as application defects. Unreadable records are flagged and excluded.
- Duration includes setup and teardown. Sort measured milliseconds, interpolate at `(n-1) × p` and round to the nearest millisecond. Median uses p = 0.5. P95 uses p = 0.95 with at least 20 measurements.
- Online to write is the median interval from the first observed online event to the earliest completed successful POST, PUT or PATCH initiated afterwards. The sample size counts records with this observation. Multi-test runs, older records and runs without sufficient request detail can lack this metric. It cannot prove that a draft was durably saved.
- Profile filtering includes every revision of the chosen ID. Profile grouping separates different recorded settings. Control and disrupted results keep their own denominators.

Open a row and use **Compare with**. A pair needs opposite modes, the same project revision, suite, fingerprint, environment, budget, platform, browser and runner version. A failed baseline prevents attribution. A check missing on one side remains unobserved. See [comparisons](project-results.md).
