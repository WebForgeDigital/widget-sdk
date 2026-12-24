import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WidgetHandshake, DEFAULT_HANDSHAKE_TIMEOUT } from '../../src/core/handshake';

import { WidgetError } from '../../src/types/error';

describe('WidgetHandshake', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  it('starts in idle state', () => {
    const handshake = new WidgetHandshake();

    expect(handshake.state).toBe('idle');
    expect(handshake.isPending).toBe(false);
  });

  it('uses a default timeout of ten seconds', () => {
    expect(DEFAULT_HANDSHAKE_TIMEOUT).toBe(10_000);
  });

  it('enters pending state when started', async () => {
    const handshake = new WidgetHandshake();

    const pending = handshake.start();

    expect(handshake.state).toBe('pending');
    expect(handshake.isPending).toBe(true);

    handshake.resolve();

    await pending;
  });

  it('resolves a successful handshake', async () => {
    const handshake = new WidgetHandshake();

    const pending = handshake.start();

    expect(handshake.resolve()).toBe(true);

    await expect(pending).resolves.toBeUndefined();

    expect(handshake.state).toBe('resolved');
    expect(handshake.isPending).toBe(false);
  });

  it('rejects on timeout', async () => {
    const handshake = new WidgetHandshake(1000);

    const pending = handshake.start();

    const assertion = expect(pending).rejects.toMatchObject({
      code: 'HANDSHAKE_TIMEOUT',
    });

    await vi.advanceTimersByTimeAsync(1000);
    await assertion;

    expect(handshake.state).toBe('rejected');
  });

  it('does not timeout prematurely', async () => {
    const handshake = new WidgetHandshake(1000);

    const pending = handshake.start();

    await vi.advanceTimersByTimeAsync(999);

    expect(handshake.isPending).toBe(true);

    handshake.resolve();

    await pending;
  });

  it('supports explicit rejection', async () => {
    const handshake = new WidgetHandshake();

    const pending = handshake.start();

    const error = new WidgetError('LOAD_FAILED', 'Widget failed to load.');

    handshake.reject(error);

    await expect(pending).rejects.toBe(error);

    expect(handshake.state).toBe('rejected');
  });

  it('cancels a pending handshake', async () => {
    const handshake = new WidgetHandshake();

    const pending = handshake.start();

    expect(handshake.cancel()).toBe(true);

    await expect(pending).rejects.toMatchObject({
      code: 'DESTROYED',
    });

    expect(handshake.state).toBe('cancelled');
  });

  it('supports cancellation before starting', () => {
    const handshake = new WidgetHandshake();

    expect(handshake.cancel()).toBe(true);
    expect(handshake.state).toBe('cancelled');

    expect(() => handshake.start()).toThrow(WidgetError);
  });

  it('rejects duplicate starts', async () => {
    const handshake = new WidgetHandshake();

    const pending = handshake.start();

    expect(() => handshake.start()).toThrow(WidgetError);

    handshake.resolve();

    await pending;
  });

  it('cannot restart after resolution', async () => {
    const handshake = new WidgetHandshake();

    const pending = handshake.start();

    handshake.resolve();

    await pending;

    expect(() => handshake.start()).toThrow(WidgetError);
  });

  it('ignores resolution before starting', () => {
    const handshake = new WidgetHandshake();

    expect(handshake.resolve()).toBe(false);
    expect(handshake.state).toBe('idle');
  });

  it('ignores duplicate resolution', async () => {
    const handshake = new WidgetHandshake();

    const pending = handshake.start();

    expect(handshake.resolve()).toBe(true);
    expect(handshake.resolve()).toBe(false);

    await pending;
  });

  it('ignores rejection after resolution', async () => {
    const handshake = new WidgetHandshake();

    const pending = handshake.start();

    handshake.resolve();

    expect(handshake.reject(new WidgetError('LOAD_FAILED', 'Late error'))).toBe(false);

    await pending;

    expect(handshake.state).toBe('resolved');
  });

  it('ignores late readiness after timeout', async () => {
    const handshake = new WidgetHandshake(100);

    const pending = handshake.start();

    const assertion = expect(pending).rejects.toMatchObject({
      code: 'HANDSHAKE_TIMEOUT',
    });

    await vi.advanceTimersByTimeAsync(100);
    await assertion;

    expect(handshake.resolve()).toBe(false);
    expect(handshake.state).toBe('rejected');
  });

  it('ignores repeated cancellation', () => {
    const handshake = new WidgetHandshake();

    expect(handshake.cancel()).toBe(true);
    expect(handshake.cancel()).toBe(false);
  });

  it('clears timers after resolution', async () => {
    const handshake = new WidgetHandshake();

    const pending = handshake.start();

    expect(vi.getTimerCount()).toBe(1);

    handshake.resolve();

    await pending;

    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears timers after rejection', async () => {
    const handshake = new WidgetHandshake();

    const pending = handshake.start();

    handshake.reject(new WidgetError('LOAD_FAILED', 'Failure'));

    await expect(pending).rejects.toBeInstanceOf(WidgetError);

    expect(vi.getTimerCount()).toBe(0);
  });

  it('clears timers after cancellation', async () => {
    const handshake = new WidgetHandshake();

    const pending = handshake.start();

    handshake.cancel();

    await expect(pending).rejects.toBeInstanceOf(WidgetError);

    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([0, -1, NaN, Infinity, 0.5, 120_001])('rejects invalid timeout %s', (timeout) => {
    expect(() => new WidgetHandshake(timeout)).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );
  });

  it('isolates independent handshakes', async () => {
    const first = new WidgetHandshake();
    const second = new WidgetHandshake();

    const firstPending = first.start();
    const secondPending = second.start();

    first.resolve();

    await firstPending;

    expect(second.isPending).toBe(true);

    second.resolve();

    await secondPending;

    expect(vi.getTimerCount()).toBe(0);
  });
});
