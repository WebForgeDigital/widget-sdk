# Theme and Localization

## Host configuration

```ts
widget.update({
  theme: 'dark',
  locale: 'hy-AM',
});
```

## Theme values

- light
- dark
- auto

Auto follows the widget browser's preferred color scheme.

## Enable synchronization

```ts
const bridge = createWidgetBridge({
  parentOrigin: 'https://example.com',
  syncEnvironment: true,

  onEnvironmentChange(environment) {
    console.log(environment);
  },
});
```

## Environment type

```ts
interface WidgetEnvironment {
  readonly theme: 'light' | 'dark';
  readonly locale: string;
  readonly direction: 'ltr' | 'rtl';
}
```

## Document attributes

Environment synchronization updates:

- data-theme
- lang
- dir
- CSS color-scheme

## CSS example

```css
:root[data-theme='light'] {
  color-scheme: light;
  background: white;
  color: black;
}

:root[data-theme='dark'] {
  color-scheme: dark;
  background: #111;
  color: white;
}
```

## Locale identifiers

Use valid BCP 47 language identifiers.

Examples:

- en
- en-US
- hy-AM
- ru
- ar

Locale identifiers are canonicalized using Intl.

The default synchronized locale is en.

## Right-to-left languages

Direction is inferred using the locale's likely script.

Script detection is not exhaustive.

## Translation responsibility

The SDK does not translate interface text.

Widget applications must provide their own translations,
localized formatting and language fallback behavior.

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
