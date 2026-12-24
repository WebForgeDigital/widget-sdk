# Contributing to WebForge Widget SDK

Thank you for your interest in contributing to WebForge Widget SDK.

The project is maintained by Kirill Bereznev, founder of
[WebForge Digital](https://webforge.am).

## Contribution opportunities

Contributions may include:

- Bug fixes.
- Browser compatibility improvements.
- Security improvements.
- Documentation corrections.
- Integration examples.
- Automated tests.
- Performance improvements.
- Accessibility improvements.

Discuss significant architectural changes in an issue before
starting implementation.

## Development principles

- Preserve framework independence.
- Avoid unnecessary runtime dependencies.
- Maintain self-hosting capabilities.
- Preserve explicit lifecycle management.
- Validate cross-origin communication.
- Prefer predictable behavior over hidden automation.
- Keep public API changes deliberate and documented.
- Do not introduce mandatory telemetry or proprietary services.

## Development setup

```sh
git clone https://github.com/WebForgeDigital/widget-sdk.git
cd widget-sdk
npm ci
npx playwright install
```

Use a Node.js version compatible with the project's development
dependencies and CI configuration.

## Development checks

```sh
npm run typecheck
npm run test
npm run build
npm run test:browser
npm run test:examples
npm run format:check
```

## Run local examples

```sh
npm run build
npm run examples
```

Open http://127.0.0.1:4300/vanilla/.

## Testing requirements

Bug fixes should include regression tests where practical.

Changes to the communication protocol, security validation,
lifecycle or public API require corresponding test coverage.

Do not disable existing tests merely to make a contribution pass.

Document environment-specific test failures rather than presenting
untested browser profiles as supported.

## Documentation changes

Update the relevant documentation whenever public behavior changes.

Regenerate machine-readable documentation:

```sh
npm run docs:llms
```

Python 3 is required for documentation generation.

## Pull requests

1. Fork the repository.
2. Create a focused development branch.
3. Implement the change.
4. Add or update tests.
5. Update documentation.
6. Run the relevant checks.
7. Submit a pull request.

Explain the problem, implementation and validation results.

## Commit conventions

Conventional commit prefixes are encouraged:

- feat
- fix
- docs
- test
- refactor
- chore
- ci

## Licensing

By submitting a contribution, you agree that it may be distributed
under the project's MIT License.

Only submit contributions that you have the right to license.

## Community

Follow the [Code of Conduct](CODE_OF_CONDUCT.md).

Report security vulnerabilities according to [SECURITY.md](SECURITY.md).
