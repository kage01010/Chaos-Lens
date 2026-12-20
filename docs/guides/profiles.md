# Custom browser conditions

Open **Profiles**. Duplicate a built-in or choose **New profile**. Supply a public name and lowercase ID, choose one condition and check the preview. Save it, then select it under **Custom profile** when preparing a disrupted run or comparison. The preview uses the recorded configuration. The actual observed interval appears on the timeline.

| Type               | Integer value                                   | Engines                                                             |
| ------------------ | ----------------------------------------------- | ------------------------------------------------------------------- |
| latency            | 1–5,000 ms                                      | Chromium                                                            |
| download or upload | 1–102,400 KiB/s                                 | Chromium                                                            |
| cpu                | 2–20 times slower                               | Chromium                                                            |
| offline            | 100–30,000 ms                                   | All configured engines, subject to [verification](compatibility.md) |
| viewport           | width 320–2,560 and height 320–1,600 CSS pixels | All configured engines                                              |

Save this declarative example as `field.json`. It contains no executable fields.

```json
{
  "format": 1,
  "id": "field-outage",
  "name": "Field outage",
  "description": "Rehearse a disconnected save",
  "type": "offline",
  "value": 1800
}
```

```sh
npx --offline chaos-lens profiles import field.json
npx --offline chaos-lens profiles list
npx --offline chaos-lens run --project notes --suite save --compare --custom field-outage
npx --offline chaos-lens profiles export field-outage exported.json
```

Version 1 requires one condition. Only viewport accepts and requires `height`. IDs are unique, start with a lowercase letter and allow lowercase letters, digits and hyphens up to 48 characters. Names are limited to 64 characters and descriptions to 180. Use public labels. Unknown fields and invalid ranges are rejected. Dashboard imports are limited to 16 KiB.

Archive to remove a profile from selection. Restore it or delete it after confirmation. History retains the applied name, type and settings. Free-text descriptions are omitted from recorded runs. Review the snapshot before reproducing an older result. The offline timer starts after the first approved page load. Test teardown can shorten it. Normal teardown restores the setting. Forced cancellation closes the managed browser and can leave restoration unobserved. The host network is unchanged.
