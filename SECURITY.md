# Security Policy

Retrograde is trust infrastructure for the multi-chain agentic economy. We take
the security of the scanner, its adapters, and the canonical `ScanResult`
pipeline seriously.

## Supported versions

The project is pre-1.0. Security fixes are applied to the `main` branch only.

| Version | Supported |
| ------- | --------- |
| `main`  | ✅        |
| < 0.1   | ❌        |

## Reporting a vulnerability

Please report security issues privately. Do **not** open a public issue for a
suspected vulnerability.

1. Use GitHub's [private vulnerability reporting](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability)
   ("Report a vulnerability" under the repository's **Security** tab).
2. Include a description, affected package(s), reproduction steps, and impact.
3. We aim to acknowledge reports within 3 business days and to provide a
   remediation timeline after triage.

Please give us a reasonable window to release a fix before any public
disclosure.

## Scope and hardening notes

The scanner intentionally fetches untrusted, attacker-influenced targets
(endpoints, contracts, repositories). Key safeguards already in place:

- **SSRF protection**: outbound scan URLs are validated and resolved against a
  private/loopback/link-local/reserved address denylist before any request, and
  HTTP redirects are not followed automatically (`assertSafeScanUrl`).
- **Secret redaction**: provider API keys and URL credentials are masked in logs
  and error messages (`redactSecrets`).
- **Bounded RPC queries**: `getProgramAccounts` requires explicit filters or a
  data slice to prevent unbounded scans.
- **Safe migrations**: database migrations run in transactions and are tracked in
  `schema_migrations` so they are applied exactly once.

When contributing, never weaken these controls (for example, do not re-enable
automatic redirects or remove the SSRF denylist) without an explicit security
review.
