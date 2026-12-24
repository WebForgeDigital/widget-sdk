import { describe, expect, it } from 'vitest';

import {
  PROTOCOL_NAMESPACE,
  PROTOCOL_VERSION,
  isHostMessage,
  isWidgetMessage,
} from '../../src/transport';

const envelope = {
  namespace: PROTOCOL_NAMESPACE,
  version: PROTOCOL_VERSION,
  widgetId: 'booking-widget',
  sessionId: 'test-session',
};

describe('Widget protocol', () => {
  it('accepts INIT messages', () => {
    expect(
      isHostMessage({
        ...envelope,
        type: 'INIT',
        payload: { theme: 'dark', locale: 'en' },
      }),
    ).toBe(true);
  });

  it('accepts UPDATE messages', () => {
    expect(
      isHostMessage({
        ...envelope,
        type: 'UPDATE',
        payload: { theme: 'light' },
      }),
    ).toBe(true);
  });

  it('accepts DESTROY messages', () => {
    expect(
      isHostMessage({
        ...envelope,
        type: 'DESTROY',
        payload: null,
      }),
    ).toBe(true);
  });

  it('accepts READY messages', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        type: 'READY',
        payload: null,
      }),
    ).toBe(true);
  });

  it('accepts RESIZE messages', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        type: 'RESIZE',
        payload: { width: 320, height: 480 },
      }),
    ).toBe(true);
  });

  it('accepts EVENT messages', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        type: 'EVENT',
        payload: {
          name: 'booking.completed',
          data: { success: true },
        },
      }),
    ).toBe(true);
  });

  it('accepts ERROR messages', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        type: 'ERROR',
        payload: {
          code: 'INTERNAL_ERROR',
          message: 'Widget failed',
        },
      }),
    ).toBe(true);
  });

  it('rejects invalid namespaces', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        namespace: 'unknown',
        type: 'READY',
        payload: null,
      }),
    ).toBe(false);
  });

  it('rejects incompatible versions', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        version: 999,
        type: 'READY',
        payload: null,
      }),
    ).toBe(false);
  });

  it('rejects missing session identifiers', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        sessionId: '',
        type: 'READY',
        payload: null,
      }),
    ).toBe(false);
  });

  it('rejects negative dimensions', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        type: 'RESIZE',
        payload: { width: 320, height: -1 },
      }),
    ).toBe(false);
  });

  it('rejects non-finite dimensions', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        type: 'RESIZE',
        payload: { width: 320, height: Infinity },
      }),
    ).toBe(false);
  });

  it('rejects unknown message types', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        type: 'UNKNOWN',
        payload: null,
      }),
    ).toBe(false);
  });

  it('rejects messages in the wrong direction', () => {
    expect(
      isWidgetMessage({
        ...envelope,
        type: 'INIT',
        payload: {},
      }),
    ).toBe(false);
  });

  it('rejects prototype pollution keys', () => {
    expect(
      isHostMessage({
        ...envelope,
        type: 'INIT',
        payload: JSON.parse('{"__proto__":{"polluted":true}}'),
      }),
    ).toBe(false);
  });

  it('rejects cyclic configuration objects', () => {
    const payload: Record<string, unknown> = {};
    payload.self = payload;

    expect(
      isHostMessage({
        ...envelope,
        type: 'INIT',
        payload,
      }),
    ).toBe(false);
  });

  it('rejects malformed input', () => {
    for (const value of [null, undefined, 42, 'READY', [], {}]) {
      expect(isHostMessage(value)).toBe(false);
      expect(isWidgetMessage(value)).toBe(false);
    }
  });
});
