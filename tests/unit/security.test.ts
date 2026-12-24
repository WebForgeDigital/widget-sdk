import { describe, expect, it } from 'vitest';

import {
  parseWidgetUrl,
  getWidgetOrigin,
  isTrustedOrigin,
  createSessionId,
  isWithinPayloadLimit,
  validateIncomingMessage,
  MAX_MESSAGE_BYTES,
} from '../../src/security';

import { PROTOCOL_NAMESPACE, PROTOCOL_VERSION } from '../../src/transport';

describe('URL security', () => {
  it('accepts HTTPS', () => {
    expect(getWidgetOrigin('https://example.com/embed')).toBe('https://example.com');
  });

  it('accepts localhost HTTP', () => {
    expect(getWidgetOrigin('http://localhost:3000/widget')).toBe('http://localhost:3000');
  });

  it('rejects remote HTTP', () => {
    expect(() => parseWidgetUrl('http://example.com')).toThrow();
  });

  it.each([
    'javascript:alert(1)',
    'data:text/html,test',
    'file:///tmp/test.html',
    'blob:https://example.com/test',
    '/relative/path',
    'https://user:password@example.com',
  ])('rejects unsafe URL: %s', (url) => {
    expect(() => parseWidgetUrl(url)).toThrow();
  });

  it('accepts exact origins', () => {
    expect(isTrustedOrigin('https://example.com', 'https://example.com')).toBe(true);
  });

  it('rejects deceptive subdomains', () => {
    expect(isTrustedOrigin('https://example.com.attacker.test', 'https://example.com')).toBe(false);
  });

  it('rejects different ports', () => {
    expect(isTrustedOrigin('https://example.com:8443', 'https://example.com')).toBe(false);
  });

  it('rejects wildcard and opaque origins', () => {
    expect(isTrustedOrigin('*', '*')).toBe(false);
    expect(isTrustedOrigin('null', 'null')).toBe(false);
  });
});

describe('Session security', () => {
  it('generates 128-bit session identifiers', () => {
    expect(createSessionId()).toMatch(/^[a-f0-9]{32}$/);
  });

  it('generates distinct session identifiers', () => {
    const ids = Array.from({ length: 100 }, () => createSessionId());

    expect(new Set(ids).size).toBe(100);
  });
});

describe('Payload limits', () => {
  it('accepts small JSON payloads', () => {
    expect(isWithinPayloadLimit({ theme: 'dark' })).toBe(true);
  });

  it('rejects oversized payloads', () => {
    expect(
      isWithinPayloadLimit({
        data: 'x'.repeat(MAX_MESSAGE_BYTES + 1),
      }),
    ).toBe(false);
  });

  it('measures UTF-8 bytes', () => {
    expect(
      isWithinPayloadLimit({
        data: 'ա'.repeat(MAX_MESSAGE_BYTES),
      }),
    ).toBe(false);
  });

  it('rejects cyclic payloads', () => {
    const payload: Record<string, unknown> = {};

    payload.self = payload;

    expect(isWithinPayloadLimit(payload)).toBe(false);
  });

  it('rejects excessive nesting', () => {
    let payload: unknown = null;

    for (let i = 0; i < 100; i += 1) {
      payload = { nested: payload };
    }

    expect(isWithinPayloadLimit(payload)).toBe(false);
  });

  it('rejects excessive node counts', () => {
    expect(isWithinPayloadLimit(Array.from({ length: 20_000 }, () => null))).toBe(false);
  });
});

describe('Incoming message guard', () => {
  const source = {} as Window;

  const options = {
    origin: 'https://example.com',
    source,
    widgetId: 'test-widget',
    sessionId: 'test-session',
  };

  const message = {
    namespace: PROTOCOL_NAMESPACE,
    version: PROTOCOL_VERSION,
    widgetId: options.widgetId,
    sessionId: options.sessionId,
    type: 'READY',
    payload: null,
  };

  function event(overrides: Partial<MessageEvent<unknown>> = {}): MessageEvent<unknown> {
    return {
      origin: options.origin,
      source,
      data: message,
      ...overrides,
    } as MessageEvent<unknown>;
  }

  it('accepts trusted messages', () => {
    expect(validateIncomingMessage(event(), options)).toEqual(message);
  });

  it('rejects untrusted origins', () => {
    expect(validateIncomingMessage(event({ origin: 'https://attacker.test' }), options)).toBeNull();
  });

  it('rejects unknown iframe sources', () => {
    expect(validateIncomingMessage(event({ source: {} as Window }), options)).toBeNull();
  });

  it('rejects incorrect widget identifiers', () => {
    expect(
      validateIncomingMessage(
        event({
          data: { ...message, widgetId: 'other' },
        }),
        options,
      ),
    ).toBeNull();
  });

  it('rejects incorrect sessions', () => {
    expect(
      validateIncomingMessage(
        event({
          data: { ...message, sessionId: 'other' },
        }),
        options,
      ),
    ).toBeNull();
  });

  it('rejects malformed messages', () => {
    expect(validateIncomingMessage(event({ data: null }), options)).toBeNull();
  });

  it('rejects incompatible protocol versions', () => {
    expect(
      validateIncomingMessage(
        event({
          data: { ...message, version: 999 },
        }),
        options,
      ),
    ).toBeNull();
  });
});
