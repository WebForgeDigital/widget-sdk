# Getting Started with WebForge Widget SDK

WebForge Widget SDK is an open-source TypeScript library for embedding
self-hosted cross-origin iframe widgets.

## Requirements

- A modern browser.
- A host website.
- A widget application running on a separate origin.
- HTTPS in production.
- A JavaScript or TypeScript build environment.

## Integration steps

1. Install or build the SDK.
2. Create the widget application.
3. Initialize its widget bridge.
4. Deploy the widget to a dedicated origin.
5. Create a container on the host website.
6. Create a widget controller.
7. Subscribe to events.
8. Mount the widget.
9. Update its configuration when necessary.
10. Destroy the instance when it is no longer needed.

## Start with a working example

Clone the repository after the implementation is published:

```sh
git clone https://github.com/WebForgeDigital/widget-sdk.git
cd widget-sdk
npm ci
npm run build
npm run examples
```

Open http://127.0.0.1:4300/vanilla/.

The example server runs the host and widget applications on separate
local origins.

## Next steps

- [Installation](installation.md)
- [Quick start](quick-start.md)
- [API reference](api-reference.md)
- [Self-hosting](self-hosting.md)

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
