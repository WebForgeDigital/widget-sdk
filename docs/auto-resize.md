# Automatic iframe Resizing

WebForge Widget SDK supports automatic height adjustment using
widget-side ResizeObserver measurements.

## Host configuration

```ts
const widget = createWidget({
  id: 'resizable-widget',
  url: 'https://widgets.example.com/demo/',
  container: '#widget-container',
  autoResize: true,
  minHeight: 120,
  maxHeight: 1600,
});
```

## Widget configuration

```ts
const bridge = createWidgetBridge({
  parentOrigin: 'https://example.com',
  resizeElement: document.getElementById('widget-root')!,
});

bridge.start();
```

## Resize element requirements

Use a connected HTML element that contains the widget's content.

Do not use the document body or documentElement as the observed root.

The root should have a natural content-driven height.

Avoid circular dependencies between iframe viewport height and
observed content height.

## Measurement behavior

The SDK measures the observed element's bounding rectangle.

Measurements are scheduled using animation frames and a timer fallback.

Repeated identical dimensions are deduplicated.

The host clamps the applied height to its configured limits.

## Manual resizing

```ts
if (bridge.isReady) {
  bridge.resize(400, 500);
}
```

## Disabling automatic host resizing

Set autoResize to false.

The host will ignore incoming resize messages.

This does not automatically disable the widget-side observer.

## Limitations

- Background or suspended browser documents may throttle callbacks.
- Absolutely positioned content may extend beyond the observed root.
- External margins are not included in the root bounding rectangle.
- Automatic resizing is not continuous layout polling.

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
