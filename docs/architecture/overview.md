# WebForge Widget SDK

## Purpose

A lightweight, framework-agnostic TypeScript SDK
for embedding and managing self-hosted web widgets.

## Design principles

- Zero runtime dependencies where practical.
- Framework-agnostic public API.
- Self-hosted by default.
- No mandatory external CDN.
- No built-in tracking or telemetry.
- SSR-safe imports.
- Explicit lifecycle management.
- Multiple independent widget instances.
- Secure-by-default cross-origin communication.
- Strict TypeScript contracts.

## Implemented capabilities

- Widget creation and mounting.
- Cross-origin iframe rendering.
- Configuration updates.
- Deterministic cleanup.
- Validated message protocol.
- Origin and source validation.
- Initialization handshake and timeout.
- Automatic iframe resizing.
- Structured error handling.
- Light, dark and automatic theme synchronization.
- Locale and text direction synchronization.

## Potential future extensions

- Shadow DOM rendering adapter.
- Lazy loading.
- Optional analytics events.
- Framework-specific adapters.

## Security boundaries

Iframe isolation and Shadow DOM are not equivalent.

Shadow DOM provides style encapsulation,
not a security sandbox.

The SDK must validate message origins, sources,
protocol versions and payload structures.

Backend authentication, authorization, visitor
isolation and rate limiting remain the responsibility
of the integrating application.

## Non-goals

- Hosted widget marketplace.
- Visual no-code editor.
- Billing infrastructure.
- Backend authentication platform.
- General-purpose RPC framework.
- UI rendering framework.
- Mandatory cloud services.

## Distribution

Package: @webforge-digital/widget-sdk
License: MIT
Repository: WebForgeDigital/widget-sdk
