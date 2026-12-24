import { describe, expect, it, vi } from 'vitest';

import { createWidget, WidgetError } from '../../src/index';

import type { WidgetOptions } from '../../src/index';

const BASE: WidgetOptions = {
  id: 'booking',
  url: 'https://widgets.example.com/booking',
  container: '#widget-container',
};

describe('createWidget', () => {
  it('creates a widget instance', () => {
    const widget = createWidget(BASE);

    expect(widget).toBeDefined();
    expect(widget.id).toBe('booking');
  });

  it('starts in idle state', () => {
    expect(createWidget(BASE).state).toBe('idle');
  });

  it('exposes the complete public API', () => {
    const widget = createWidget(BASE);

    expect(widget.mount).toBeTypeOf('function');
    expect(widget.update).toBeTypeOf('function');
    expect(widget.destroy).toBeTypeOf('function');
    expect(widget.on).toBeTypeOf('function');
    expect(widget.off).toBeTypeOf('function');
    expect(widget.once).toBeTypeOf('function');
  });

  it('supports creation without a browser document', () => {
    expect(typeof document).toBe('undefined');

    expect(() => createWidget(BASE)).not.toThrow();
  });

  it('rejects invalid options immediately', () => {
    expect(() =>
      createWidget({
        ...BASE,
        id: '',
      }),
    ).toThrow(WidgetError);
  });

  it('rejects unsafe URLs', () => {
    expect(() =>
      createWidget({
        ...BASE,
        url: 'javascript:alert(1)',
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_URL',
      }),
    );
  });

  it('creates independent instances', () => {
    const first = createWidget(BASE);
    const second = createWidget(BASE);

    expect(first).not.toBe(second);

    first.destroy();

    expect(first.state).toBe('destroyed');
    expect(second.state).toBe('idle');
  });

  it('allows identical IDs before mounting', () => {
    expect(() => {
      createWidget(BASE);
      createWidget(BASE);
    }).not.toThrow();
  });

  it('does not mutate input options', () => {
    const options = Object.freeze({
      ...BASE,
      config: Object.freeze({
        theme: 'dark' as const,
      }),
    });

    createWidget(options);

    expect(options.config.theme).toBe('dark');
  });
});

describe('WidgetController mounting', () => {
  it('rejects mounting without a browser document', async () => {
    const widget = createWidget(BASE);

    await expect(widget.mount()).rejects.toMatchObject({
      code: 'INVALID_CONTAINER',
    });
  });

  it('enters error state after mount failure', async () => {
    const widget = createWidget(BASE);

    await widget.mount().catch(() => {});

    expect(widget.state).toBe('error');
  });

  it('emits mounting and error state changes', async () => {
    const widget = createWidget(BASE);
    const listener = vi.fn();

    widget.on('stateChange', listener);

    await widget.mount().catch(() => {});

    expect(listener).toHaveBeenNthCalledWith(1, {
      previous: 'idle',
      current: 'mounting',
    });

    expect(listener).toHaveBeenNthCalledWith(2, {
      previous: 'mounting',
      current: 'error',
    });
  });

  it('emits the mounting error', async () => {
    const widget = createWidget(BASE);
    const listener = vi.fn();

    widget.on('error', listener);

    await widget.mount().catch(() => {});

    expect(listener).toHaveBeenCalledOnce();

    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'INVALID_CONTAINER',
      }),
    );
  });

  it('shares concurrent mount promises', async () => {
    const widget = createWidget(BASE);

    const first = widget.mount();
    const second = widget.mount();

    expect(first).toBe(second);

    await first.catch(() => {});
  });

  it('rejects remounting a failed widget', async () => {
    const widget = createWidget(BASE);

    await widget.mount().catch(() => {});

    await expect(widget.mount()).rejects.toMatchObject({
      code: 'INVALID_STATE',
    });
  });

  it('does not emit ready after mounting failure', async () => {
    const widget = createWidget(BASE);
    const listener = vi.fn();

    widget.on('ready', listener);

    await widget.mount().catch(() => {});

    expect(listener).not.toHaveBeenCalled();
  });

  it('rejects mounting after destruction', async () => {
    const widget = createWidget(BASE);

    widget.destroy();

    await expect(widget.mount()).rejects.toMatchObject({
      code: 'DESTROYED',
    });
  });

  it('supports cancellation before mounting begins', async () => {
    const widget = createWidget(BASE);
    const mounting = widget.mount();

    widget.destroy();

    await expect(mounting).rejects.toMatchObject({
      code: 'DESTROYED',
    });

    expect(widget.state).toBe('destroyed');
  });

  it('supports destruction inside a mounting listener', async () => {
    const widget = createWidget(BASE);

    widget.on('stateChange', ({ current }) => {
      if (current === 'mounting') {
        widget.destroy();
      }
    });

    await expect(widget.mount()).rejects.toMatchObject({
      code: 'DESTROYED',
    });

    expect(widget.state).toBe('destroyed');
  });

  it('supports destruction inside an error listener', async () => {
    const widget = createWidget(BASE);

    widget.on('error', () => {
      widget.destroy();
    });

    await widget.mount().catch(() => {});

    expect(widget.state).toBe('destroyed');
  });
});

