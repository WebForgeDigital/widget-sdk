# Quick Start

This example uses two illustrative origins:

- Host: https://example.com
- Widget: https://widgets.example.com

Replace them with your actual deployment origins.

## Host application

Add a container:

```html
<div id="widget-container"></div>
```

Bundle and execute the following TypeScript in the host browser:

```ts
import { createWidget } from '@webforge-digital/widget-sdk';

const widget = createWidget({
  id: 'hello-widget',
  url: 'https://widgets.example.com/hello/',
  container: '#widget-container',
  config: {
    message: 'Hello world',
    theme: 'auto',
    locale: 'en',
  },
});

widget.on('message', ({ name, data }) => {
  console.log(name, data);
});

widget.on('error', (error) => {
  console.error(error.code, error.message);
});

await widget.mount();
```

## Widget application

```html
<main id="widget-root">
  <p id="message"></p>
  <button id="action">Send event</button>
</main>
```

Bundle and execute this script before the iframe load handshake:

```ts
import { createWidgetBridge } from '@webforge-digital/widget-sdk';

const root = document.getElementById('widget-root')!;
const message = document.getElementById('message')!;
const action = document.getElementById('action')!;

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

action.addEventListener('click', () => {
  if (bridge.isReady) {
    bridge.emit('action.clicked', { success: true });
  }
});

bridge.start();
```

## Update configuration

After mounting:

```ts
widget.update({
  message: 'Updated message',
  theme: 'dark',
});
```

## Cleanup

```ts
widget.destroy();
```

A destroyed instance cannot be reused.

## Production requirements

Configure trusted origins and framing policies before deploying.

See [security](security.md) and [self-hosting](self-hosting.md).

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
