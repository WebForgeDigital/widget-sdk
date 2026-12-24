# Security Policy

## Supported versions

WebForge Widget SDK is currently preparing its initial v0.1.0 release.

Security maintenance is focused on the latest released version.
No long-term support schedule has been established.

## Reporting a vulnerability

Please report suspected security vulnerabilities privately through
GitHub Private Vulnerability Reporting when enabled:

https://github.com/WebForgeDigital/widget-sdk/security

If private reporting is unavailable, request a private communication
channel through the official WebForge Digital website:

https://webforge.am

Do not disclose sensitive vulnerability details in public GitHub issues.

## What to include

- Affected SDK version.
- Browser and operating system.
- Description of the vulnerability.
- Minimal reproduction steps.
- Expected and actual behavior.
- Potential security impact.
- Suggested mitigation, if available.

Remove credentials, customer information and other private data
before submitting a report.

## Disclosure process

The maintainers aim to investigate reproducible security reports
and coordinate responsible disclosure.

Response times depend on maintainer availability and issue complexity.
No guaranteed response SLA or bug bounty program is currently offered.

## Security scope

Relevant SDK security concerns include:

- Cross-origin message validation.
- Window source validation.
- Session and widget identifier validation.
- Protocol validation.
- Payload validation and resource limits.
- Iframe sandbox configuration.
- Unexpected widget navigation.
- Lifecycle and resource cleanup.

Application-specific authentication, authorization, backend security,
tenant isolation and deployment policies remain the responsibility
of the integrating application.

## Security documentation

See [Security Model](docs/security.md) and
[Self-Hosting](docs/self-hosting.md).

The SDK has not undergone an independent security audit.

## Maintainer

Kirill Bereznev — WebForge Digital.
