import { describe, expect, it, vi } from 'vitest';

import { PostMessageTransport, PROTOCOL_NAMESPACE, PROTOCOL_VERSION } from '../../src/transport';

function setup() {
  const host = new EventTarget();

  const addListener = vi.spyOn(host, 'addEventListener');

  const removeListener = vi.spyOn(host, 'removeEventListener');

  const postMessage = vi.fn();

  const target = {
    postMessage,
  } as unknown as Window;

  const options = {
    host: host as unknown as Window,
    target,
    origin: 'https://example.com',
    widgetId: 'test-widget',
    sessionId: 'test-session',
  };

  const transport = new PostMessageTransport(options);

  const envelope = {
    namespace: PROTOCOL_NAMESPACE,
    version: PROTOCOL_VERSION,
    widgetId: options.widgetId,
    sessionId: options.sessionId,
  };

  const ready = {
    ...envelope,
    type: 'READY',
    payload: null,
  };

  function receive(overrides: Record<string, unknown> = {}) {
    const event = new Event('message');

    Object.assign(event, {
      origin: options.origin,
      source: target,
      data: ready,
      ...overrides,
    });

    host.dispatchEvent(event);
  }

  return {
    transport,
    postMessage,
    addListener,
    removeListener,
    target,
    envelope,
    ready,
    receive,
    options,
  };
}

describe('PostMessageTransport', () => {
  it('is inactive before start', () => {
    const { transport } = setup();

    expect(transport.isActive).toBe(false);
  });

  it('becomes active after start', () => {
    const { transport } = setup();

    transport.start();

    expect(transport.isActive).toBe(true);
  });

  it('registers only one message listener', () => {
    const { transport, addListener } = setup();

    transport.start();
    transport.start();

    expect(addListener).toHaveBeenCalledTimes(1);
  });

  it('sends INIT with the exact target origin', () => {
    const { transport, postMessage, envelope } = setup();

    transport.start();

    transport.send({
      type: 'INIT',
      payload: { theme: 'dark' },
    });

    expect(postMessage).toHaveBeenCalledWith(
      {
        ...envelope,
        type: 'INIT',
        payload: { theme: 'dark' },
      },
      'https://example.com',
    );
  });

  it('sends UPDATE messages', () => {
    const { transport, postMessage } = setup();

    transport.start();

    transport.send({
      type: 'UPDATE',
      payload: { locale: 'hy' },
    });

    expect(postMessage).toHaveBeenCalledTimes(1);
  });

  it('rejects sending before start', () => {
    const { transport } = setup();

    expect(() =>
      transport.send({
        type: 'DESTROY',
        payload: null,
      }),
    ).toThrow();
  });

  it('rejects oversized outgoing messages', () => {
    const { transport, postMessage } = setup();

    transport.start();

    expect(() =>
      transport.send({
        type: 'INIT',
        payload: {
          data: 'x'.repeat(100_000),
        },
      }),
    ).toThrow();

    expect(postMessage).not.toHaveBeenCalled();
  });

  it('delivers trusted incoming messages', () => {
    const { transport, receive, ready } = setup();

    const listener = vi.fn();

    transport.subscribe(listener);
    transport.start();

    receive();

    expect(listener).toHaveBeenCalledWith(ready);
  });

  it('ignores messages from unknown origins', () => {
    const { transport, receive } = setup();

    const listener = vi.fn();

    transport.subscribe(listener);
    transport.start();

    receive({
      origin: 'https://attacker.test',
    });

    expect(listener).not.toHaveBeenCalled();
  });

  it('ignores messages from unknown sources', () => {
    const { transport, receive } = setup();

    const listener = vi.fn();

    transport.subscribe(listener);
    transport.start();

    receive({ source: {} });

    expect(listener).not.toHaveBeenCalled();
  });

  it('ignores messages from other sessions', () => {
    const { transport, receive, ready } = setup();

    const listener = vi.fn();

    transport.subscribe(listener);
    transport.start();

    receive({
      data: {
        ...ready,
        sessionId: 'another-session',
      },
    });

    expect(listener).not.toHaveBeenCalled();
  });

  it('supports multiple subscribers', () => {
    const { transport, receive } = setup();

    const first = vi.fn();
    const second = vi.fn();

    transport.subscribe(first);
    transport.subscribe(second);
    transport.start();

    receive();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('supports unsubscribing', () => {
    const { transport, receive } = setup();

    const listener = vi.fn();

    const unsubscribe = transport.subscribe(listener);

    transport.start();

    unsubscribe();
    receive();

    expect(listener).not.toHaveBeenCalled();
  });

  it('removes the message listener on destroy', () => {
    const { transport, removeListener } = setup();

    transport.start();
    transport.destroy();

    expect(removeListener).toHaveBeenCalledTimes(1);
    expect(transport.isActive).toBe(false);
  });

  it('does not receive messages after destroy', () => {
    const { transport, receive } = setup();

    const listener = vi.fn();

    transport.subscribe(listener);
    transport.start();
    transport.destroy();

    receive();

    expect(listener).not.toHaveBeenCalled();
  });

  it('rejects sending after destroy', () => {
    const { transport } = setup();

    transport.start();
    transport.destroy();

    expect(() =>
      transport.send({
        type: 'DESTROY',
        payload: null,
      }),
    ).toThrow();
  });

  it('rejects restarting after destroy', () => {
    const { transport } = setup();

    transport.destroy();

    expect(() => transport.start()).toThrow();
  });

  it('supports repeated destroy calls', () => {
    const { transport, removeListener } = setup();

    transport.start();
    transport.destroy();
    transport.destroy();

    expect(removeListener).toHaveBeenCalledTimes(1);
  });

  it('rejects wildcard target origins', () => {
    const { options } = setup();

    expect(
      () =>
        new PostMessageTransport({
          ...options,
          origin: '*',
        }),
    ).toThrow();
  });

  it('rejects target origins containing paths', () => {
    const { options } = setup();

    expect(
      () =>
        new PostMessageTransport({
          ...options,
          origin: 'https://example.com/widget',
        }),
    ).toThrow();
  });
});
