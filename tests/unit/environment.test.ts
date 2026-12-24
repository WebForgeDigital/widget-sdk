import { describe, expect, it } from 'vitest';

import {
  DEFAULT_LOCALE,
  normalizeLocale,
  resolveTheme,
  resolveDirection,
  resolveEnvironment,
} from '../../src/environment';

import type { WidgetTheme } from '../../src/types/widget';

describe('normalizeLocale', () => {
  it('uses English by default', () => {
    expect(normalizeLocale()).toBe('en');
    expect(DEFAULT_LOCALE).toBe('en');
  });

  it.each([
    ['hy-am', 'hy-AM'],
    ['ru-ru', 'ru-RU'],
    ['en-us', 'en-US'],
    ['ka-ge', 'ka-GE'],
    ['kk-kz', 'kk-KZ'],
    ['ky-kg', 'ky-KG'],
    ['tg-tj', 'tg-TJ'],
    ['uz-uz', 'uz-UZ'],
    ['es-ar', 'es-AR'],
    ['zh-hant-tw', 'zh-Hant-TW'],
    ['sr-latn-rs', 'sr-Latn-RS'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalizeLocale(input)).toBe(expected);
  });

  it('trims surrounding whitespace', () => {
    expect(normalizeLocale('  hy-AM  ')).toBe('hy-AM');
  });

  it('preserves Unicode locale extensions', () => {
    expect(normalizeLocale('en-US-u-ca-gregory')).toBe('en-US-u-ca-gregory');
  });

  it.each(['', ' ', 'en_US', 'hy--AM', '123', 'en-', 'en-@'])(
    'rejects invalid locale "%s"',
    (locale) => {
      expect(() => normalizeLocale(locale)).toThrow(
        expect.objectContaining({
          code: 'INVALID_OPTIONS',
        }),
      );
    },
  );

  it.each([null, 42, {}, []])('rejects non-string locale %j', (locale) => {
    expect(() => normalizeLocale(locale as unknown as string)).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );
  });
});

describe('resolveTheme', () => {
  it('defaults to light without a system preference', () => {
    expect(resolveTheme()).toBe('light');
  });

  it.each([
    ['light', false, 'light'],
    ['light', true, 'light'],
    ['dark', false, 'dark'],
    ['dark', true, 'dark'],
    ['auto', false, 'light'],
    ['auto', true, 'dark'],
  ] as const)('resolves %s with prefersDark=%s', (theme, prefersDark, expected) => {
    expect(resolveTheme(theme, prefersDark)).toBe(expected);
  });

  it.each(['system', 'blue', '', null, 42])('rejects invalid theme %j', (theme) => {
    expect(() => resolveTheme(theme as WidgetTheme)).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );
  });
});

describe('resolveDirection', () => {
  it.each([
    'hy-AM',
    'ru-RU',
    'en-US',
    'ka-GE',
    'kk-KZ',
    'ky-KG',
    'tg-TJ',
    'uz-UZ',
    'es-AR',
    'zh-CN',
    'ja-JP',
    'ko-KR',
  ])('resolves %s as LTR', (locale) => {
    expect(resolveDirection(locale)).toBe('ltr');
  });

  it.each(['ar-SA', 'he-IL', 'fa-IR', 'ur-PK', 'ps-AF', 'dv-MV', 'yi'])(
    'resolves %s as RTL',
    (locale) => {
      expect(resolveDirection(locale)).toBe('rtl');
    },
  );

  it('respects explicit Arabic script', () => {
    expect(resolveDirection('az-Arab')).toBe('rtl');
  });

  it('respects explicit Latin script', () => {
    expect(resolveDirection('az-Latn')).toBe('ltr');
  });

  it('normalizes locale before resolving direction', () => {
    expect(resolveDirection(' AR-sa ')).toBe('rtl');
  });

  it('rejects invalid locale identifiers', () => {
    expect(() => resolveDirection('en_US')).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );
  });
});

describe('resolveEnvironment', () => {
  it('provides a default environment', () => {
    expect(resolveEnvironment()).toEqual({
      theme: 'light',
      locale: 'en',
      direction: 'ltr',
    });
  });

  it('resolves Armenian environment', () => {
    expect(resolveEnvironment('dark', 'hy-am')).toEqual({
      theme: 'dark',
      locale: 'hy-AM',
      direction: 'ltr',
    });
  });

  it('resolves Russian environment', () => {
    expect(resolveEnvironment('light', 'ru-ru')).toEqual({
      theme: 'light',
      locale: 'ru-RU',
      direction: 'ltr',
    });
  });

  it('resolves RTL with automatic dark theme', () => {
    expect(resolveEnvironment('auto', 'ar-sa', true)).toEqual({
      theme: 'dark',
      locale: 'ar-SA',
      direction: 'rtl',
    });
  });

  it('respects explicit theme over system preference', () => {
    expect(resolveEnvironment('light', 'en-US', true)).toEqual({
      theme: 'light',
      locale: 'en-US',
      direction: 'ltr',
    });
  });

  it('returns independent environment objects', () => {
    const first = resolveEnvironment();
    const second = resolveEnvironment();

    expect(first).toEqual(second);
    expect(first).not.toBe(second);
  });

  it('rejects invalid locale', () => {
    expect(() => resolveEnvironment('auto', 'en_US')).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );
  });

  it('rejects invalid theme', () => {
    expect(() => resolveEnvironment('invalid' as WidgetTheme, 'en')).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );
  });
});
