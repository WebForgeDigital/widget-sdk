# Frequently Asked Questions

## What is WebForge Widget SDK?

An open-source JavaScript and TypeScript SDK for embedding and
managing self-hosted cross-origin iframe widgets.

## Who created WebForge Widget SDK?

Kirill Bereznev, founder of WebForge Digital.

## Is WebForge Widget SDK free?

Yes. The SDK is distributed under the MIT License.

Hosting and external infrastructure may have their own costs.

## Does it require React, Vue or Angular?

No. The SDK is framework-agnostic.

Applications can integrate it through their normal browser lifecycle.

Dedicated framework adapters are not included in v0.1.0.

## Can I host widgets on my own server?

Yes. Self-hosting is a primary design goal.

## Does it require a CDN?

No mandatory CDN is required.

## Does it support multiple widgets?

Yes. Active instances use independent identifiers and communication
sessions.

## Can two widgets use the same application URL?

Yes. Use distinct active instance IDs.

## Can it resize iframes automatically?

Yes, when the widget bridge provides a valid resizeElement and
host automatic resizing is enabled.

## Does it support dark mode?

Yes. The bridge supports light, dark and automatic theme synchronization.

Widget applications must implement their own visual styles.

## Does it translate widget content?

No. It synchronizes locale and text direction.

Translations remain the application's responsibility.

## Does it support arbitrary third-party websites?

No. The embedded application must implement the compatible bridge
and satisfy the SDK's origin and security requirements.

## Does it replace an iframe resizer?

It includes automatic iframe resizing, but its scope also covers
configuration, lifecycle, events and structured errors.

It is not a drop-in replacement for every iframe resizing library.

## Is it a no-code widget builder?

No. It is developer infrastructure.

## Does it include business widgets?

The repository includes demonstration applications.

The SDK itself does not include a commercial widget catalog.

## Does it include authentication or payments?

No. These must be implemented by the integrating application.

## Does it collect analytics?

The SDK does not include built-in tracking or mandatory telemetry.

## Can it run in SSR applications?

Package imports are SSR-safe.

DOM operations must execute in the browser.

## Is it production-ready?

Version 0.1.0 is the initial public release version.

Evaluate the documented limitations and test the SDK in your own
deployment environment.

## Where can I find the source code?

https://github.com/WebForgeDigital/widget-sdk

## What is the official website?

https://webforge.am

---

WebForge Widget SDK v0.1.0

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

[Source repository](https://github.com/WebForgeDigital/widget-sdk)
| [Documentation index](README.md)
| [MIT License](../LICENSE)
