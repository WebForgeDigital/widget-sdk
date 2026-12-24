import { describe, expect, it, vi } from 'vitest';

import { WidgetResizeObserver } from '../../src/resize/observer';

function setup() {
  let width = 320;
  let height = 240;
  let nextId = 0;

  const frames = new Map<number, FrameRequestCallback>();
  const timers = new Map<number, () => void>();

  let notify = () => {};

  const observe = vi.fn();
  const disconnect = vi.fn();
  const onResize = vi.fn();

  class MockResizeObserver {
    constructor(callback: () => void) {
      notify = callback;
    }

    observe = observe;
    disconnect = disconnect;
  }

  class MockHTMLElement {
    isConnected = true;

    ownerDocument = documentRef;

    getBoundingClientRect() {
      return { width, height };
    }
  }

  const host = {
    HTMLElement: MockHTMLElement,
    ResizeObserver: MockResizeObserver,

    requestAnimationFrame: vi.fn((callback: FrameRequestCallback) => {
      const id = ++nextId;
      frames.set(id, callback);
      return id;
    }),

    cancelAnimationFrame: vi.fn((id: number) => {
      frames.delete(id);
    }),

    setTimeout: vi.fn((callback: () => void, _delay: number) => {
      const id = ++nextId;
      timers.set(id, callback);
      return id;
    }),

    clearTimeout: vi.fn((id: number) => {
      timers.delete(id);
    }),
  };

  const documentRef = {
    defaultView: host,
    documentElement: null as MockHTMLElement | null,
    body: null as MockHTMLElement | null,
  };

  const element = new MockHTMLElement();

  const options = {
    element: element as unknown as HTMLElement,
    onResize,
  };

  const observer = new WidgetResizeObserver(options);

  function flush() {
    const pending = [...frames.values()];
    frames.clear();

    for (const callback of pending) {
      callback(0);
    }
  }

  function flushTimers() {
    const pending = [...timers.values()];
    timers.clear();

    for (const callback of pending) {
      callback();
    }
  }

  function resize(w: number, h: number) {
    width = w;
    height = h;
    notify();
  }

  return {
    observer,
    element,
    options,
    host,
    documentRef,
    observe,
    disconnect,
    onResize,
    frames,
    timers,
    flush,
    flushTimers,
    resize,
    notify: () => notify(),
  };
}

