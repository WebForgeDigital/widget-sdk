# Business Calculator Demo

## Purpose

Demonstrate a realistic embeddable business widget using
the compiled WebForge Widget SDK.

## Architecture

- Host origin: http://127.0.0.1:4300
- Widget origin: http://127.0.0.1:4301
- Cross-origin iframe integration
- Zero additional runtime dependencies
- Shared example design system

## Configuration

| Field         | Type              | Default |
| ------------- | ----------------- | ------- |
| theme         | light, dark, auto | dark    |
| locale        | BCP 47 string     | en      |
| currency      | AMD, USD, EUR     | AMD     |
| revenue       | number            | 1500000 |
| fixedCosts    | number            | 350000  |
| variableCosts | number            | 600000  |
| showBreakdown | boolean           | true    |

Supported translations: English, Armenian and Russian.

Monetary inputs must be finite numbers between
0 and 1000000000, with at most two decimal places.

Currency changes affect formatting only.
No exchange rate conversion is performed.

## Calculations

- Total costs = fixed costs + variable costs
- Operating result = revenue - total costs
- Profit margin = operating result / revenue * 100
- Profit margin is null when revenue is zero

Negative operating results are supported.

Monetary calculations use integer hundredths internally.
Results are illustrative and exclude taxes.

## Events

### calculator.changed

Emitted after a valid user input change.

Payload fields:

- currency
- revenue
- fixedCosts
- variableCosts
- totalCosts
- profit
- margin

### calculator.reset

Emitted after restoring the latest host-provided defaults.

Payload uses the same result structure.

## Lifecycle

- Mount through createWidget.
- Initialize through createWidgetBridge.
- Apply configuration updates without iframe reload.
- Preserve user inputs when only theme or locale changes.
- Validate configuration before applying changes.
- Report invalid configuration as a recoverable error.
- Reject invalid initial configuration.
- Automatically resize the iframe.
- Destroy and remount independently.

## Security

- Use exact parent and widget origins.
- Render user-controlled values without HTML injection.
- Do not transmit personal or financial data externally.
- Do not persist calculator inputs.
- Use the existing SDK protocol and validation layer.

## Acceptance Criteria

- Correct calculation results.
- Zero revenue handling.
- Negative profit handling.
- Invalid input rejection.
- Currency formatting.
- English, Armenian and Russian localization.
- Theme synchronization.
- Configuration updates.
- Custom event delivery.
- Automatic iframe resizing.
- Destroy and remount.
- Responsive layout.
- No uncaught browser errors.
