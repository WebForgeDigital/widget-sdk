import { describe, expect, it, vi } from 'vitest';

import { WidgetController } from '../../src/core/controller';
import type { WidgetOptions } from '../../src/types/widget';

const BASE: WidgetOptions = {
  id: 'cleanup-widget',
  url: 'https://widgets.example.com',
  container: '#widget',
  config: {
    theme: 'dark',
    locale: 'hy-AM',
    custom: {
      enabled: true,
    },
  },
};

function createController() {
  return new WidgetController(BASE);
}

function internals(widget: WidgetController) {
  return widget as unknown as {
    configuration: Record<string, unknown>;
    options: {
      id: string;
      container: unknown;
      config: Record<string, unknown>;
    };
    documentRef: unknown;
    mountPromise: unknown;
    transport: unknown;
    frame: unknown;
    registry: unknown;
    initSent: boolean;
    events: {
      listenerCount(event: string): number;
    };
  };
}

function expectReleased(widget: WidgetController) {
  const state = internals(widget);

  expect(state.configuration).toEqual({});
  expect(state.options.config).toEqual({});
  expect(state.options.container).toBe('');
  expect(state.documentRef).toBeUndefined();
  expect(state.mountPromise).toBeUndefined();
  expect(state.transport).toBeUndefined();
  expect(state.frame).toBeUndefined();
  expect(state.registry).toBeUndefined();
  expect(state.initSent).toBe(false);
}

describe('Host resource cleanup', () => {
  it('does not retain duplicate initial configuration', () => {
    const widget = createController();
    const state = internals(widget);

    expect(state.options.config).toEqual({});
    expect(state.configuration).toEqual(BASE.config);
  });

  it('releases resources after idle destruction', () => {
    const widget = createController();

    widget.destroy();

    expectReleased(widget);
  });

  it('releases resources after mount failure', async () => {
    const widget = createController();

    await expect(widget.mount()).rejects.toThrow();

    expect(widget.state).toBe('error');
    expectReleased(widget);
  });

  it('releases resources after mount cancellation', async () => {
    const widget = createController();

    const mounting = widget.mount();

    widget.destroy();

    await expect(mounting).rejects.toMatchObject({
      code: 'DESTROYED',
    });

    expectReleased(widget);
  });

  it('releases the injected document reference', () => {
    const documentRef = {} as Document;

    const widget = new WidgetController(BASE, documentRef);

    expect(internals(widget).documentRef).toBe(documentRef);

    widget.destroy();

    expect(internals(widget).documentRef).toBeUndefined();
  });

  it('releases the supplied container reference', () => {
    const container = {} as HTMLElement;

    const widget = new WidgetController({
      ...BASE,
      container,
    });

    expect(internals(widget).options.container).toBe(container);

    widget.destroy();

    expect(internals(widget).options.container).toBe('');
  });

  it('preserves identity after cleanup', () => {
    const widget = createController();

    widget.destroy();

    expect(widget.id).toBe(BASE.id);
    expect(widget.state).toBe('destroyed');
  });

  it('clears all event subscriptions after destruction', () => {
    const widget = createController();

    widget.on('ready', vi.fn());
    widget.on('error', vi.fn());
    widget.on('resize', vi.fn());
    widget.on('message', vi.fn());
    widget.on('destroy', vi.fn());
    widget.on('stateChange', vi.fn());

    widget.destroy();

    const { events } = internals(widget);

    for (const event of ['ready', 'error', 'resize', 'message', 'destroy', 'stateChange']) {
      expect(events.listenerCount(event)).toBe(0);
    }
  });

  it('preserves destroy listeners until explicit destruction', async () => {
    const widget = createController();
    const listener = vi.fn();

    widget.on('destroy', listener);

    await expect(widget.mount()).rejects.toThrow();

    expect(listener).not.toHaveBeenCalled();

    widget.destroy();

    expect(listener).toHaveBeenCalledTimes(1);
    expect(internals(widget).events.listenerCount('destroy')).toBe(0);
  });

  it('keeps repeated cleanup idempotent', () => {
    const widget = createController();

    widget.destroy();
    widget.destroy();
    widget.destroy();

    expectReleased(widget);
  });

  it('does not mutate caller configuration during cleanup', () => {
    const original = structuredClone(BASE.config);

    const widget = createController();

    widget.destroy();

    expect(BASE.config).toEqual(original);
  });

  it('does not retain a rejected mount promise', async () => {
    const widget = createController();

    const mounting = widget.mount();

    expect(internals(widget).mountPromise).toBe(mounting);

    await expect(mounting).rejects.toThrow();

    expect(internals(widget).mountPromise).toBeUndefined();
  });
});