describe('WidgetResizeObserver', () => {
  it('starts inactive', () => {
    const { observer } = setup();

    expect(observer.isActive).toBe(false);
  });

  it('starts observing the content element', () => {
    const s = setup();

    s.observer.start();

    expect(s.observer.isActive).toBe(true);

    expect(s.observe).toHaveBeenCalledWith(s.element, { box: 'border-box' });
  });

  it('reports initial dimensions', () => {
    const s = setup();

    s.observer.start();
    s.flush();

    expect(s.onResize).toHaveBeenCalledWith({
      width: 320,
      height: 240,
    });
  });

  it('does not measure synchronously', () => {
    const s = setup();

    s.observer.start();

    expect(s.onResize).not.toHaveBeenCalled();
  });

  it('detects content growth', () => {
    const s = setup();

    s.observer.start();
    s.flush();

    s.resize(320, 600);
    s.flush();

    expect(s.onResize).toHaveBeenLastCalledWith({
      width: 320,
      height: 600,
    });
  });

  it('detects content shrinking', () => {
    const s = setup();

    s.observer.start();
    s.flush();

    s.resize(320, 120);
    s.flush();

    expect(s.onResize).toHaveBeenLastCalledWith({
      width: 320,
      height: 120,
    });
  });

  it('detects width changes', () => {
    const s = setup();

    s.observer.start();
    s.flush();

    s.resize(640, 240);
    s.flush();

    expect(s.onResize).toHaveBeenLastCalledWith({
      width: 640,
      height: 240,
    });
  });

  it('rounds fractional dimensions upwards', () => {
    const s = setup();

    s.observer.start();

    s.resize(320.2, 240.1);
    s.flush();

    expect(s.onResize).toHaveBeenCalledWith({
      width: 321,
      height: 241,
    });
  });

  it('supports zero dimensions', () => {
    const s = setup();

    s.observer.start();

    s.resize(0, 0);
    s.flush();

    expect(s.onResize).toHaveBeenCalledWith({
      width: 0,
      height: 0,
    });
  });

  it('clamps negative dimensions', () => {
    const s = setup();

    s.observer.start();

    s.resize(-10, -20);
    s.flush();

    expect(s.onResize).toHaveBeenCalledWith({
      width: 0,
      height: 0,
    });
  });

  it('ignores non-finite dimensions', () => {
    const s = setup();

    s.observer.start();

    s.resize(Infinity, NaN);
    s.flush();

    expect(s.onResize).not.toHaveBeenCalled();
  });

  it('does not report duplicate dimensions', () => {
    const s = setup();

    s.observer.start();
    s.flush();

    s.resize(320, 240);
    s.flush();

    expect(s.onResize).toHaveBeenCalledOnce();
  });

  it('deduplicates rounded dimensions', () => {
    const s = setup();

    s.observer.start();

    s.resize(320.1, 240.1);
    s.flush();

    s.resize(320.8, 240.8);
    s.flush();

    expect(s.onResize).toHaveBeenCalledOnce();
  });

  it('coalesces multiple resize notifications', () => {
    const s = setup();

    s.observer.start();

    s.resize(320, 300);
    s.resize(320, 400);
    s.resize(320, 500);

    expect(s.frames.size).toBe(1);

    s.flush();

    expect(s.onResize).toHaveBeenCalledOnce();

    expect(s.onResize).toHaveBeenCalledWith({
      width: 320,
      height: 500,
    });
  });

  it('starts idempotently', () => {
    const s = setup();

    s.observer.start();
    s.observer.start();

    expect(s.observe).toHaveBeenCalledOnce();
    expect(s.frames.size).toBe(1);
  });

  it('supports manual refresh', () => {
    const s = setup();

    s.observer.start();
    s.flush();

    s.observer.refresh();

    expect(s.frames.size).toBe(1);
  });

  it('ignores refresh while inactive', () => {
    const s = setup();

    s.observer.refresh();

    expect(s.frames.size).toBe(0);
  });

  it('disconnects the observer on stop', () => {
    const s = setup();

    s.observer.start();
    s.observer.stop();

    expect(s.disconnect).toHaveBeenCalledOnce();
    expect(s.observer.isActive).toBe(false);
  });

  it('cancels pending animation frames on stop', () => {
    const s = setup();

    s.observer.start();
    s.observer.stop();
    s.flush();

    expect(s.host.cancelAnimationFrame).toHaveBeenCalledOnce();

    expect(s.onResize).not.toHaveBeenCalled();
  });

  it('ignores notifications after stop', () => {
    const s = setup();

    s.observer.start();
    s.observer.stop();

    s.resize(320, 800);
    s.flush();

    expect(s.onResize).not.toHaveBeenCalled();
  });

  it('supports restarting after stop', () => {
    const s = setup();

    s.observer.start();
    s.flush();

    s.observer.stop();

    s.observer.start();
    s.flush();

    expect(s.observe).toHaveBeenCalledTimes(2);
    expect(s.onResize).toHaveBeenCalledTimes(2);
  });

  it('destroys idempotently', () => {
    const s = setup();

    s.observer.start();

    s.observer.destroy();
    s.observer.destroy();

    expect(s.disconnect).toHaveBeenCalledOnce();
    expect(s.observer.isActive).toBe(false);
  });

  it('rejects restarting after destruction', () => {
    const s = setup();

    s.observer.destroy();

    expect(() => s.observer.start()).toThrow(
      expect.objectContaining({
        code: 'DESTROYED',
      }),
    );
  });

  it('rejects refresh after destruction', () => {
    const s = setup();

    s.observer.destroy();

    expect(() => s.observer.refresh()).toThrow(
      expect.objectContaining({
        code: 'DESTROYED',
      }),
    );
  });

  it('rejects disconnected content elements', () => {
    const s = setup();

    s.element.isConnected = false;

    expect(() => new WidgetResizeObserver(s.options)).toThrow(
      expect.objectContaining({
        code: 'INVALID_CONTAINER',
      }),
    );
  });

  it('rejects document body as content root', () => {
    const s = setup();

    s.documentRef.body = s.element;

    expect(() => new WidgetResizeObserver(s.options)).toThrow(
      expect.objectContaining({
        code: 'INVALID_CONTAINER',
      }),
    );
  });

  it('rejects documentElement as content root', () => {
    const s = setup();

    s.documentRef.documentElement = s.element;

    expect(() => new WidgetResizeObserver(s.options)).toThrow(
      expect.objectContaining({
        code: 'INVALID_CONTAINER',
      }),
    );
  });

  it('rejects starting after element removal', () => {
    const s = setup();

    s.element.isConnected = false;

    expect(() => s.observer.start()).toThrow(
      expect.objectContaining({
        code: 'INVALID_CONTAINER',
      }),
    );
  });

  it('ignores measurements after element removal', () => {
    const s = setup();

    s.observer.start();

    s.element.isConnected = false;

    s.flush();

    expect(s.onResize).not.toHaveBeenCalled();
  });

  it('cleans up when observation fails', () => {
    const s = setup();

    s.observe.mockImplementationOnce(() => {
      throw new Error('Observation failed');
    });

    expect(() => s.observer.start()).toThrow();

    expect(s.disconnect).toHaveBeenCalledOnce();
    expect(s.observer.isActive).toBe(false);
  });

  it('isolates resize callback exceptions', () => {
    const s = setup();

    const logger = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      s.onResize.mockImplementationOnce(() => {
        throw new Error('Callback failed');
      });

      s.observer.start();

      expect(() => s.flush()).not.toThrow();

      expect(logger).toHaveBeenCalledOnce();

      s.resize(320, 500);
      s.flush();

      expect(s.onResize).toHaveBeenCalledTimes(2);
    } finally {
      logger.mockRestore();
    }
  });

  it('keeps independent observer instances', () => {
    const first = setup();
    const second = setup();

    first.observer.start();
    second.observer.start();

    first.resize(320, 500);
    second.resize(640, 800);

    first.flush();
    second.flush();

    expect(first.onResize).toHaveBeenCalledWith({
      width: 320,
      height: 500,
    });

    expect(second.onResize).toHaveBeenCalledWith({
      width: 640,
      height: 800,
    });
  });
});

