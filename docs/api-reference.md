# API Reference

Public API for WebForge Widget SDK v0.1.0.

## Runtime exports

| Export             | Description                |
| ------------------ | -------------------------- |
| VERSION            | SDK version string         |
| createWidget       | Host-side widget factory   |
| createWidgetBridge | Widget-side bridge factory |
| WidgetBridge       | Widget-side bridge class   |
| WidgetError        | Structured error class     |

## createWidget

```ts
createWidget(options: WidgetOptions): WidgetInstance
```

Creates a host-side controller without immediately mounting an iframe.

See [configuration](configuration.md).

## WidgetInstance

```ts
interface WidgetInstance {
  readonly id: string;
  readonly state: WidgetState;

  mount(): Promise<void>;
  update(config: Partial<WidgetConfig>): void;
  destroy(): void;

  on<K extends WidgetEventName>(event: K, listener: WidgetEventListener<K>): () => void;

  off<K extends WidgetEventName>(event: K, listener: WidgetEventListener<K>): void;

  once<K extends WidgetEventName>(event: K, listener: WidgetEventListener<K>): () => void;
}
```

### mount()

Creates the iframe, initializes communication and waits for READY.

The returned promise rejects if mounting fails.

### update(config)

Sends a shallow configuration patch.

Requires a ready instance.

This method does not return an acknowledgment from the widget.

### destroy()

Destroys the instance and releases its managed resources.

Repeated destruction is safe.

### on(event, listener)

Registers a listener and returns an unsubscribe function.

### off(event, listener)

Removes a registered listener.

### once(event, listener)

Registers a listener for one event occurrence.

Use its returned unsubscribe function to cancel the subscription.

## createWidgetBridge

```ts
createWidgetBridge(options: WidgetBridgeOptions): WidgetBridge
```

Creates the widget-side communication bridge.

See [widget bridge](widget-bridge.md).

## WidgetBridge

| Member                                | Type or return value |
| ------------------------------------- | -------------------- |
| state                                 | BridgeState          |
| isReady                               | boolean              |
| config                                | BridgeConfig         |
| start()                               | void                 |
| resize(width, height)                 | void                 |
| emit(name, data)                      | void                 |
| reportError(code, message, severity?) | void                 |
| destroy()                             | void                 |

The config getter returns a cloned configuration snapshot.

## Public types

- WidgetState
- WidgetTheme
- JsonValue
- WidgetConfig
- WidgetDimensions
- WidgetOptions
- WidgetInstance
- WidgetEventMap
- WidgetEventName
- WidgetEventListener
- WidgetErrorCode
- WidgetErrorSource
- WidgetErrorSeverity
- WidgetErrorOptions
- WidgetBridgeOptions
- BridgeState
- BridgeConfig
- WidgetEnvironment
- ResolvedTheme
- TextDirection

Internal controllers and protocol implementation details are not
part of the stable public API.

## Related documentation

- [Events](events.md)
- [Lifecycle](lifecycle.md)
- [Error handling](error-handling.md)

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
