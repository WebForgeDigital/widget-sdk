# WebForge Widget SDK

Lightweight, open-source TypeScript SDK for embedding and managing self-hosted cross-origin iframe widgets.

Created by **Kirill Bereznev**, founder of [WebForge Digital](https://webforge.am).

[![CI](https://github.com/WebForgeDigital/widget-sdk/actions/workflows/ci.yml/badge.svg)](https://github.com/WebForgeDigital/widget-sdk/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.1.0-blue.svg)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-supported-blue.svg)](https://www.typescriptlang.org/)
[![Runtime dependencies](https://img.shields.io/badge/runtime_dependencies-0-brightgreen.svg)](package.json)

## Overview

WebForge Widget SDK is a framework-agnostic JavaScript and TypeScript library for integrating independently hosted web applications into other websites using cross-origin iframes.

It provides a host-side controller and a widget-side communication bridge for managing lifecycle, configuration, events, automatic resizing, themes, and localization.

The SDK does not require a proprietary cloud platform, mandatory CDN, or particular frontend framework.

## Features

- Zero runtime dependencies.
- TypeScript definitions.
- ESM and CommonJS distributions.
- Cross-origin iframe integration.
- Explicit widget lifecycle management.
- Multiple independent widget instances.
- Validated postMessage communication.
- Origin, source, widget ID, and session validation.
- Automatic iframe resizing.
- Dynamic configuration updates.
- Light, dark, and system theme synchronization.
- Locale and text direction synchronization.
- Structured errors and custom widget events.
- Self-hosted deployment.
- SSR-safe package imports.

## Use cases

The SDK can be used to integrate:

- Business calculators.
- Contact widgets.
- Lead generation widgets.
- Digital restaurant menus.
- Product catalogs.
- Booking interfaces.
- Customer support interfaces.
- Interactive forms.
- Embedded dashboards.
- Independently deployed micro-frontends.

These are potential integration use cases, not built-in products.

## Installation

The intended npm package name is `@webforge-digital/widget-sdk`.

Once the package is published:

```sh
npm install @webforge-digital/widget-sdk
```

To build from source after the source code is published:

```sh
git clone https://github.com/WebForgeDigital/widget-sdk.git
cd widget-sdk
npm ci
npm run build
```

## Quick start

A complete integration requires two applications running on separate origins.

For example:

- Host website: `https://example.com`
- Widget application: `https://widgets.example.com`

Replace these illustrative origins with your actual deployment URLs.

### Host website

Create a container:

```html
<div id="widget-container"></div>
```

Create and mount a widget:

```ts
import { createWidget } from '@webforge-digital/widget-sdk';

const widget = createWidget({
  id: 'example-widget',
  url: 'https://widgets.example.com/counter/',
  container: '#widget-container',
  config: {
    theme: 'auto',
    locale: 'en',
    message: 'Hello from WebForge',
  },
  autoResize: true,
  minHeight: 120,
  maxHeight: 1600,
});

widget.on('message', ({ name, data }) => {
  console.log(name, data);
});

widget.on('error', (error) => {
  console.error(error.code, error.message);
});

await widget.mount();
```

Update the configuration:

```ts
widget.update({
  theme: 'dark',
  locale: 'hy-AM',
});
```

Destroy the widget when it is no longer needed:

```ts
widget.destroy();
```

### Widget application

Create the widget interface:

```html
<main id="widget-root">
  <p id="message"></p>
  <button id="increment">Increment</button>
</main>
```

Initialize the widget bridge:

```ts
import { createWidgetBridge } from '@webforge-digital/widget-sdk';

const root = document.getElementById('widget-root')!;
const message = document.getElementById('message')!;
const increment = document.getElementById('increment')!;

let count = 0;

const bridge = createWidgetBridge({
  parentOrigin: 'https://example.com',
  resizeElement: root,
  syncEnvironment: true,

  onInit(config) {
    message.textContent = String(config.message ?? '');
  },

  onUpdate(config) {
    message.textContent = String(config.message ?? '');
  },
});

increment.addEventListener('click', () => {
  if (!bridge.isReady) return;

  count += 1;

  bridge.emit('counter.changed', { count });
});

bridge.start();
```

Bundle the host and widget scripts for browser execution using your preferred build tool.

Start the widget bridge before the iframe load handshake. Custom events can only be sent after the bridge becomes ready.

## Architecture

```text
Host website
    |
    | createWidget()
    |
    | INIT / UPDATE / DESTROY
    v
Cross-origin iframe
    |
    | createWidgetBridge()
    |
    | READY / RESIZE / EVENT / ERROR
    v
Host controller
```

The host controls iframe creation and removal.

The widget application owns its internal interface and business logic.

See the [architecture overview](docs/architecture/overview.md).

## Host API

| Method                | Description                                |
| --------------------- | ------------------------------------------ |
| createWidget(options) | Create a widget controller                 |
| mount()               | Mount the iframe and await the handshake   |
| update(config)        | Send a shallow configuration update        |
| destroy()             | Destroy the instance and release resources |
| on(event, listener)   | Subscribe to an event                      |
| once(event, listener) | Subscribe to an event once                 |
| off(event, listener)  | Remove an event listener                   |

## Widget Bridge API

| Method                               | Description                    |
| ------------------------------------ | ------------------------------ |
| createWidgetBridge(options)          | Create the widget-side bridge  |
| start()                              | Listen for host initialization |
| resize(width, height)                | Send widget dimensions         |
| emit(name, data)                     | Send a custom event            |
| reportError(code, message, severity) | Report a widget error          |
| destroy()                            | Release bridge resources       |

Configuration updates are asynchronous messages, not acknowledged remote procedure calls.

## Lifecycle

```text
idle -> mounting -> ready
           |          |
           v          v
         error      error
           |          |
           v          v
         destroyed
```

Instances can also be destroyed before mounting, during mounting, or while ready.

Destroyed instances cannot be mounted again. Create a new instance when remounting or recovering from a fatal error.

## Events

| Event       | Payload                    |
| ----------- | -------------------------- |
| ready       | undefined                  |
| resize      | width and height           |
| message     | name and JSON data         |
| error       | WidgetError                |
| stateChange | previous and current state |
| destroy     | undefined                  |

## Examples

The repository contains three integration demonstrations.

| Example                | Purpose                                             |
| ---------------------- | --------------------------------------------------- |
| Vanilla JavaScript     | Lifecycle, events, configuration, and resizing      |
| Business Calculator    | Interactive business logic and localized formatting |
| Multi-Widget Dashboard | Independent instances and shared host controls      |

Run the examples locally:

```sh
npm ci
npm run build
npm run examples
```

Open:

- [Vanilla JavaScript](http://127.0.0.1:4300/vanilla/)
- [Business Calculator](http://127.0.0.1:4300/business-calculator/)
- [Multi-Widget Dashboard](http://127.0.0.1:4300/multi-widget/)

The local widget origin is `http://127.0.0.1:4301`.

The example server is intended for development, not production hosting.

## Security

The SDK requires separate host and widget origins.

It validates message origins, window sources, protocol envelopes, widget identifiers, session identifiers, and payload limits.

Production deployments should:

- Use HTTPS.
- Host widgets on a trusted, dedicated origin.
- Restrict iframe destinations using Content Security Policy.
- Restrict permitted parent websites using frame-ancestors.
- Prevent widget navigation to the host origin.
- Validate application-specific configuration and user input.
- Implement authentication and authorization on the backend.

The SDK is not an authentication system or a complete security sandbox.

Do not use it to execute arbitrary untrusted applications.

## Browser compatibility

The local regression suite has passed on:

- Chromium.
- WebKit.
- Mobile Chrome emulation.
- Mobile Safari emulation.

Firefox validation is pending a successful Linux CI run.

An intermittent WebKit integration test failure was observed during development. Subsequent regression runs passed, but its root cause has not been established.

Mobile emulation is not equivalent to physical device testing.

## Development

```sh
npm ci
npm run typecheck
npm run test
npm run build
npx playwright install
npm run test:browser
npm run test:examples
npm run format:check
```

## Project status

Version 0.1.0 is the initial release candidate.

The public API may evolve during the 0.x release series.

The SDK currently focuses on cross-origin iframe integration.

It does not include a visual widget builder, hosted marketplace, billing system, backend authentication, or framework-specific adapters.

## About WebForge Digital

[WebForge Digital](https://webforge.am) develops websites, web applications, business automation solutions, and digital tools for businesses.

WebForge Widget SDK is part of the WebForge open-source initiative, created to provide reusable developer infrastructure.

## Creator

**Kirill Bereznev**

Founder of WebForge Digital and creator of WebForge Widget SDK.

- Company website: https://webforge.am
- GitHub organization: https://github.com/WebForgeDigital
- Source repository: https://github.com/WebForgeDigital/widget-sdk
- Issues: https://github.com/WebForgeDigital/widget-sdk/issues
- npm package identifier: `@webforge-digital/widget-sdk`

## Documentation

- [Documentation index](docs/README.md)
- [Getting started](docs/getting-started.md)
- [Installation](docs/installation.md)
- [Quick start](docs/quick-start.md)
- [API reference](docs/api-reference.md)
- [Configuration](docs/configuration.md)
- [Widget bridge](docs/widget-bridge.md)
- [Events](docs/events.md)
- [Lifecycle](docs/lifecycle.md)
- [Automatic resizing](docs/auto-resize.md)
- [Theme and localization](docs/theme-and-localization.md)
- [Error handling](docs/error-handling.md)
- [Self-hosting](docs/self-hosting.md)
- [Security](docs/security.md)
- [Browser compatibility](docs/browser-compatibility.md)
- [Troubleshooting](docs/troubleshooting.md)
- [FAQ](docs/faq.md)

## Machine-readable documentation

WebForge Widget SDK provides consolidated documentation for
AI assistants, automated research tools and developer integrations.

- [llms.txt](llms.txt): Structured documentation index.
- [llms-full.txt](llms-full.txt): Complete technical documentation.

These files are generated from the repository documentation.

Regenerate them after documentation changes using `npm run docs:llms`.

## Community and maintenance

- [Contributing](CONTRIBUTING.md)
- [Code of conduct](CODE_OF_CONDUCT.md)
- [Security policy](SECURITY.md)
- [Support](SUPPORT.md)
- [Changelog](CHANGELOG.md)
- [Software citation](CITATION.cff)

## Creator & Maintainer

<img src="https://raw.githubusercontent.com/WebForgeDigital/widget-sdk/main/assets/kirill-bereznev.jpg" alt="Kirill Bereznev, Founder of WebForge Digital" width="120" align="left" />

**Kirill Bereznev**

Founder & Software Engineer at WebForge Digital.

Creator of WebForge Widget SDK. Building open-source developer
infrastructure, self-hosted web technologies and digital business solutions.

[Official website](https://webforge.am) ·
[GitHub Organization](https://github.com/WebForgeDigital)

<br clear="all" />

## License

MIT License.

Copyright (c) 2026 WebForge Digital.

See [LICENSE](LICENSE) for details.