describe('WidgetController updates', () => {
  it('rejects updates before mounting', () => {
    const widget = createWidget(BASE);

    expect(() => widget.update({ theme: 'dark' })).toThrow(
      expect.objectContaining({
        code: 'INVALID_STATE',
      }),
    );
  });

  it('rejects updates after mounting failure', async () => {
    const widget = createWidget(BASE);

    await widget.mount().catch(() => {});

    expect(() => widget.update({ theme: 'dark' })).toThrow(
      expect.objectContaining({
        code: 'INVALID_STATE',
      }),
    );
  });

  it('rejects updates after destruction', () => {
    const widget = createWidget(BASE);

    widget.destroy();

    expect(() => widget.update({ theme: 'dark' })).toThrow(
      expect.objectContaining({
        code: 'DESTROYED',
      }),
    );
  });
});

describe('WidgetController destruction', () => {
  it('destroys an idle widget', () => {
    const widget = createWidget(BASE);

    widget.destroy();

    expect(widget.state).toBe('destroyed');
  });

  it('destroys a failed widget', async () => {
    const widget = createWidget(BASE);

    await widget.mount().catch(() => {});

    widget.destroy();

    expect(widget.state).toBe('destroyed');
  });

  it('destroys idempotently', () => {
    const widget = createWidget(BASE);

    widget.destroy();

    expect(() => widget.destroy()).not.toThrow();
  });

  it('emits the destroy event once', () => {
    const widget = createWidget(BASE);
    const listener = vi.fn();

    widget.on('destroy', listener);

    widget.destroy();
    widget.destroy();

    expect(listener).toHaveBeenCalledOnce();
  });

  it('emits the destroyed state transition', () => {
    const widget = createWidget(BASE);
    const listener = vi.fn();

    widget.on('stateChange', listener);

    widget.destroy();

    expect(listener).toHaveBeenCalledWith({
      previous: 'idle',
      current: 'destroyed',
    });
  });

  it('supports recursive destruction', () => {
    const widget = createWidget(BASE);

    const listener = vi.fn(() => {
      widget.destroy();
    });

    widget.on('destroy', listener);

    widget.destroy();

    expect(listener).toHaveBeenCalledOnce();
  });
});

describe('WidgetController events', () => {
  it('supports event subscriptions', () => {
    const widget = createWidget(BASE);
    const listener = vi.fn();

    widget.on('destroy', listener);

    widget.destroy();

    expect(listener).toHaveBeenCalledOnce();
  });

  it('supports unsubscribe callbacks', () => {
    const widget = createWidget(BASE);
    const listener = vi.fn();

    const unsubscribe = widget.on('destroy', listener);

    unsubscribe();
    widget.destroy();

    expect(listener).not.toHaveBeenCalled();
  });

  it('supports off', () => {
    const widget = createWidget(BASE);
    const listener = vi.fn();

    widget.on('destroy', listener);
    widget.off('destroy', listener);

    widget.destroy();

    expect(listener).not.toHaveBeenCalled();
  });

  it('supports once', async () => {
    const widget = createWidget(BASE);
    const listener = vi.fn();

    widget.once('stateChange', listener);

    await widget.mount().catch(() => {});

    widget.destroy();

    expect(listener).toHaveBeenCalledOnce();

    expect(listener).toHaveBeenCalledWith({
      previous: 'idle',
      current: 'mounting',
    });
  });

  it('supports cancellation of once listeners', () => {
    const widget = createWidget(BASE);
    const listener = vi.fn();

    const cancel = widget.once('destroy', listener);

    cancel();
    widget.destroy();

    expect(listener).not.toHaveBeenCalled();
  });

  it('rejects subscriptions after destruction', () => {
    const widget = createWidget(BASE);

    widget.destroy();

    expect(() => widget.on('ready', vi.fn())).toThrow(
      expect.objectContaining({
        code: 'DESTROYED',
      }),
    );
  });

  it('rejects once subscriptions after destruction', () => {
    const widget = createWidget(BASE);

    widget.destroy();

    expect(() => widget.once('ready', vi.fn())).toThrow(
      expect.objectContaining({
        code: 'DESTROYED',
      }),
    );
  });

  it('allows removing listeners after destruction', () => {
    const widget = createWidget(BASE);
    const listener = vi.fn();

    widget.on('ready', listener);
    widget.destroy();

    expect(() => widget.off('ready', listener)).not.toThrow();
  });

  it('isolates events across widget instances', () => {
    const first = createWidget(BASE);
    const second = createWidget(BASE);
    const listener = vi.fn();

    first.on('destroy', listener);

    second.destroy();

    expect(listener).not.toHaveBeenCalled();

    first.destroy();

    expect(listener).toHaveBeenCalledOnce();
  });

  it('isolates listener exceptions', () => {
    const widget = createWidget(BASE);
    const second = vi.fn();

    const logger = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      widget.on('destroy', () => {
        throw new Error('Listener failed');
      });

      widget.on('destroy', second);

      expect(() => widget.destroy()).not.toThrow();
      expect(second).toHaveBeenCalledOnce();
      expect(logger).toHaveBeenCalledOnce();
    } finally {
      logger.mockRestore();
    }
  });
});
