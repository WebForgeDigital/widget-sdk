# Widget Bridge

The widget bridge runs inside the embedded iframe.

It receives initialization and configuration messages from the host
and sends readiness, dimensions, events and errors.

## Options

```ts
interface WidgetBridgeOptions {
  parentOrigin: string;
  syncEnvironment?: boolean;
  resizeElement?: HTMLElement;
  onEnvironmentChange?: (environment: WidgetEnvironment) => void;
  onInit?: (config: BridgeConfig) => void;
  onUpdate?: (config: BridgeConfig) => void;
  onDestroy?: () => void;
}
```

## parentOrigin

An exact trusted origin, including the scheme and any non-default port.

Valid example:

`https://example.com`

Do not use wildcards, paths or an origin copied from an untrusted
message.

## start()

Starts listening for host initialization.

Call it before the iframe load handshake.

## onInit

Receives the initial configuration.

Initialization callbacks are synchronous.

The bridge is not yet ready inside onInit. Do not emit events,
send dimensions or report errors through the public messaging
methods from this callback.

Throwing during initialization causes a fatal initialization failure.

## onUpdate

Receives the complete merged configuration, not just the patch.

Validate application-specific values before modifying application state.

If the callback throws, the bridge reports a recoverable UPDATE_FAILED
error. Its internal merged configuration is not automatically rolled back.

## onDestroy

Use this callback for application-specific cleanup.

Host removal of the iframe may occur before the destroy message
is processed, so delivery of this callback is not guaranteed.

## Custom events

```ts
if (bridge.isReady) {
  bridge.emit('form.submitted', {
    success: true,
  });
}
```

## Manual resizing

```ts
bridge.resize(400, 320);
```

Requires a ready bridge.

## Reporting errors

```ts
bridge.reportError('INVALID_INPUT', 'Please check the input values.', 'recoverable');
```

Fatal errors terminate the bridge after successful error transmission.

## Bridge states

- idle
- waiting
- ready
- destroyed

A destroyed bridge cannot be restarted.

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
