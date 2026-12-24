# Error Handling

WebForge Widget SDK provides structured errors through WidgetError.

## Error properties

| Property   | Description                         |
| ---------- | ----------------------------------- |
| name       | WidgetError                         |
| message    | Human-readable description          |
| code       | SDK error code                      |
| source     | Error source                        |
| severity   | recoverable or fatal                |
| remoteCode | Optional widget-specific error code |
| fatal      | Whether severity is fatal           |

## Error codes

| Code               | Meaning                                    |
| ------------------ | ------------------------------------------ |
| INVALID_OPTIONS    | Invalid configuration or options           |
| INVALID_URL        | Invalid or unsupported URL                 |
| INVALID_CONTAINER  | Invalid container or resize element        |
| DUPLICATE_INSTANCE | Duplicate active widget ID                 |
| INVALID_STATE      | Operation not allowed in the current state |
| LOAD_FAILED        | Iframe loading failure                     |
| HANDSHAKE_TIMEOUT  | Initialization did not complete in time    |
| PROTOCOL_ERROR     | Invalid protocol operation or remote error |
| SECURITY_VIOLATION | Security constraint violation              |
| DESTROYED          | Instance or bridge has been destroyed      |

## Error sources

- host
- widget
- transport
- security
- lifecycle

## Subscribe to errors

```ts
widget.on('error', (error) => {
  console.error(error.code, error.message);

  if (error.fatal) {
    widget.destroy();
  }
});
```

## Handle synchronous and asynchronous failures

```ts
try {
  const widget = createWidget(options);
  await widget.mount();
} catch (error) {
  console.error(error);
}
```

## Remote errors

Widget-reported errors are represented on the host using
PROTOCOL_ERROR with the original remoteCode when available.

## Recoverable errors

A recoverable error does not necessarily terminate the widget.

Application state and configuration may require explicit correction.

## Fatal errors

Fatal failures require a new instance for recovery.

Errors during the initialization handshake are treated as fatal
by the host.

See [troubleshooting](troubleshooting.md).

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
