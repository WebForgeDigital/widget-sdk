# Security Model

WebForge Widget SDK is designed for communication between a host
website and a trusted, independently hosted widget application.

## Security controls

- Separate host and widget origins.
- Exact target origins for postMessage.
- Incoming origin and window source validation.
- Protocol namespace and version validation.
- Widget ID and session ID validation.
- Cryptographically generated session identifiers.
- JSON-compatible payload validation.
- Bounded payload size and structure.
- Restricted iframe sandbox capabilities.

## Payload limits

The serialized message envelope is limited to 65536 UTF-8 bytes.

Additional structural validation restricts nesting and node counts.

These limits are not a guarantee against browser-level denial
of service or all resource exhaustion attacks.

## Iframe sandbox

The current iframe configuration allows scripts and same-origin
behavior within the widget's own origin.

This supports normal widget execution and origin validation.

It requires trusted cross-origin widget hosting.

Combining allow-scripts and allow-same-origin is not sufficient
to safely execute arbitrary untrusted applications.

Prevent navigation to the host origin and configure restrictive
framing policies.

## Untrusted configuration

Validate application-specific values before using them.

Do not insert untrusted values into innerHTML.

Use safe DOM APIs and appropriate output encoding.

## Sensitive information

Do not send private credentials, permanent API keys or sensitive
secrets through widget configuration.

Session identifiers are communication identifiers, not authentication
tokens.

## Application responsibilities

The integrating application is responsible for:

- Authentication.
- Authorization.
- Tenant isolation.
- Backend validation.
- Rate limiting.
- Privacy and regulatory compliance.
- Secure storage.
- Dependency management.

## Reporting vulnerabilities

Do not publish sensitive vulnerability details in public issues.

Use the project's security reporting instructions when available.

The SDK has not undergone an independent security audit.

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
