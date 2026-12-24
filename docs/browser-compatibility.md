# Browser Compatibility

## Local validation

The development regression suite has passed using the following
Playwright browser profiles:

| Profile                 | Status                        |
| ----------------------- | ----------------------------- |
| Desktop Chromium        | Passed locally                |
| Desktop WebKit          | Passed locally                |
| Mobile Chrome emulation | Passed locally                |
| Mobile Safari emulation | Passed locally                |
| Desktop Firefox         | Pending successful validation |

## Test baseline

- 691 unit checks.
- 488 core browser checks across four profiles.
- 280 demonstration checks across four profiles.

Total successful baseline: 1459 checks.

These are development test results, not guarantees for every browser
version or operating system.

## Firefox

Local Firefox launch failed in the development environment before
the application tests could execute.

Firefox compatibility remains pending successful CI validation.

## WebKit

An intermittent configuration-update integration test failure was
observed during development.

Subsequent diagnostic and regression runs passed.

The original root cause has not been established.

## Browser requirements

The SDK relies on modern browser APIs, including:

- postMessage
- structuredClone
- Web Crypto
- ResizeObserver for automatic resizing
- Intl and Intl.Locale
- Modern DOM APIs

## Mobile devices

Playwright mobile profiles emulate device characteristics.

Physical Android and iOS device compatibility has not been
independently verified.

## Legacy browsers

Internet Explorer and legacy browser compatibility are not supported.

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
