# Installation

## npm

Package identifier: `@webforge-digital/widget-sdk`.

Install the package from npm:

```sh
npm install @webforge-digital/widget-sdk
```

The SDK has no runtime package dependencies.

## ESM

```ts
import {
  createWidget,
  createWidgetBridge,
  WidgetError,
  VERSION,
} from '@webforge-digital/widget-sdk';
```

## CommonJS

```js
const {
  createWidget,
  createWidgetBridge,
  WidgetError,
  VERSION,
} = require('@webforge-digital/widget-sdk');
```

CommonJS consumers must still execute DOM-dependent operations in a
browser environment.

## TypeScript

Type declarations are included in the distribution.

```ts
import type {
  WidgetOptions,
  WidgetInstance,
  WidgetConfig,
  WidgetEventMap,
} from '@webforge-digital/widget-sdk';
```

## Distribution files

| File             | Purpose                    |
| ---------------- | -------------------------- |
| dist/index.js    | ESM distribution           |
| dist/index.cjs   | CommonJS distribution      |
| dist/index.d.ts  | ESM type declarations      |
| dist/index.d.cts | CommonJS type declarations |

Source maps are included.

## Build from source

```sh
npm ci
npm run build
```

## Browser execution

Use a compatible bundler or serve the compiled ESM distribution
through your own web infrastructure.

A bare npm package import does not resolve directly in an ordinary
browser without bundling or an appropriate import map.

## Server-side rendering

Package imports are SSR-safe.

Mount widgets only after the host DOM is available.
Create widget bridges only inside the browser iframe.

See the [quick start](quick-start.md).

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
