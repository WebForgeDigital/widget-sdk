import { describe, expect, it, vi } from 'vitest';

import { EnvironmentController } from '../../src/environment';

import type { EnvironmentControllerOptions } from '../../src/environment';

function setup(options: EnvironmentControllerOptions = {}, prefersDark = false) {
  const attributes = new Map<string, string>();

  const listeners = new Set<() => void>();

  const root = {
    setAttribute: vi.fn((name: string, value: string) => {
      attributes.set(name, value);
    }),
    style: {
      colorScheme: '',
    },
  };

  const media = {
    matches: prefersDark,

    addEventListener: vi.fn((_event: string, listener: () => void) => {
      listeners.add(listener);
    }),

    removeEventListener: vi.fn((_event: string, listener: () => void) => {
      listeners.delete(listener);
    }),
  };

  const host = {
    matchMedia: vi.fn(() => media),
  };

  const documentRef = {
    defaultView: host,
    documentElement: root,
  };

  const onChange = vi.fn();

  const controller = new EnvironmentController(
    {
      onChange,
      ...options,
    },
    documentRef as unknown as Document,
  );

  function systemTheme(dark: boolean) {
    media.matches = dark;

    for (const listener of [...listeners]) {
      listener();
    }
  }

  return {
    controller,
    attributes,
    root,
    media,
    host,
    documentRef,
    onChange,
    listeners,
    systemTheme,
  };
}

