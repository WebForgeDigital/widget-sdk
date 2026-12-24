# Widget Configuration

## WidgetOptions

```ts
interface WidgetOptions {
  id: string;
  url: string;
  container: string | HTMLElement;
  config?: WidgetConfig;
  timeout?: number;
  autoResize?: boolean;
  minHeight?: number;
  maxHeight?: number;
  title?: string;
}
```

## Options

| Option     | Required | Default         |
| ---------- | -------- | --------------- |
| id         | Yes      | None            |
| url        | Yes      | None            |
| container  | Yes      | None            |
| config     | No       | Empty object    |
| timeout    | No       | 10000 ms        |
| autoResize | No       | true            |
| minHeight  | No       | 100 px          |
| maxHeight  | No       | 10000 px        |
| title      | No       | Embedded widget |

## Validation

- IDs must be non-empty and no longer than 128 characters.
- IDs must be unique among active instances in the same SDK registry.
- URLs must be absolute.
- HTTPS is required except for supported local HTTP origins.
- Host and widget origins must differ.
- The container must resolve to a connected HTML element.
- Timeout must be an integer from 1 to 120000 milliseconds.
- Height limits must be finite numbers between 0 and 10000.
- Minimum height cannot exceed maximum height.

## Configuration values

```ts
interface WidgetConfig {
  theme?: 'light' | 'dark' | 'auto';
  locale?: string;
  [key: string]: JsonValue | undefined;
}
```

Use JSON-compatible values at runtime.

Functions, undefined values, cyclic references, DOM objects,
non-finite numbers and other unsupported values must not be sent.

The SDK enforces structural and serialized payload limits.

## Updating configuration

```ts
widget.update({
  theme: 'light',
  locale: 'ru',
});
```

Updates use shallow merging.

Nested objects are replaced rather than recursively merged.

## Reserved fields

- theme
- locale

These fields are used for environment synchronization.

Other fields belong to the widget application's own configuration
contract.

The SDK does not validate application-specific business rules.

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
