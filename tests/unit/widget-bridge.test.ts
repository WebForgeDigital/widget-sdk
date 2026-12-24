import { describe, expect, it, vi } from 'vitest';

import { WidgetBridge } from '../../src/bridge/widget-bridge';

import type { WidgetBridgeOptions } from '../../src/bridge/widget-bridge';

import { PROTOCOL_NAMESPACE, PROTOCOL_VERSION } from '../../src/transport/protocol';

import type { HostMessage } from '../../src/transport/protocol';

const PARENT_ORIGIN = 'https://host.example.com';
const WIDGET_ORIGIN = 'https://widget.example.com';

const BASE = {
  namespace: PROTOCOL_NAMESPACE,
  version: PROTOCOL_VERSION,
  widgetId: 'booking',
  sessionId: 'session-123',
} as const;

function setup(options: Partial<WidgetBridgeOptions> = {}) {
  const parent = {
    postMessage: vi.fn(),
  };

  const host = Object.assign(new EventTarget(), {
    parent,
    location: {
      origin: WIDGET_ORIGIN,
    },
  });

  const bridge = new WidgetBridge(
    {
      parentOrigin: PARENT_ORIGIN,
      ...options,
    },
    host as unknown as Window,
  );

  function dispatch(data: unknown, origin = PARENT_ORIGIN, source: unknown = parent) {
    const event = Object.assign(new Event('message'), { data, origin, source });

    host.dispatchEvent(event);
  }

  function init(payload: Record<string, string> = {}) {
    dispatch({
      ...BASE,
      type: 'INIT',
      payload,
    } satisfies HostMessage);
  }

  function connect() {
    bridge.start();
    init();
  }

  return {
    bridge,
    parent,
    host,
    dispatch,
    init,
    connect,
  };
}

