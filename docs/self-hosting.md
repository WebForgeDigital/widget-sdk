# Self-Hosting Web Widgets

WebForge Widget SDK does not require a proprietary hosting service.

## Recommended deployment

| Component          | Illustrative origin         |
| ------------------ | --------------------------- |
| Host website       | https://example.com         |
| Widget application | https://widgets.example.com |

A different path on the same origin is not sufficient.

## Deployment steps

1. Build the host application.
2. Build the widget application.
3. Deploy them to separate trusted origins.
4. Configure HTTPS.
5. Configure the host's frame-src policy.
6. Configure the widget's frame-ancestors policy.
7. Set the exact parentOrigin in the widget bridge.
8. Configure the widget URL in the host.
9. Test mounting, events, updates and cleanup.

## Host framing policy

Example HTTP response header:

```text
Content-Security-Policy: frame-src https://widgets.example.com;
```

## Widget framing policy

Example HTTP response header:

```text
Content-Security-Policy: frame-ancestors https://example.com;
```

Integrate these directives into your complete application security policy.

The frame-ancestors directive must be delivered as an HTTP response
header, not a meta element.

Avoid conflicting X-Frame-Options headers.

## Navigation

Prevent widget navigation and redirects to the host origin.

Only load widget applications that you trust.

## Backend services

Authentication, authorization, tenant isolation, data protection
and rate limiting must be implemented by the application.

Do not treat an iframe origin or session identifier as a user credential.

## Local development

The included example server uses:

- Host: http://127.0.0.1:4300
- Widget: http://127.0.0.1:4301

The server is for development and testing only.

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
