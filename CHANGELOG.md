# Changelog

Notable changes to WebForge Widget SDK are documented here.

The project uses semantic version numbers. During the 0.x series,
public API changes may occur between minor releases.

## 0.1.0

### Initial public release

#### Added

- Framework-agnostic host-side widget controller.
- Widget-side communication bridge.
- Cross-origin iframe integration.
- Explicit widget lifecycle management.
- Independent widget instances.
- Validated postMessage communication protocol.
- Origin, window source and session validation.
- Bounded JSON-compatible message validation.
- Cryptographically generated session identifiers.
- Configuration updates using shallow merging.
- Automatic iframe resizing.
- Configurable minimum and maximum iframe heights.
- Light, dark and automatic theme synchronization.
- Locale and text direction synchronization.
- Structured recoverable and fatal errors.
- Typed event subscriptions.
- ESM and CommonJS distributions.
- TypeScript declarations and source maps.
- Vanilla JavaScript demonstration.
- Business Calculator demonstration.
- Multi-Widget Dashboard demonstration.
- Technical documentation and integration guides.
- Machine-readable documentation generation.
- MIT licensing and software citation metadata.

#### Validation

- Unit test suite.
- Core browser integration tests.
- Demonstration application tests.
- Package distribution and consumer import checks.
- TypeScript validation.
- Documentation link validation.
- Deterministic AI documentation generation.

#### Known limitations

- Desktop Firefox passed Linux CI; local Firefox launch limitations were observed during development.
- Mobile browser profiles use emulation.
- An intermittent WebKit integration failure was observed during
  development. Subsequent runs passed, but the root cause remains
  unconfirmed.
- Configuration updates do not provide remote acknowledgments.
- The SDK requires trusted cross-origin widget applications.
- Independent security auditing has not been completed.
- Framework-specific adapters are not included.

## Release history

Publication dates and release artifacts are available in [GitHub Releases](https://github.com/WebForgeDigital/widget-sdk/releases).

## Project

Created by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).