describe('WidgetBridge', () => {
  it('starts in idle state', () => {
    const { bridge } = setup();

    expect(bridge.state).toBe('idle');
    expect(bridge.isReady).toBe(false);
    expect(bridge.config).toEqual({});
  });

  it('enters waiting state', () => {
    const { bridge } = setup();

    bridge.start();

    expect(bridge.state).toBe('waiting');
  });

  it('starts idempotently', () => {
    const { bridge, host } = setup();

    const spy = vi.spyOn(host, 'addEventListener');

    bridge.start();
    bridge.start();

    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('rejects wildcard parent origins', () => {
    expect(() => setup({ parentOrigin: '*' })).toThrow();
  });

  it('rejects parent origins containing paths', () => {
    expect(() =>
      setup({
        parentOrigin: PARENT_ORIGIN + '/page',
      }),
    ).toThrow();
  });

  it('rejects same-origin parents', () => {
    expect(() =>
      setup({
        parentOrigin: WIDGET_ORIGIN,
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'SECURITY_VIOLATION',
      }),
    );
  });

  it('ignores INIT before start', () => {
    const { bridge, init } = setup();

    init();

    expect(bridge.state).toBe('idle');
  });

  it('accepts valid INIT', () => {
    const { bridge, init } = setup();

    bridge.start();
    init({ theme: 'dark' });

    expect(bridge.isReady).toBe(true);

    expect(bridge.config).toEqual({
      theme: 'dark',
    });
  });

  it('calls the initialization callback', () => {
    const onInit = vi.fn();

    const { bridge, init } = setup({
      onInit,
    });

    bridge.start();
    init({ locale: 'hy' });

    expect(onInit).toHaveBeenCalledWith({
      locale: 'hy',
    });
  });

  it('sends READY with the correct envelope', () => {
    const { parent, connect } = setup();

    connect();

    expect(parent.postMessage).toHaveBeenCalledWith(
      {
        ...BASE,
        type: 'READY',
        payload: null,
      },
      PARENT_ORIGIN,
    );
  });

  it('rejects messages from an untrusted origin', () => {
    const { bridge, dispatch } = setup();

    bridge.start();

    dispatch(
      {
        ...BASE,
        type: 'INIT',
        payload: {},
      },
      'https://other.example.com',
    );

    expect(bridge.state).toBe('waiting');
  });

  it('rejects messages from another source', () => {
    const { bridge, dispatch } = setup();

    bridge.start();

    dispatch(
      {
        ...BASE,
        type: 'INIT',
        payload: {},
      },
      PARENT_ORIGIN,
      {},
    );

    expect(bridge.state).toBe('waiting');
  });

  it('rejects invalid protocol versions', () => {
    const { bridge, dispatch } = setup();

    bridge.start();

    dispatch({
      ...BASE,
      version: 999,
      type: 'INIT',
      payload: {},
    });

    expect(bridge.state).toBe('waiting');
  });

  it('rejects malformed INIT payloads', () => {
    const { bridge, dispatch } = setup();

    bridge.start();

    dispatch({
      ...BASE,
      type: 'INIT',
      payload: null,
    });

    expect(bridge.state).toBe('waiting');
  });

  it('rejects oversized INIT payloads', () => {
    const { bridge, init } = setup();

    bridge.start();

    init({
      text: 'x'.repeat(70_000),
    });

    expect(bridge.state).toBe('waiting');
  });

  it('ignores duplicate INIT messages', () => {
    const onInit = vi.fn();

    const { connect, init } = setup({
      onInit,
    });

    connect();
    init();

    expect(onInit).toHaveBeenCalledOnce();
  });

  it('ignores UPDATE before initialization', () => {
    const { bridge, dispatch } = setup();

    bridge.start();

    dispatch({
      ...BASE,
      type: 'UPDATE',
      payload: { theme: 'dark' },
    });

    expect(bridge.config).toEqual({});
    expect(bridge.state).toBe('waiting');
  });

  it('merges configuration updates', () => {
    const { bridge, init, dispatch } = setup();

    bridge.start();

    init({
      theme: 'dark',
      locale: 'hy',
    });

    dispatch({
      ...BASE,
      type: 'UPDATE',
      payload: { theme: 'light' },
    });

    expect(bridge.config).toEqual({
      theme: 'light',
      locale: 'hy',
    });
  });

  it('calls the update callback', () => {
    const onUpdate = vi.fn();

    const { connect, dispatch } = setup({
      onUpdate,
    });

    connect();

    dispatch({
      ...BASE,
      type: 'UPDATE',
      payload: { locale: 'en' },
    });

    expect(onUpdate).toHaveBeenCalledWith({
      locale: 'en',
    });
  });

  it.each([{ widgetId: 'other-widget' }, { sessionId: 'other-session' }])(
    'rejects mismatched session identifiers',
    (override) => {
      const { bridge, connect, dispatch } = setup();

      connect();

      dispatch({
        ...BASE,
        ...override,
        type: 'UPDATE',
        payload: { theme: 'dark' },
      });

      expect(bridge.config).toEqual({});
    },
  );

  it('returns a defensive configuration copy', () => {
    const { bridge, init } = setup();

    bridge.start();
    init({ theme: 'dark' });

    const copy = bridge.config;

    copy.theme = 'light';

    expect(bridge.config.theme).toBe('dark');
  });

  it('rejects oversized merged configuration', () => {
    const { bridge, parent, init, dispatch } = setup();

    bridge.start();

    init({
      first: 'x'.repeat(40_000),
    });

    dispatch({
      ...BASE,
      type: 'UPDATE',
      payload: {
        second: 'x'.repeat(40_000),
      },
    });

    expect(bridge.config.second).toBeUndefined();

    expect(parent.postMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: 'ERROR',
        payload: expect.objectContaining({
          code: 'CONFIG_LIMIT',
        }),
      }),
      PARENT_ORIGIN,
    );
  });

  it('sends resize messages', () => {
    const { bridge, parent, connect } = setup();

    connect();

    bridge.resize(320, 480);

    expect(parent.postMessage).toHaveBeenLastCalledWith(
      {
        ...BASE,
        type: 'RESIZE',
        payload: {
          width: 320,
          height: 480,
        },
      },
      PARENT_ORIGIN,
    );
  });

  it('rejects invalid dimensions', () => {
    const { bridge, connect } = setup();

    connect();

    expect(() => bridge.resize(-1, 480)).toThrow(
      expect.objectContaining({
        code: 'PROTOCOL_ERROR',
      }),
    );
  });

  it('sends custom events', () => {
    const { bridge, parent, connect } = setup();

    connect();

    bridge.emit('booking.completed', {
      bookingId: '12345',
    });

    expect(parent.postMessage).toHaveBeenLastCalledWith(
      {
        ...BASE,
        type: 'EVENT',
        payload: {
          name: 'booking.completed',
          data: { bookingId: '12345' },
        },
      },
      PARENT_ORIGIN,
    );
  });

  it('rejects empty event names', () => {
    const { bridge, connect } = setup();

    connect();

    expect(() => bridge.emit('', null)).toThrow();
  });

  it('rejects oversized outgoing messages', () => {
    const { bridge, connect } = setup();

    connect();

    expect(() => bridge.emit('large', 'x'.repeat(70_000))).toThrow();
  });

  it('sends structured errors', () => {
    const { bridge, parent, connect } = setup();

    connect();

    bridge.reportError('NETWORK_ERROR', 'Network unavailable');

    expect(parent.postMessage).toHaveBeenLastCalledWith(
      {
        ...BASE,
        type: 'ERROR',
        payload: {
          code: 'NETWORK_ERROR',
          message: 'Network unavailable',
          severity: 'recoverable',
        },
      },
      PARENT_ORIGIN,
    );
  });

  it('keeps the bridge ready after a recoverable error', () => {
    const { bridge, connect } = setup();

    connect();

    bridge.reportError('NETWORK_ERROR', 'Network unavailable', 'recoverable');

    expect(bridge.state).toBe('ready');
  });

  it('sends explicit fatal errors', () => {
    const { bridge, parent, connect } = setup();

    connect();

    bridge.reportError('SERVICE_UNAVAILABLE', 'Service unavailable', 'fatal');

    expect(parent.postMessage).toHaveBeenLastCalledWith(
      {
        ...BASE,
        type: 'ERROR',
        payload: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Service unavailable',
          severity: 'fatal',
        },
      },
      PARENT_ORIGIN,
    );
  });

  it('destroys the bridge after reporting a fatal error', () => {
    const { bridge, connect } = setup();

    connect();

    bridge.reportError('SERVICE_UNAVAILABLE', 'Service unavailable', 'fatal');

    expect(bridge.state).toBe('destroyed');
    expect(bridge.isReady).toBe(false);
  });

  it('clears configuration after a fatal error', () => {
    const { bridge, connect, dispatch } = setup();

    connect();

    dispatch({
      ...BASE,
      type: 'UPDATE',
      payload: { theme: 'dark' },
    });

    expect(bridge.config.theme).toBe('dark');

    bridge.reportError('FATAL_ERROR', 'Widget failed', 'fatal');

    expect(bridge.config).toEqual({});
  });

  it('calls onDestroy once after a fatal error', () => {
    const onDestroy = vi.fn();

    const { bridge, connect } = setup({ onDestroy });

    connect();

    bridge.reportError('FATAL_ERROR', 'Widget failed', 'fatal');

    bridge.destroy();

    expect(onDestroy).toHaveBeenCalledTimes(1);
  });

  it('rejects further messages after a fatal error', () => {
    const { bridge, connect } = setup();

    connect();

    bridge.reportError('FATAL_ERROR', 'Widget failed', 'fatal');

    expect(() => bridge.emit('test', null)).toThrow(
      expect.objectContaining({
        code: 'DESTROYED',
      }),
    );
  });

  it('rejects invalid error severity', () => {
    const { bridge, connect } = setup();

    connect();

    expect(() =>
      bridge.reportError('INVALID_ERROR', 'Invalid severity', 'critical' as never),
    ).toThrow(
      expect.objectContaining({
        code: 'PROTOCOL_ERROR',
      }),
    );

    expect(bridge.state).toBe('ready');
  });

  it('rejects malformed fatal errors without destroying the bridge', () => {
    const { bridge, connect } = setup();

    connect();

    expect(() => bridge.reportError('', 'Invalid code', 'fatal')).toThrow();

    expect(bridge.state).toBe('ready');
  });

  it('rejects oversized fatal errors without destroying the bridge', () => {
    const { bridge, connect } = setup();

    connect();

    expect(() => bridge.reportError('FATAL_ERROR', 'x'.repeat(70_000), 'fatal')).toThrow();

    expect(bridge.state).toBe('ready');
  });

  it('cleans up after initialization failure even if notification fails', () => {
    const onDestroy = vi.fn();

    const { bridge, parent, connect } = setup({
      onDestroy,
      onInit() {
        throw new Error('Initialization failure');
      },
    });

    vi.mocked(parent.postMessage).mockImplementation(() => {
      throw new Error('Transport unavailable');
    });

    connect();

    expect(bridge.state).toBe('destroyed');
    expect(bridge.config).toEqual({});
    expect(onDestroy).toHaveBeenCalledTimes(1);
  });

  it('rejects outgoing messages before readiness', () => {
    const { bridge } = setup();

    bridge.start();

    expect(() => bridge.emit('test', null)).toThrow(
      expect.objectContaining({
        code: 'INVALID_STATE',
      }),
    );
  });

  it('reports initialization failures', () => {
    const { bridge, parent, connect } = setup({
      onInit() {
        throw new Error('Failure');
      },
    });

    connect();

    expect(bridge.state).toBe('destroyed');

    expect(parent.postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'ERROR',
        payload: expect.objectContaining({
          code: 'INIT_FAILED',
          severity: 'fatal',
        }),
      }),
      PARENT_ORIGIN,
    );
  });

  it('reports update callback failures', () => {
    const { parent, connect, dispatch } = setup({
      onUpdate() {
        throw new Error('Failure');
      },
    });

    connect();

    dispatch({
      ...BASE,
      type: 'UPDATE',
      payload: { theme: 'dark' },
    });

    expect(parent.postMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        type: 'ERROR',
        payload: expect.objectContaining({
          code: 'UPDATE_FAILED',
          severity: 'recoverable',
        }),
      }),
      PARENT_ORIGIN,
    );
  });

  it('handles remote destruction', () => {
    const onDestroy = vi.fn();

    const { bridge, connect, dispatch } = setup({ onDestroy });

    connect();

    dispatch({
      ...BASE,
      type: 'DESTROY',
      payload: null,
    });

    expect(bridge.state).toBe('destroyed');
    expect(onDestroy).toHaveBeenCalledOnce();
  });

  it('removes message listeners on destruction', () => {
    const { bridge, host, connect } = setup();

    const spy = vi.spyOn(host, 'removeEventListener');

    connect();
    bridge.destroy();

    expect(spy).toHaveBeenCalledWith('message', expect.any(Function));
  });

  it('destroys idempotently', () => {
    const onDestroy = vi.fn();

    const { bridge, connect } = setup({
      onDestroy,
    });

    connect();

    bridge.destroy();
    bridge.destroy();

    expect(onDestroy).toHaveBeenCalledOnce();
  });

  it('clears configuration after destruction', () => {
    const { bridge, init } = setup();

    bridge.start();
    init({ theme: 'dark' });

    bridge.destroy();

    expect(bridge.config).toEqual({});
  });

  it('cannot restart after destruction', () => {
    const { bridge } = setup();

    bridge.destroy();

    expect(() => bridge.start()).toThrow(
      expect.objectContaining({
        code: 'DESTROYED',
      }),
    );
  });

  it('cannot send messages after destruction', () => {
    const { bridge, connect } = setup();

    connect();
    bridge.destroy();

    expect(() => bridge.resize(100, 100)).toThrow(
      expect.objectContaining({
        code: 'DESTROYED',
      }),
    );
  });

  it('ignores messages after destruction', () => {
    const { bridge, connect, dispatch } = setup();

    connect();
    bridge.destroy();

    dispatch({
      ...BASE,
      type: 'UPDATE',
      payload: { theme: 'dark' },
    });

    expect(bridge.config).toEqual({});
  });

  it('isolates independent bridge instances', () => {
    const first = setup();
    const second = setup();

    first.connect();

    expect(first.bridge.isReady).toBe(true);
    expect(second.bridge.state).toBe('idle');
  });
});
