import { describe, expect, it, vi } from 'vitest';

import { WidgetEventEmitter } from '../../src/core/event-emitter';

describe('WidgetEventEmitter', () => {
  it('starts without listeners', () => {
    const emitter = new WidgetEventEmitter();

    expect(emitter.listenerCount('ready')).toBe(0);
  });

  it('registers listeners', () => {
    const emitter = new WidgetEventEmitter();

    emitter.on('ready', vi.fn());

    expect(emitter.listenerCount('ready')).toBe(1);
  });

  it('emits ready events', () => {
    const emitter = new WidgetEventEmitter();
    const listener = vi.fn();

    emitter.on('ready', listener);
    emitter.emit('ready', undefined);

    expect(listener).toHaveBeenCalledOnce();
  });

  it('delivers typed resize payloads', () => {
    const emitter = new WidgetEventEmitter();
    const listener = vi.fn();

    emitter.on('resize', listener);

    emitter.emit('resize', {
      width: 320,
      height: 480,
    });

    expect(listener).toHaveBeenCalledWith({
      width: 320,
      height: 480,
    });
  });

  it('delivers state changes', () => {
    const emitter = new WidgetEventEmitter();
    const listener = vi.fn();

    emitter.on('stateChange', listener);

    emitter.emit('stateChange', {
      previous: 'idle',
      current: 'mounting',
    });

    expect(listener).toHaveBeenCalledWith({
      previous: 'idle',
      current: 'mounting',
    });
  });

  it('supports multiple listeners', () => {
    const emitter = new WidgetEventEmitter();
    const first = vi.fn();
    const second = vi.fn();

    emitter.on('ready', first);
    emitter.on('ready', second);
    emitter.emit('ready', undefined);

    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
  });

  it('deduplicates identical listeners', () => {
    const emitter = new WidgetEventEmitter();
    const listener = vi.fn();

    emitter.on('ready', listener);
    emitter.on('ready', listener);

    emitter.emit('ready', undefined);

    expect(listener).toHaveBeenCalledOnce();
  });

  it('supports unsubscribe callbacks', () => {
    const emitter = new WidgetEventEmitter();
    const listener = vi.fn();

    const unsubscribe = emitter.on('ready', listener);

    unsubscribe();
    emitter.emit('ready', undefined);

    expect(listener).not.toHaveBeenCalled();
  });

  it('supports explicit removal', () => {
    const emitter = new WidgetEventEmitter();
    const listener = vi.fn();

    emitter.on('ready', listener);
    emitter.off('ready', listener);

    expect(emitter.listenerCount('ready')).toBe(0);
  });

  it('supports one-time listeners', () => {
    const emitter = new WidgetEventEmitter();
    const listener = vi.fn();

    emitter.once('ready', listener);

    emitter.emit('ready', undefined);
    emitter.emit('ready', undefined);

    expect(listener).toHaveBeenCalledOnce();
    expect(emitter.listenerCount('ready')).toBe(0);
  });

  it('supports cancelling one-time listeners', () => {
    const emitter = new WidgetEventEmitter();
    const listener = vi.fn();

    const cancel = emitter.once('ready', listener);

    cancel();

    emitter.emit('ready', undefined);

    expect(listener).not.toHaveBeenCalled();
  });

  it('isolates event types', () => {
    const emitter = new WidgetEventEmitter();
    const listener = vi.fn();

    emitter.on('destroy', listener);
    emitter.emit('ready', undefined);

    expect(listener).not.toHaveBeenCalled();
  });

  it('clears a specific event', () => {
    const emitter = new WidgetEventEmitter();

    emitter.on('ready', vi.fn());
    emitter.on('destroy', vi.fn());

    emitter.clear('ready');

    expect(emitter.listenerCount('ready')).toBe(0);
    expect(emitter.listenerCount('destroy')).toBe(1);
  });

  it('clears all listeners', () => {
    const emitter = new WidgetEventEmitter();

    emitter.on('ready', vi.fn());
    emitter.on('destroy', vi.fn());
    emitter.on('resize', vi.fn());

    emitter.clear();

    expect(emitter.listenerCount('ready')).toBe(0);
    expect(emitter.listenerCount('destroy')).toBe(0);
    expect(emitter.listenerCount('resize')).toBe(0);
  });

  it('isolates listener exceptions', () => {
    const reportError = vi.fn();
    const emitter = new WidgetEventEmitter(reportError);

    const error = new Error('Listener failed');
    const second = vi.fn();

    emitter.on('ready', () => {
      throw error;
    });

    emitter.on('ready', second);

    emitter.emit('ready', undefined);

    expect(reportError).toHaveBeenCalledWith(error);
    expect(second).toHaveBeenCalledOnce();
  });

  it('isolates error reporter exceptions', () => {
    const emitter = new WidgetEventEmitter(() => {
      throw new Error('Reporter failed');
    });

    const second = vi.fn();

    emitter.on('ready', () => {
      throw new Error('Listener failed');
    });

    emitter.on('ready', second);

    emitter.emit('ready', undefined);

    expect(second).toHaveBeenCalledOnce();
  });

  it('skips listeners removed during dispatch', () => {
    const emitter = new WidgetEventEmitter();
    const second = vi.fn();

    emitter.on('ready', () => {
      emitter.off('ready', second);
    });

    emitter.on('ready', second);

    emitter.emit('ready', undefined);

    expect(second).not.toHaveBeenCalled();
  });

  it('keeps independent emitter instances', () => {
    const first = new WidgetEventEmitter();
    const second = new WidgetEventEmitter();
    const listener = vi.fn();

    first.on('ready', listener);
    second.emit('ready', undefined);

    expect(listener).not.toHaveBeenCalled();
  });

  it('prevents recursive once invocation', () => {
    const emitter = new WidgetEventEmitter();

    const listener = vi.fn(() => {
      emitter.emit('ready', undefined);
    });

    emitter.once('ready', listener);
    emitter.emit('ready', undefined);

    expect(listener).toHaveBeenCalledOnce();
  });
});
