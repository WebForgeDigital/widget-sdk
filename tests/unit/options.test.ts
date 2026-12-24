import { describe, expect, it } from 'vitest';

import { normalizeWidgetOptions } from '../../src/core/options';

import type { WidgetOptions } from '../../src/types/widget';

const BASE: WidgetOptions = {
  id: 'booking',
  url: 'https://widget.example.com/embed',
  container: '#widget-container',
};

describe('normalizeWidgetOptions', () => {
  it('accepts minimal options', () => {
    const options = normalizeWidgetOptions(BASE);

    expect(options.id).toBe('booking');
    expect(options.url).toBe(BASE.url);
    expect(options.container).toBe('#widget-container');
  });

  it('applies default settings', () => {
    const options = normalizeWidgetOptions(BASE);

    expect(options.timeout).toBe(10_000);
    expect(options.autoResize).toBe(true);
    expect(options.minHeight).toBe(100);
    expect(options.maxHeight).toBe(10_000);
    expect(options.title).toBe('Embedded widget');
    expect(options.config).toEqual({});
  });

  it('preserves custom settings', () => {
    const options = normalizeWidgetOptions({
      ...BASE,
      timeout: 5000,
      autoResize: false,
      minHeight: 200,
      maxHeight: 800,
      title: 'Booking widget',
    });

    expect(options.timeout).toBe(5000);
    expect(options.autoResize).toBe(false);
    expect(options.minHeight).toBe(200);
    expect(options.maxHeight).toBe(800);
    expect(options.title).toBe('Booking widget');
  });

  it.each(['', ' ', ' booking', 'booking ', 'x'.repeat(129)])(
    'rejects invalid widget IDs',
    (id) => {
      expect(() =>
        normalizeWidgetOptions({
          ...BASE,
          id,
        }),
      ).toThrow(
        expect.objectContaining({
          code: 'INVALID_OPTIONS',
        }),
      );
    },
  );

  it('accepts the maximum ID length', () => {
    const id = 'x'.repeat(128);

    expect(
      normalizeWidgetOptions({
        ...BASE,
        id,
      }).id,
    ).toBe(id);
  });

  it.each(['', 'javascript:alert(1)', 'http://example.com', '/relative'])(
    'rejects invalid URLs',
    (url) => {
      expect(() =>
        normalizeWidgetOptions({
          ...BASE,
          url,
        }),
      ).toThrow(
        expect.objectContaining({
          code: 'INVALID_URL',
        }),
      );
    },
  );

  it('accepts localhost development URLs', () => {
    expect(
      normalizeWidgetOptions({
        ...BASE,
        url: 'http://localhost:3000/embed',
      }).url,
    ).toBe('http://localhost:3000/embed');
  });

  it.each(['', ' '])('rejects empty containers', (container) => {
    expect(() =>
      normalizeWidgetOptions({
        ...BASE,
        container,
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_CONTAINER',
      }),
    );
  });

  it.each([0, -1, Infinity, NaN, 0.5, 120_001])('rejects invalid timeouts', (timeout) => {
    expect(() =>
      normalizeWidgetOptions({
        ...BASE,
        timeout,
      }),
    ).toThrow();
  });

  it.each([
    { minHeight: -1 },
    { minHeight: NaN },
    { maxHeight: Infinity },
    { maxHeight: 10_001 },
    { minHeight: 500, maxHeight: 400 },
  ])('rejects invalid height limits', (limits) => {
    expect(() =>
      normalizeWidgetOptions({
        ...BASE,
        ...limits,
      }),
    ).toThrow();
  });

  it('supports zero minimum height', () => {
    expect(
      normalizeWidgetOptions({
        ...BASE,
        minHeight: 0,
      }).minHeight,
    ).toBe(0);
  });

  it('supports fixed height limits', () => {
    const options = normalizeWidgetOptions({
      ...BASE,
      minHeight: 400,
      maxHeight: 400,
    });

    expect(options.minHeight).toBe(400);
    expect(options.maxHeight).toBe(400);
  });

  it.each(['light', 'dark', 'auto'] as const)('accepts theme %s', (theme) => {
    expect(
      normalizeWidgetOptions({
        ...BASE,
        config: { theme },
      }).config.theme,
    ).toBe(theme);
  });

  it('rejects invalid themes', () => {
    expect(() =>
      normalizeWidgetOptions({
        ...BASE,
        config: {
          theme: 'invalid',
        } as unknown as WidgetOptions['config'],
      } as WidgetOptions),
    ).toThrow();
  });

  it('accepts locale configuration', () => {
    expect(
      normalizeWidgetOptions({
        ...BASE,
        config: { locale: 'hy-AM' },
      }).config.locale,
    ).toBe('hy-AM');
  });

  it('rejects empty locales', () => {
    expect(() =>
      normalizeWidgetOptions({
        ...BASE,
        config: { locale: ' ' },
      }),
    ).toThrow();
  });

  it('preserves custom JSON configuration', () => {
    const config = {
      businessId: '123',
      enabled: true,
      items: [1, 2, 3],
      nested: {
        currency: 'AMD',
      },
    };

    expect(
      normalizeWidgetOptions({
        ...BASE,
        config,
      }).config,
    ).toEqual(config);
  });

  it('creates an independent configuration copy', () => {
    const config = {
      nested: {
        value: 1,
      },
    };

    const options = normalizeWidgetOptions({
      ...BASE,
      config,
    });

    config.nested.value = 2;

    expect(options.config.nested).toEqual({
      value: 1,
    });
  });

  it('rejects oversized configuration', () => {
    expect(() =>
      normalizeWidgetOptions({
        ...BASE,
        config: {
          text: 'x'.repeat(70_000),
        },
      }),
    ).toThrow();
  });

  it('rejects cyclic configuration', () => {
    const config: Record<string, unknown> = {};

    config.self = config;

    expect(() =>
      normalizeWidgetOptions({
        ...BASE,
        config,
      } as WidgetOptions),
    ).toThrow();
  });

  it('rejects undefined configuration values', () => {
    expect(() =>
      normalizeWidgetOptions({
        ...BASE,
        config: {
          custom: undefined,
        },
      }),
    ).toThrow();
  });

  it('rejects prototype pollution keys', () => {
    expect(() =>
      normalizeWidgetOptions({
        ...BASE,
        config: JSON.parse('{"__proto__":{"polluted":true}}'),
      }),
    ).toThrow();
  });

  it('trims widget titles', () => {
    expect(
      normalizeWidgetOptions({
        ...BASE,
        title: '  Booking  ',
      }).title,
    ).toBe('Booking');
  });

  it('uses a fallback for empty titles', () => {
    expect(
      normalizeWidgetOptions({
        ...BASE,
        title: ' ',
      }).title,
    ).toBe('Embedded widget');
  });

  it('does not mutate input options', () => {
    const input = Object.freeze({
      ...BASE,
    });

    normalizeWidgetOptions(input);

    expect(input).toEqual(BASE);
  });
});

