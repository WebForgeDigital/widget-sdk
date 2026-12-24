import { describe, expect, it } from 'vitest';

import { WidgetError } from '../../src/index';

import { normalizeError, createRemoteError } from '../../src/errors';

describe('WidgetError', () => {
  it('extends native Error', () => {
    const error = new WidgetError('INVALID_OPTIONS', 'Invalid options');

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(WidgetError);
  });

  it('preserves the error name', () => {
    const error = new WidgetError('LOAD_FAILED', 'Loading failed');

    expect(error.name).toBe('WidgetError');
  });

  it('preserves the error code', () => {
    const error = new WidgetError('INVALID_URL', 'Invalid URL');

    expect(error.code).toBe('INVALID_URL');
  });

  it('preserves the error message', () => {
    const error = new WidgetError('LOAD_FAILED', 'Custom message');

    expect(error.message).toBe('Custom message');
  });

  it('defaults to host source', () => {
    const error = new WidgetError('INVALID_OPTIONS', 'Invalid options');

    expect(error.source).toBe('host');
  });

  it('defaults to recoverable severity', () => {
    const error = new WidgetError('INVALID_OPTIONS', 'Invalid options');

    expect(error.severity).toBe('recoverable');
    expect(error.fatal).toBe(false);
  });

  it('supports fatal severity', () => {
    const error = new WidgetError('HANDSHAKE_TIMEOUT', 'Timeout', { severity: 'fatal' });

    expect(error.severity).toBe('fatal');
    expect(error.fatal).toBe(true);
  });

  it.each(['host', 'widget', 'transport', 'security', 'lifecycle'] as const)(
    'supports %s error source',
    (source) => {
      const error = new WidgetError('PROTOCOL_ERROR', 'Error', { source });

      expect(error.source).toBe(source);
    },
  );

  it('preserves remote error codes', () => {
    const error = new WidgetError('PROTOCOL_ERROR', 'Remote failure', {
      source: 'widget',
      remoteCode: 'INIT_FAILED',
    });

    expect(error.remoteCode).toBe('INIT_FAILED');
  });

  it('does not invent remote codes', () => {
    const error = new WidgetError('LOAD_FAILED', 'Error');

    expect(error.remoteCode).toBeUndefined();
  });

  it('provides a native stack trace', () => {
    const error = new WidgetError('LOAD_FAILED', 'Error');

    expect(typeof error.stack).toBe('string');
  });
});

describe('normalizeError', () => {
  const context = {
    source: 'lifecycle',
    severity: 'fatal',
  } as const;

  it('normalizes native errors', () => {
    const error = normalizeError(
      new Error('Internal details'),
      'LOAD_FAILED',
      'Widget failed',
      context,
    );

    expect(error).toBeInstanceOf(WidgetError);
    expect(error.code).toBe('LOAD_FAILED');
    expect(error.message).toBe('Widget failed');
    expect(error.source).toBe('lifecycle');
    expect(error.fatal).toBe(true);
  });

  it('preserves existing SDK error codes', () => {
    const error = normalizeError(
      new WidgetError('INVALID_CONTAINER', 'Invalid container'),
      'LOAD_FAILED',
      'Fallback',
      context,
    );

    expect(error.code).toBe('INVALID_CONTAINER');
    expect(error.message).toBe('Invalid container');
  });

  it('reclassifies errors using operation context', () => {
    const original = new WidgetError('INVALID_OPTIONS', 'Invalid options');

    const error = normalizeError(original, 'LOAD_FAILED', 'Fallback', context);

    expect(error.fatal).toBe(true);
    expect(error.source).toBe('lifecycle');
    expect(original.fatal).toBe(false);
  });

  it('preserves remote error codes', () => {
    const original = createRemoteError('INIT_FAILED', 'Initialization failed');

    const error = normalizeError(original, 'LOAD_FAILED', 'Fallback', {
      source: 'widget',
      severity: 'fatal',
    });

    expect(error.remoteCode).toBe('INIT_FAILED');
    expect(error.fatal).toBe(true);
  });

  it.each([null, undefined, 42, true, 'unexpected error', {}, []])(
    'normalizes unknown cause %j',
    (cause) => {
      const error = normalizeError(cause, 'LOAD_FAILED', 'Safe fallback', context);

      expect(error.code).toBe('LOAD_FAILED');
      expect(error.message).toBe('Safe fallback');
      expect(error.fatal).toBe(true);
    },
  );

  it('does not expose unknown internal error details', () => {
    const error = normalizeError(
      new Error('Private internal information'),
      'LOAD_FAILED',
      'Widget failed',
      context,
    );

    expect(error.message).not.toContain('Private internal information');
  });
});

describe('createRemoteError', () => {
  it('creates a structured remote error', () => {
    const error = createRemoteError('BOOKING_FAILED', 'Booking failed');

    expect(error).toBeInstanceOf(WidgetError);
    expect(error.code).toBe('PROTOCOL_ERROR');
    expect(error.remoteCode).toBe('BOOKING_FAILED');
    expect(error.message).toBe('Booking failed');
    expect(error.source).toBe('widget');
  });

  it('defaults to recoverable severity', () => {
    const error = createRemoteError('UPDATE_FAILED', 'Update failed');

    expect(error.fatal).toBe(false);
  });

  it('supports fatal remote errors', () => {
    const error = createRemoteError('INIT_FAILED', 'Initialization failed', 'fatal');

    expect(error.fatal).toBe(true);
    expect(error.severity).toBe('fatal');
  });

  it('preserves application-specific error codes', () => {
    const error = createRemoteError('PAYMENT_DECLINED', 'Payment declined');

    expect(error.remoteCode).toBe('PAYMENT_DECLINED');
  });
});
