import { describe, expect, it, vi } from 'vitest';

import { isWithinPayloadLimit, MAX_MESSAGE_BYTES } from '../../src/security/payload';

describe('Payload hardening', () => {
  it('accepts dense arrays', () => {
    expect(isWithinPayloadLimit([1, 2, 3])).toBe(true);
  });

  it('accepts empty arrays', () => {
    expect(isWithinPayloadLimit([])).toBe(true);
  });

  it('rejects sparse arrays', () => {
    const payload = new Array(100);

    payload[99] = 'value';

    expect(isWithinPayloadLimit(payload)).toBe(false);
  });

  it('rejects enormous sparse arrays', () => {
    const payload = new Array(100_000_000);

    expect(isWithinPayloadLimit(payload)).toBe(false);
  });

  it('rejects arrays with additional properties', () => {
    const payload = Object.assign([1, 2], { extra: true });

    expect(isWithinPayloadLimit(payload)).toBe(false);
  });

  it('rejects oversized dense arrays', () => {
    const payload = new Array(10_001).fill(0);

    expect(isWithinPayloadLimit(payload)).toBe(false);
  });

  it('does not execute object getters', () => {
    const getter = vi.fn(() => 'secret');

    const payload = {};

    Object.defineProperty(payload, 'value', {
      enumerable: true,
      get: getter,
    });

    expect(isWithinPayloadLimit(payload)).toBe(false);

    expect(getter).not.toHaveBeenCalled();
  });

  it('does not execute array getters', () => {
    const getter = vi.fn(() => 'secret');

    const payload = [0];

    Object.defineProperty(payload, '0', {
      enumerable: true,
      get: getter,
    });

    expect(isWithinPayloadLimit(payload)).toBe(false);

    expect(getter).not.toHaveBeenCalled();
  });

  it('does not execute custom toJSON methods', () => {
    const toJSON = vi.fn(() => ({
      valid: true,
    }));

    const payload = {
      value: 1,
      toJSON,
    };

    expect(isWithinPayloadLimit(payload)).toBe(false);

    expect(toJSON).not.toHaveBeenCalled();
  });

  it('rejects hidden toJSON methods', () => {
    const toJSON = vi.fn(() => ({
      valid: true,
    }));

    const payload = {};

    Object.defineProperty(payload, 'toJSON', { value: toJSON });

    expect(isWithinPayloadLimit(payload)).toBe(false);

    expect(toJSON).not.toHaveBeenCalled();
  });

  it.each(['__proto__', 'constructor', 'prototype'])('rejects forbidden key %s', (key) => {
    const payload = JSON.parse(`{"${key}":{"polluted":true}}`);

    expect(isWithinPayloadLimit(payload)).toBe(false);
  });

  it('rejects symbol properties', () => {
    const payload = {
      [Symbol('hidden')]: true,
    };

    expect(isWithinPayloadLimit(payload)).toBe(false);
  });

  it('accepts null-prototype objects', () => {
    const payload = Object.create(null);

    payload.name = 'WebForge';

    expect(isWithinPayloadLimit(payload)).toBe(true);
  });

  it('accepts shared non-cyclic references', () => {
    const shared = { value: 1 };

    expect(
      isWithinPayloadLimit({
        first: shared,
        second: shared,
      }),
    ).toBe(true);
  });

  it('rejects amplification through shared references', () => {
    const shared = {
      text: 'x'.repeat(1000),
    };

    expect(isWithinPayloadLimit(new Array(100).fill(shared))).toBe(false);
  });

  it('accounts for JSON escaping', () => {
    const payload = '\u0000'.repeat(12_000);

    expect(isWithinPayloadLimit(payload)).toBe(false);
  });

  it('accounts for UTF-8 byte length', () => {
    const payload = '😀'.repeat(20_000);

    expect(isWithinPayloadLimit(payload)).toBe(false);
  });

  it('accepts exact byte boundary', () => {
    expect(isWithinPayloadLimit('x'.repeat(MAX_MESSAGE_BYTES - 2))).toBe(true);
  });

  it('rejects one byte over the limit', () => {
    expect(isWithinPayloadLimit('x'.repeat(MAX_MESSAGE_BYTES - 1))).toBe(false);
  });

  it('rejects cyclic arrays', () => {
    const payload: unknown[] = [];

    payload.push(payload);

    expect(isWithinPayloadLimit(payload)).toBe(false);
  });
});