describe('environment configuration hardening', () => {
  it.each([
    ['hy-am', 'hy-AM'],
    ['ru-ru', 'ru-RU'],
    ['en-us', 'en-US'],
    ['ar-sa', 'ar-SA'],
    ['  hy-AM  ', 'hy-AM'],
    ['zh-hant-tw', 'zh-Hant-TW'],
  ])('normalizes locale %s to %s', (locale, expected) => {
    const options = normalizeWidgetOptions({
      ...BASE,
      config: { locale },
    });

    expect(options.config.locale).toBe(expected);
  });

  it.each(['en_US', 'hy--AM', '123', 'en-', 'en-@'])('rejects malformed locale %s', (locale) => {
    expect(() =>
      normalizeWidgetOptions({
        ...BASE,
        config: { locale },
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );
  });

  it.each([null, 42, true, [], {}])('rejects non-string locale %j', (locale) => {
    expect(() =>
      normalizeWidgetOptions({
        ...BASE,
        config: {
          locale: locale as unknown as string,
        },
      }),
    ).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );
  });

  it('does not mutate original locale configuration', () => {
    const config = {
      locale: 'hy-am',
    };

    const normalized = normalizeWidgetOptions({
      ...BASE,
      config,
    });

    expect(config.locale).toBe('hy-am');
    expect(normalized.config.locale).toBe('hy-AM');
  });

  it('does not inject default environment fields', () => {
    const options = normalizeWidgetOptions(BASE);

    expect(options.config).toEqual({});
  });

  it('preserves unrelated configuration fields', () => {
    const options = normalizeWidgetOptions({
      ...BASE,
      config: {
        theme: 'dark',
        locale: 'hy-am',
        currency: 'AMD',
        businessId: '123',
      },
    });

    expect(options.config).toEqual({
      theme: 'dark',
      locale: 'hy-AM',
      currency: 'AMD',
      businessId: '123',
    });
  });
});
