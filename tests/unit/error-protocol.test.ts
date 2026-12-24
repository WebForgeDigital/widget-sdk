import { describe, expect, it } from 'vitest';

import {
  PROTOCOL_NAMESPACE,
  PROTOCOL_VERSION,
  isWidgetMessage,
  isHostMessage,
} from '../../src/transport';

import { isWithinPayloadLimit } from '../../src/security';

const envelope = {
  namespace: PROTOCOL_NAMESPACE,
  version: PROTOCOL_VERSION,
  widgetId: 'error-widget',
  sessionId: 'error-session',
};

function errorMessage(payload: Record<string, unknown> = {}) {
  return {
    ...envelope,
    type: 'ERROR',
    payload: {
      code: 'NETWORK_ERROR',
      message: 'Network unavailable',
      ...payload,
    },
  };
}

describe('ERROR protocol severity', () => {
  it('preserves protocol version 1', () => {
    expect(PROTOCOL_VERSION).toBe(1);
  });

  it('accepts legacy errors without severity', () => {
    expect(isWidgetMessage(errorMessage())).toBe(true);
  });

  it.each(['recoverable', 'fatal'])('accepts %s severity', (severity) => {
    const message = errorMessage({ severity });

    expect(isWidgetMessage(message)).toBe(true);
    expect(isWithinPayloadLimit(message)).toBe(true);
  });

  it.each([
    'critical',
    'warning',
    'error',
    'FATAL',
    'RECOVERABLE',
    '',
    ' fatal ',
    null,
    undefined,
    true,
    false,
    0,
    1,
    [],
    {},
  ])('rejects invalid severity %j', (severity) => {
    expect(isWidgetMessage(errorMessage({ severity }))).toBe(false);
  });

  it('rejects missing error code', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        type: 'ERROR',
        payload: {
          message: 'Failure',
          severity: 'fatal',
        },
      }),
    ).toBe(false);
  });

  it('rejects empty error codes', () => {
    expect(
      isWidgetMessage(
        errorMessage({
          code: '',
          severity: 'fatal',
        }),
      ),
    ).toBe(false);
  });

  it('rejects non-string error codes', () => {
    expect(
      isWidgetMessage(
        errorMessage({
          code: 500,
          severity: 'fatal',
        }),
      ),
    ).toBe(false);
  });

  it('rejects missing error messages', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        type: 'ERROR',
        payload: {
          code: 'INIT_FAILED',
          severity: 'fatal',
        },
      }),
    ).toBe(false);
  });

  it('rejects non-string error messages', () => {
    expect(
      isWidgetMessage(
        errorMessage({
          message: { private: 'details' },
          severity: 'fatal',
        }),
      ),
    ).toBe(false);
  });

  it('preserves application-specific error codes', () => {
    expect(
      isWidgetMessage(
        errorMessage({
          code: 'BOOKING_UNAVAILABLE',
          severity: 'recoverable',
        }),
      ),
    ).toBe(true);
  });

  it('rejects ERROR in the host-to-widget direction', () => {
    expect(isHostMessage(errorMessage({ severity: 'fatal' }))).toBe(false);
  });

  it('rejects incompatible protocol versions', () => {
    expect(
      isWidgetMessage({
        ...errorMessage({ severity: 'fatal' }),
        version: 999,
      }),
    ).toBe(false);
  });

  it('rejects missing session identifiers', () => {
    expect(
      isWidgetMessage({
        ...errorMessage({ severity: 'fatal' }),
        sessionId: '',
      }),
    ).toBe(false);
  });

  it('rejects oversized error envelopes', () => {
    expect(
      isWithinPayloadLimit(
        errorMessage({
          severity: 'fatal',
          message: 'x'.repeat(70_000),
        }),
      ),
    ).toBe(false);
  });
});
