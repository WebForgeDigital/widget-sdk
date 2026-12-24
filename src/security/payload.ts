export const MAX_MESSAGE_BYTES = 65_536;

const MAX_NODES = 10_000;
const MAX_DEPTH = 40;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

type SafeJson = null | boolean | number | string | SafeJson[] | { [key: string]: SafeJson };

export function isWithinPayloadLimit(value: unknown): boolean {
  let nodes = 0;
  let units = 0;

  const ancestors = new Set<object>();

  function fail(): never {
    throw new Error('Invalid payload');
  }

  function consume(amount: number): void {
    units += amount;

    if (units > MAX_MESSAGE_BYTES) {
      fail();
    }
  }

  function visit(input: unknown, depth: number): SafeJson {
    nodes += 1;

    if (nodes > MAX_NODES || depth > MAX_DEPTH) {
      return fail();
    }

    if (typeof input === 'string') {
      consume(input.length + 2);
      return input;
    }

    if (input === null) {
      consume(4);
      return null;
    }

    if (typeof input === 'boolean') {
      consume(input ? 4 : 5);
      return input;
    }

    if (typeof input === 'number') {
      if (!Number.isFinite(input)) {
        return fail();
      }

      consume(String(input).length);
      return input;
    }

    if (typeof input !== 'object' || input === null || ancestors.has(input)) {
      return fail();
    }

    ancestors.add(input);

    try {
      if (Array.isArray(input)) {
        if (input.length > MAX_NODES) {
          return fail();
        }

        const keys = Reflect.ownKeys(input);

        if (keys.length !== input.length + 1) {
          return fail();
        }

        const result: SafeJson[] = [];

        Object.setPrototypeOf(result, null);

        consume(2);

        for (let i = 0; i < input.length; i++) {
          const descriptor = Object.getOwnPropertyDescriptor(input, String(i));

          if (!descriptor || !('value' in descriptor)) {
            return fail();
          }

          if (i > 0) {
            consume(1);
          }

          result[i] = visit(descriptor.value, depth + 1);
        }

        return result;
      }

      const prototype = Object.getPrototypeOf(input);

      if (prototype !== Object.prototype && prototype !== null) {
        return fail();
      }

      const result: Record<string, SafeJson> = Object.create(null);

      const keys = Reflect.ownKeys(input);

      if (keys.length > MAX_NODES) {
        return fail();
      }

      consume(2);

      for (const key of keys) {
        if (typeof key !== 'string' || FORBIDDEN_KEYS.has(key)) {
          return fail();
        }

        const descriptor = Object.getOwnPropertyDescriptor(input, key);

        if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) {
          return fail();
        }

        consume(key.length + 3);

        result[key] = visit(descriptor.value, depth + 1);
      }

      if (keys.length > 1) {
        consume(keys.length - 1);
      }

      return result;
    } finally {
      ancestors.delete(input);
    }
  }

  try {
    const safeValue = visit(value, 0);

    const serialized = JSON.stringify(safeValue);

    return (
      typeof serialized === 'string' &&
      new TextEncoder().encode(serialized).byteLength <= MAX_MESSAGE_BYTES
    );
  } catch {
    return false;
  }
}
