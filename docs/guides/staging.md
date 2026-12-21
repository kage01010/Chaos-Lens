# Authorized staging

Use this mode only for a developer-controlled, non-production QA environment with explicit authorization. Review the [Playwright contract](projects.md) and [security boundaries](../../SECURITY.md). Obtain approval for the exact origin, test actions and time window. Use synthetic accounts and records. Keep credentials out of project fields and report labels.

## Rehearse on loopback

Start Field Notes with `pnpm --dir samples/field-notes start` after [installation](setup.md#one-command-checkout-setup). Use a distinct ID so the local and staging rehearsals have separate histories.

```sh
npx --offline chaos-lens projects add notes-qa --name "Field Notes QA" --environment STAGING --directory samples/field-notes --origin http://127.0.0.1:4399 --suite save=tests/save.spec.ts --trust --authorized
npx --offline chaos-lens doctor --project notes-qa
npx --offline chaos-lens run --project notes-qa --suite save --baseline --authorized
npx --offline chaos-lens run --project notes-qa --suite save --compare --profile viewport --timeout 60000 --summary-only --authorized
npx --offline chaos-lens history --project notes-qa
```

The registration and each execution require separate confirmations. In the dashboard, choose **Authorized staging**, check the origin and suite, confirm trust and authorization at registration and reconfirm in **Review experiment**. `doctor` checks local prerequisites and returns `UNCHECKED` for staging availability without contacting the origin. An authorized execution makes a direct root GET with a 3.5-second readiness budget. It requires HTTP 2xx without a redirect. A login-only root may fail before browser authentication.

## Operational limits

Staging requires HTTPS except for loopback rehearsal. The readiness request accepts only public staging addresses. It checks all resolved addresses before connecting to a single checked address with the registered TLS hostname. Private, link-local and reserved networks are unsupported for remote staging probes. Local rehearsals use localhost, 127.0.0.1 or [::1]. These restrictions apply to the readiness request. They do not isolate your browser or test code. Register a single approved origin and one or more reviewed local specs. The product cannot determine legal authorization, the production status of a hostname or whether you used synthetic data. Never use this mode for production, discovery, security testing, credential checks or load testing. No additional origins are discovered.

The adapter controls the instrumented Chromium page. Code running in Node, browser extensions, independent contexts and app backends are outside its network controls. Use a suitably restricted QA environment. Keep synthetic sign-in and cleanup in your existing test arrangements. Browser conditions affect the page, never system-wide networking.

Use **Cancel** or Ctrl+C to abort. A hard interruption can prevent fixture teardown inside the developer test. Make cleanup idempotent and verify server-side state separately. Closing a temporary browser cannot roll back an application write.

**Verification scope** is a controlled loopback rehearsal, including refusal without confirmation, environment separation and a real comparison. No external staging service, identity provider, private certificate chain or remote infrastructure was contacted or verified.
