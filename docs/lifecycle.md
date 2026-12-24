# Widget Lifecycle

## Host states

| State     | Meaning                    |
| --------- | -------------------------- |
| idle      | Created but not mounted    |
| mounting  | Waiting for initialization |
| ready     | Handshake completed        |
| error     | Fatal failure              |
| destroyed | Permanently terminated     |

## Allowed transitions

- idle to mounting or destroyed.
- mounting to ready, error or destroyed.
- ready to error or destroyed.
- error to destroyed.
- destroyed has no outgoing transitions.

## Mounting

```ts
try {
  await widget.mount();
} catch (error) {
  console.error(error);
}
```

## Updating

Only update a ready instance.

```ts
if (widget.state === 'ready') {
  widget.update({ theme: 'dark' });
}
```

## Destroying

```ts
widget.destroy();
```

The host removes its managed iframe and communication resources.

Application-specific resources outside the SDK remain the
integrator's responsibility.

## Remounting

Create a new instance after destruction.

```ts
widget.destroy();

const next = createWidget(options);
await next.mount();
```

## Multiple instances

Use a unique ID for each active widget.

Instances maintain independent communication sessions,
configuration and event subscriptions.

## Fatal recovery

Destroy the failed instance and create a replacement.

The SDK does not automatically retry mounting.

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
