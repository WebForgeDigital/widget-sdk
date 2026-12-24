# Widget Events

## Event map

| Event       | Payload                    |
| ----------- | -------------------------- |
| ready       | undefined                  |
| resize      | WidgetDimensions           |
| message     | name and JSON data         |
| error       | WidgetError                |
| stateChange | previous and current state |
| destroy     | undefined                  |

## Subscribing

```ts
const unsubscribe = widget.on('message', ({ name, data }) => {
  console.log(name, data);
});
```

## Unsubscribing

```ts
unsubscribe();
```

## One-time subscriptions

```ts
const cancel = widget.once('ready', () => {
  console.log('Widget is ready');
});
```

Call cancel() to remove the pending subscription.

## Resize events

```ts
widget.on('resize', ({ width, height }) => {
  console.log(width, height);
});
```

## State changes

```ts
widget.on('stateChange', ({ previous, current }) => {
  console.log(previous, current);
});
```

## Custom event names

Choose descriptive application-specific names:

- counter.changed
- calculator.changed
- calculator.reset
- form.submitted
- booking.completed

The SDK transports events but does not implement the business
operations represented by their names.

## Listener behavior

Synchronous listener exceptions are isolated by the host event emitter.

Handle asynchronous listener failures within your own application.

Subscribe before mounting if you need to observe the initial lifecycle.

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
