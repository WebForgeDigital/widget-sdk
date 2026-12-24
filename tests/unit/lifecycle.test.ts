import { describe, expect, it } from 'vitest';
import { WidgetLifecycle } from '../../src/core/lifecycle';
import type { WidgetState } from '../../src/types/widget';

describe('WidgetLifecycle', () => {
  it('starts in idle state', () => {
    const lifecycle = new WidgetLifecycle();

    expect(lifecycle.state).toBe('idle');
    expect(lifecycle.isReady).toBe(false);
    expect(lifecycle.isDestroyed).toBe(false);
  });

  it('supports mounting', () => {
    const lifecycle = new WidgetLifecycle();

    lifecycle.transition('mounting');

    expect(lifecycle.state).toBe('mounting');
  });

  it('becomes ready after mounting', () => {
    const lifecycle = new WidgetLifecycle();

    lifecycle.transition('mounting');
    lifecycle.transition('ready');

    expect(lifecycle.isReady).toBe(true);
  });

  it('supports mounting failure', () => {
    const lifecycle = new WidgetLifecycle();

    lifecycle.transition('mounting');
    lifecycle.transition('error');

    expect(lifecycle.state).toBe('error');
  });

  it('supports runtime failure', () => {
    const lifecycle = new WidgetLifecycle();

    lifecycle.transition('mounting');
    lifecycle.transition('ready');
    lifecycle.transition('error');

    expect(lifecycle.state).toBe('error');
  });

  it('rejects skipping mounting', () => {
    const lifecycle = new WidgetLifecycle();

    expect(() => lifecycle.transition('ready')).toThrow();

    expect(lifecycle.state).toBe('idle');
  });

  it('rejects duplicate mounting', () => {
    const lifecycle = new WidgetLifecycle();

    lifecycle.transition('mounting');

    expect(() => lifecycle.transition('mounting')).toThrow();
  });

  it('rejects mounting after readiness', () => {
    const lifecycle = new WidgetLifecycle();

    lifecycle.transition('mounting');
    lifecycle.transition('ready');

    expect(() => lifecycle.transition('mounting')).toThrow();
  });

  it('rejects recovery from error', () => {
    const lifecycle = new WidgetLifecycle();

    lifecycle.transition('mounting');
    lifecycle.transition('error');

    expect(() => lifecycle.transition('ready')).toThrow();
  });

  it.each(['idle', 'mounting', 'ready', 'error'] as const)(
    'supports destruction from %s',
    (state) => {
      const lifecycle = new WidgetLifecycle();

      if (state !== 'idle') {
        lifecycle.transition('mounting');
      }

      if (state === 'ready' || state === 'error') {
        lifecycle.transition(state);
      }

      lifecycle.destroy();

      expect(lifecycle.state).toBe('destroyed');
      expect(lifecycle.isDestroyed).toBe(true);
      expect(lifecycle.isReady).toBe(false);
    },
  );

  it('supports repeated destruction', () => {
    const lifecycle = new WidgetLifecycle();

    lifecycle.destroy();
    lifecycle.destroy();

    expect(lifecycle.isDestroyed).toBe(true);
  });

  it('rejects all transitions after destruction', () => {
    const lifecycle = new WidgetLifecycle();

    lifecycle.destroy();

    const states: WidgetState[] = ['idle', 'mounting', 'ready', 'error', 'destroyed'];

    for (const state of states) {
      expect(lifecycle.canTransition(state)).toBe(false);

      expect(() => lifecycle.transition(state)).toThrow();
    }
  });

  it('keeps independent instance states', () => {
    const first = new WidgetLifecycle();
    const second = new WidgetLifecycle();

    first.transition('mounting');
    first.transition('ready');

    expect(first.state).toBe('ready');
    expect(second.state).toBe('idle');

    first.destroy();

    expect(second.state).toBe('idle');
  });
});