describe('EnvironmentController', () => {
  it('starts inactive', () => {
    const s = setup();

    expect(s.controller.isActive).toBe(false);
  });

  it('does not modify DOM before start', () => {
    const s = setup();

    expect(s.attributes.size).toBe(0);
    expect(s.onChange).not.toHaveBeenCalled();
  });

  it('resolves the default environment', () => {
    const s = setup();

    expect(s.controller.environment).toEqual({
      theme: 'light',
      locale: 'en',
      direction: 'ltr',
    });
  });

  it('applies the initial environment', () => {
    const s = setup({
      theme: 'dark',
      locale: 'hy-am',
    });

    s.controller.start();

    expect(s.controller.isActive).toBe(true);
    expect(s.attributes.get('data-theme')).toBe('dark');
    expect(s.attributes.get('lang')).toBe('hy-AM');
    expect(s.attributes.get('dir')).toBe('ltr');
    expect(s.root.style.colorScheme).toBe('dark');
  });

  it('emits the initial environment', () => {
    const s = setup();

    s.controller.start();

    expect(s.onChange).toHaveBeenCalledWith({
      theme: 'light',
      locale: 'en',
      direction: 'ltr',
    });
  });

  it('starts idempotently', () => {
    const s = setup();

    s.controller.start();
    s.controller.start();

    expect(s.onChange).toHaveBeenCalledOnce();
    expect(s.media.addEventListener).toHaveBeenCalledOnce();
  });

  it('respects initial system dark theme', () => {
    const s = setup({ theme: 'auto' }, true);

    s.controller.start();

    expect(s.attributes.get('data-theme')).toBe('dark');
  });

  it('follows system theme changes', () => {
    const s = setup({ theme: 'auto' });

    s.controller.start();
    s.systemTheme(true);

    expect(s.attributes.get('data-theme')).toBe('dark');
    expect(s.root.style.colorScheme).toBe('dark');

    s.systemTheme(false);

    expect(s.attributes.get('data-theme')).toBe('light');
    expect(s.onChange).toHaveBeenCalledTimes(3);
  });

  it('does not subscribe in explicit light mode', () => {
    const s = setup({ theme: 'light' }, true);

    s.controller.start();

    expect(s.listeners.size).toBe(0);
    expect(s.attributes.get('data-theme')).toBe('light');
  });

  it('does not subscribe in explicit dark mode', () => {
    const s = setup({ theme: 'dark' });

    s.controller.start();

    expect(s.listeners.size).toBe(0);
    expect(s.attributes.get('data-theme')).toBe('dark');
  });

  it('updates the explicit theme', () => {
    const s = setup({ theme: 'light' });

    s.controller.start();
    s.controller.update({ theme: 'dark' });

    expect(s.attributes.get('data-theme')).toBe('dark');
    expect(s.root.style.colorScheme).toBe('dark');
  });

  it('detaches system listener when leaving auto mode', () => {
    const s = setup();

    s.controller.start();
    s.controller.update({ theme: 'dark' });

    expect(s.listeners.size).toBe(0);
    expect(s.media.removeEventListener).toHaveBeenCalledOnce();
  });

  it('ignores system changes in explicit mode', () => {
    const s = setup({ theme: 'light' });

    s.controller.start();
    s.systemTheme(true);

    expect(s.attributes.get('data-theme')).toBe('light');
    expect(s.onChange).toHaveBeenCalledOnce();
  });

  it('subscribes when switching to auto mode', () => {
    const s = setup({ theme: 'light' }, true);

    s.controller.start();
    s.controller.update({ theme: 'auto' });

    expect(s.listeners.size).toBe(1);
    expect(s.attributes.get('data-theme')).toBe('dark');
  });

  it('does not duplicate media listeners', () => {
    const s = setup();

    s.controller.start();
    s.controller.update({ theme: 'auto' });
    s.controller.update({ locale: 'hy-AM' });

    expect(s.listeners.size).toBe(1);
    expect(s.media.addEventListener).toHaveBeenCalledOnce();
  });

  it('updates and normalizes locale', () => {
    const s = setup();

    s.controller.start();
    s.controller.update({ locale: 'ru-ru' });

    expect(s.attributes.get('lang')).toBe('ru-RU');
  });

  it('applies RTL direction', () => {
    const s = setup({ locale: 'ar-SA' });

    s.controller.start();

    expect(s.attributes.get('dir')).toBe('rtl');
  });

  it('switches from RTL to LTR', () => {
    const s = setup({ locale: 'ar-SA' });

    s.controller.start();
    s.controller.update({ locale: 'hy-AM' });

    expect(s.attributes.get('dir')).toBe('ltr');
  });

  it('updates theme and locale together', () => {
    const s = setup();

    s.controller.start();

    s.controller.update({
      theme: 'dark',
      locale: 'he-IL',
    });

    expect(s.controller.environment).toEqual({
      theme: 'dark',
      locale: 'he-IL',
      direction: 'rtl',
    });
  });

  it('preserves omitted configuration fields', () => {
    const s = setup({
      theme: 'dark',
      locale: 'hy-AM',
    });

    s.controller.start();
    s.controller.update({ locale: 'en-US' });

    expect(s.controller.environment.theme).toBe('dark');
  });

  it('supports updates before start', () => {
    const s = setup();

    s.controller.update({
      theme: 'dark',
      locale: 'hy-AM',
    });

    expect(s.attributes.size).toBe(0);

    s.controller.start();

    expect(s.attributes.get('data-theme')).toBe('dark');
    expect(s.attributes.get('lang')).toBe('hy-AM');
  });

  it('deduplicates identical environments', () => {
    const s = setup({
      theme: 'light',
      locale: 'hy-AM',
    });

    s.controller.start();

    s.controller.update({
      theme: 'light',
      locale: 'hy-am',
    });

    expect(s.onChange).toHaveBeenCalledOnce();
  });

  it('deduplicates identical system notifications', () => {
    const s = setup();

    s.controller.start();
    s.systemTheme(false);
    s.systemTheme(false);

    expect(s.onChange).toHaveBeenCalledOnce();
  });

  it('rejects invalid locale updates atomically', () => {
    const s = setup({ theme: 'light' });

    s.controller.start();

    expect(() =>
      s.controller.update({
        theme: 'dark',
        locale: 'en_US',
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );

    expect(s.controller.environment.theme).toBe('light');
    expect(s.attributes.get('lang')).toBe('en');
  });

  it('rejects invalid theme updates atomically', () => {
    const s = setup();

    s.controller.start();

    expect(() =>
      s.controller.update({
        theme: 'invalid' as never,
        locale: 'hy-AM',
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );

    expect(s.controller.environment.locale).toBe('en');
  });

  it('rejects invalid constructor locale', () => {
    expect(() => setup({ locale: 'en_US' })).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );
  });

  it('rejects invalid constructor theme', () => {
    expect(() => setup({ theme: 'invalid' as never })).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );
  });

  it('rejects invalid update objects', () => {
    const s = setup();

    expect(() => s.controller.update(null as never)).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );
  });

  it('falls back to light without matchMedia', () => {
    const s = setup();

    Object.defineProperty(s.host, 'matchMedia', {
      value: undefined,
    });

    s.controller.start();

    expect(s.attributes.get('data-theme')).toBe('light');
  });

  it('stops and detaches system listeners', () => {
    const s = setup();

    s.controller.start();
    s.controller.stop();

    expect(s.controller.isActive).toBe(false);
    expect(s.listeners.size).toBe(0);
  });

  it('preserves DOM attributes after stop', () => {
    const s = setup({ theme: 'dark' });

    s.controller.start();
    s.controller.stop();

    expect(s.attributes.get('data-theme')).toBe('dark');
  });

  it('does not emit changes after stop', () => {
    const s = setup();

    s.controller.start();
    s.controller.stop();
    s.systemTheme(true);

    expect(s.onChange).toHaveBeenCalledOnce();
    expect(s.attributes.get('data-theme')).toBe('light');
  });

  it('supports restarting after stop', () => {
    const s = setup();

    s.controller.start();
    s.controller.stop();
    s.systemTheme(true);
    s.controller.start();

    expect(s.controller.isActive).toBe(true);
    expect(s.attributes.get('data-theme')).toBe('dark');
    expect(s.listeners.size).toBe(1);
  });

  it('destroys idempotently', () => {
    const s = setup();

    s.controller.start();
    s.controller.destroy();
    s.controller.destroy();

    expect(s.listeners.size).toBe(0);
    expect(s.controller.isActive).toBe(false);

    expect(s.media.removeEventListener).toHaveBeenCalledOnce();
  });

  it('rejects start after destruction', () => {
    const s = setup();

    s.controller.destroy();

    expect(() => s.controller.start()).toThrow(
      expect.objectContaining({
        code: 'DESTROYED',
      }),
    );
  });

  it('rejects updates after destruction', () => {
    const s = setup();

    s.controller.destroy();

    expect(() => s.controller.update({ theme: 'dark' })).toThrow(
      expect.objectContaining({
        code: 'DESTROYED',
      }),
    );
  });

  it('isolates callback exceptions', () => {
    const s = setup();

    const logger = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      s.onChange.mockImplementationOnce(() => {
        throw new Error('Callback failed');
      });

      expect(() => s.controller.start()).not.toThrow();

      expect(logger).toHaveBeenCalledOnce();

      s.controller.update({ theme: 'dark' });

      expect(s.attributes.get('data-theme')).toBe('dark');
      expect(s.onChange).toHaveBeenCalledTimes(2);
    } finally {
      logger.mockRestore();
    }
  });

  it('protects internal state from callback mutation', () => {
    const s = setup();

    s.onChange.mockImplementation((environment) => {
      environment.theme = 'dark';
    });

    s.controller.start();

    expect(s.controller.environment.theme).toBe('light');

    s.controller.update({ theme: 'light' });

    expect(s.onChange).toHaveBeenCalledOnce();
  });

  it('keeps independent controller instances', () => {
    const first = setup({
      theme: 'dark',
      locale: 'hy-AM',
    });

    const second = setup({
      theme: 'light',
      locale: 'ar-SA',
    });

    first.controller.start();
    second.controller.start();

    expect(first.attributes.get('data-theme')).toBe('dark');
    expect(second.attributes.get('data-theme')).toBe('light');

    expect(first.attributes.get('dir')).toBe('ltr');
    expect(second.attributes.get('dir')).toBe('rtl');
  });
});
