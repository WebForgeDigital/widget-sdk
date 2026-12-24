# Troubleshooting

## Widget does not mount

Check:

1. The container exists and is connected to the document.
2. The widget URL is absolute and reachable.
3. Host and widget origins are different.
4. The widget bridge starts before the iframe load handshake.
5. parentOrigin exactly matches the host origin.
6. Browser framing policies allow the integration.

## HANDSHAKE_TIMEOUT

The iframe did not complete initialization within the configured timeout.

Check browser console errors, network requests, origin configuration
and bridge initialization.

Increasing the timeout does not fix an incorrect origin or missing bridge.

## DUPLICATE_INSTANCE

Another active instance uses the same ID in the SDK registry.

Use a unique ID or destroy the previous instance.

## Configuration updates are not visible

Verify that:

- The host instance is ready.
- update() is called with valid JSON-compatible data.
- The widget implements onUpdate.
- Application validation accepts the configuration.
- The application renders the updated values.

Remember that update() does not acknowledge remote application.

## Incorrect iframe height

Use a dedicated content root.

Avoid viewport-dependent height loops.

Check resizeElement, autoResize, minHeight and maxHeight.

## Theme or locale is not synchronized

Enable syncEnvironment on the widget bridge.

Use valid theme and locale values.

Implement application translations and theme styles.

## Widget cannot be remounted

Destroyed instances cannot be reused.

Create a new widget controller.

## Firefox fails to launch

Check the Playwright browser installation and operating system
environment before treating a launch failure as an SDK defect.

## Reporting an issue

Include:

- SDK version.
- Browser and operating system.
- Minimal reproducible example.
- Expected and actual behavior.
- Relevant console errors.
- Sanitized configuration.

Never include credentials or private customer data.

Repository issues:

https://github.com/WebForgeDigital/widget-sdk/issues

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
