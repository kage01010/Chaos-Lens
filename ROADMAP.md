# Roadmap

## 0.3.0 · local release candidate

The combined onboarding, compatibility, profiles, history, reporting, npm, CI, theme and desktop work is tracked in the [upgrade checklist](UPGRADE-0.3.0.md). See the [audit](AUDIT-0.3.0.md) and [verification log](VERIFICATION-0.3.0.md) for evidence. Earlier plans remain in [PLAN.md](PLAN.md).

## Before public release

- Exercise hosted Windows, Linux and macOS CI on reviewed code. Keep runtime claims scoped to successful matrices.
- Test a signed Windows installer in a disposable account, including offline behavior, upgrades, shortcuts, native downloads and user-data preservation.
- Investigate Firefox page creation on an additional host. Retain explicit browser capability gates.
- Complete assistive technology and physical storage failure checks. Recheck license notices and verify package ownership before publishing.

Publication, distribution signing and deployment require separate release authorization.