describe('WidgetResizeObserver fallback scheduler', () => {
  it('schedules a fallback timer with a 100ms delay', () => {
    const s = setup();

    s.observer.start();

    expect(s.frames.size).toBe(1);
    expect(s.timers.size).toBe(1);

    expect(s.host.setTimeout).toHaveBeenCalledWith(expect.any(Function), 100);

    expect(s.onResize).not.toHaveBeenCalled();
  });

  it('measures when animation frames do not execute', () => {
    const s = setup();

    s.observer.start();
    s.flushTimers();

    expect(s.onResize).toHaveBeenCalledOnce();

    expect(s.onResize).toHaveBeenCalledWith({
      width: 320,
      height: 240,
    });

    expect(s.frames.size).toBe(0);
    expect(s.timers.size).toBe(0);
  });

  it('cancels the fallback when animation frame wins', () => {
    const s = setup();

    s.observer.start();
    s.flush();

    expect(s.host.clearTimeout).toHaveBeenCalledOnce();
    expect(s.timers.size).toBe(0);

    s.flushTimers();

    expect(s.onResize).toHaveBeenCalledOnce();
  });

  it('cancels the animation frame when fallback wins', () => {
    const s = setup();

    s.observer.start();
    s.flushTimers();

    expect(s.host.cancelAnimationFrame).toHaveBeenCalledOnce();
    expect(s.frames.size).toBe(0);

    s.flush();

    expect(s.onResize).toHaveBeenCalledOnce();
  });

  it('ignores an obsolete timer callback after animation frame', () => {
    const s = setup();

    s.observer.start();

    const staleTimer = [...s.timers.values()][0]!;

    s.flush();
    staleTimer();

    expect(s.onResize).toHaveBeenCalledOnce();
  });

  it('ignores an obsolete animation callback after fallback', () => {
    const s = setup();

    s.observer.start();

    const staleFrame = [...s.frames.values()][0]!;

    s.flushTimers();
    staleFrame(0);

    expect(s.onResize).toHaveBeenCalledOnce();
  });

  it('coalesces notifications into one fallback measurement', () => {
    const s = setup();

    s.observer.start();

    s.resize(320, 300);
    s.resize(320, 500);
    s.resize(640, 800);

    expect(s.frames.size).toBe(1);
    expect(s.timers.size).toBe(1);

    s.flushTimers();

    expect(s.onResize).toHaveBeenCalledOnce();

    expect(s.onResize).toHaveBeenCalledWith({
      width: 640,
      height: 800,
    });
  });

  it('deduplicates dimensions measured through fallback', () => {
    const s = setup();

    s.observer.start();
    s.flushTimers();

    s.resize(320, 240);
    s.flushTimers();

    expect(s.onResize).toHaveBeenCalledOnce();
  });

  it('supports consecutive fallback measurements', () => {
    const s = setup();

    s.observer.start();
    s.flushTimers();

    s.resize(320, 600);
    s.flushTimers();

    s.resize(320, 150);
    s.flushTimers();

    expect(s.onResize).toHaveBeenCalledTimes(3);

    expect(s.onResize).toHaveBeenLastCalledWith({
      width: 320,
      height: 150,
    });
  });

  it('clears both scheduled callbacks on stop', () => {
    const s = setup();

    s.observer.start();
    s.observer.stop();

    expect(s.frames.size).toBe(0);
    expect(s.timers.size).toBe(0);

    s.flush();
    s.flushTimers();

    expect(s.onResize).not.toHaveBeenCalled();
  });

  it('clears both scheduled callbacks on destroy', () => {
    const s = setup();

    s.observer.start();
    s.observer.destroy();

    expect(s.frames.size).toBe(0);
    expect(s.timers.size).toBe(0);

    s.flush();
    s.flushTimers();

    expect(s.onResize).not.toHaveBeenCalled();
  });

  it('ignores stale callbacks after stop and restart', () => {
    const s = setup();

    s.observer.start();

    const staleFrame = [...s.frames.values()][0]!;
    const staleTimer = [...s.timers.values()][0]!;

    s.observer.stop();
    s.observer.start();

    staleFrame(0);
    staleTimer();

    expect(s.onResize).not.toHaveBeenCalled();
    expect(s.frames.size).toBe(1);
    expect(s.timers.size).toBe(1);

    s.flushTimers();

    expect(s.onResize).toHaveBeenCalledOnce();
  });

  it('supports manual refresh through fallback', () => {
    const s = setup();

    s.observer.start();
    s.flushTimers();

    s.resize(640, 480);
    s.observer.refresh();

    expect(s.timers.size).toBe(1);

    s.flushTimers();

    expect(s.onResize).toHaveBeenLastCalledWith({
      width: 640,
      height: 480,
    });

    expect(s.onResize).toHaveBeenCalledTimes(2);
  });

  it('keeps fallback schedulers independent', () => {
    const first = setup();
    const second = setup();

    first.observer.start();
    second.observer.start();

    first.resize(320, 600);
    second.resize(640, 800);

    first.flushTimers();

    expect(first.onResize).toHaveBeenCalledOnce();
    expect(second.onResize).not.toHaveBeenCalled();

    expect(second.frames.size).toBe(1);
    expect(second.timers.size).toBe(1);

    second.flushTimers();

    expect(second.onResize).toHaveBeenCalledWith({
      width: 640,
      height: 800,
    });
  });
});
