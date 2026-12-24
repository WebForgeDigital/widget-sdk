import { describe, expect, it } from 'vitest';

import {
  MAX_AMOUNT,
  DEFAULT_CONFIG,
  SUPPORTED_CURRENCIES,
  AMOUNT_FIELDS,
  validateAmount,
  toMinorUnits,
  validateCurrency,
  validateTheme,
  validateLocale,
  normalizeConfig,
  parseAmount,
  calculate,
  formatMoney,
  formatMargin,
} from '../../examples/business-calculator/widget/calculator.js';

describe('Business Calculator: monetary validation', () => {
  it.each([0, 0.01, 0.1, 0.29, 1, 123.45, 999999999.99, MAX_AMOUNT])(
    'accepts valid amount %s',
    (value) => {
      expect(validateAmount(value)).toBe(value);
    },
  );

  it.each([
    -1,
    -0.01,
    NaN,
    Infinity,
    -Infinity,
    MAX_AMOUNT + 0.01,
    0.001,
    1.234,
    '100',
    null,
    undefined,
    true,
    {},
    [],
  ])('rejects invalid amount %s', (value) => {
    expect(() => validateAmount(value)).toThrow();
  });

  it('normalizes negative zero', () => {
    expect(Object.is(validateAmount(-0), 0)).toBe(true);
  });

  it('converts decimal amounts into integer hundredths', () => {
    expect(toMinorUnits(0.29)).toBe(29);
    expect(toMinorUnits(123.45)).toBe(12345);
    expect(toMinorUnits(MAX_AMOUNT)).toBe(100000000000);
  });

  it('rejects invalid minor unit inputs', () => {
    expect(() => toMinorUnits(1.001)).toThrow();
  });
});

describe('Business Calculator: input parsing', () => {
  it.each([
    ['0', 0],
    ['100', 100],
    ['0.01', 0.01],
    ['123.45', 123.45],
    [' 250.50 ', 250.5],
    ['00012', 12],
    ['1000000000', MAX_AMOUNT],
  ])('parses %s', (input, expected) => {
    expect(parseAmount(input)).toBe(expected);
  });

  it.each([
    '',
    ' ',
    '-1',
    '+1',
    '1e3',
    '0x10',
    '1,000',
    '12,50',
    '1.234',
    '1.',
    '.5',
    'NaN',
    'Infinity',
    '1000000001',
    '100 AMD',
    '<script>',
  ])('rejects malformed input %s', (input) => {
    expect(() => parseAmount(input)).toThrow();
  });

  it('rejects non-string input', () => {
    expect(() => parseAmount(100)).toThrow();
  });
});

describe('Business Calculator: configuration', () => {
  it('provides immutable defaults', () => {
    expect(Object.isFrozen(DEFAULT_CONFIG)).toBe(true);
    expect(Object.isFrozen(SUPPORTED_CURRENCIES)).toBe(true);
    expect(Object.isFrozen(AMOUNT_FIELDS)).toBe(true);
  });

  it('returns the default configuration', () => {
    expect(normalizeConfig()).toEqual(DEFAULT_CONFIG);
  });

  it('returns independent configuration objects', () => {
    const first = normalizeConfig();
    const second = normalizeConfig();

    first.revenue = 100;

    expect(second.revenue).toBe(DEFAULT_CONFIG.revenue);
    expect(first).not.toBe(second);
  });

  it('supports partial configuration', () => {
    expect(normalizeConfig({ currency: 'USD' })).toEqual({
      ...DEFAULT_CONFIG,
      currency: 'USD',
    });
  });

  it('merges configuration with an existing base', () => {
    const base = normalizeConfig({
      revenue: 500000,
      currency: 'EUR',
    });

    const updated = normalizeConfig(
      {
        theme: 'light',
      },
      base,
    );

    expect(updated.revenue).toBe(500000);
    expect(updated.currency).toBe('EUR');
    expect(updated.theme).toBe('light');
  });

  it('does not mutate the supplied base', () => {
    const base = normalizeConfig();
    const snapshot = { ...base };

    normalizeConfig({ revenue: 10 }, base);

    expect(base).toEqual(snapshot);
  });

  it('ignores unknown configuration fields', () => {
    expect(
      normalizeConfig({
        unknownField: 'ignored',
      }),
    ).toEqual(DEFAULT_CONFIG);
  });

  it.each(['AMD', 'USD', 'EUR'])('supports currency %s', (currency) => {
    expect(validateCurrency(currency)).toBe(currency);
  });

  it.each(['GBP', 'BTC', 'amd', '', null, 100])('rejects unsupported currency %s', (currency) => {
    expect(() => validateCurrency(currency)).toThrow();
  });

  it.each(['light', 'dark', 'auto'])('supports theme %s', (theme) => {
    expect(validateTheme(theme)).toBe(theme);
  });

  it.each(['invalid', '', null, true])('rejects invalid theme %s', (theme) => {
    expect(() => validateTheme(theme)).toThrow();
  });

  it.each([
    ['en', 'en'],
    ['hy-am', 'hy-AM'],
    ['ru-ru', 'ru-RU'],
    [' en-us ', 'en-US'],
  ])('canonicalizes locale %s', (input, expected) => {
    expect(validateLocale(input)).toBe(expected);
  });

  it.each(['', ' ', 'invalid_locale', null, 123])('rejects invalid locale %s', (locale) => {
    expect(() => validateLocale(locale)).toThrow();
  });

  it('supports disabling the breakdown', () => {
    expect(
      normalizeConfig({
        showBreakdown: false,
      }).showBreakdown,
    ).toBe(false);
  });

  it.each(['true', 1, null, undefined])('rejects invalid breakdown setting %s', (showBreakdown) => {
    expect(() => normalizeConfig({ showBreakdown })).toThrow();
  });

  it.each([null, [], 123, 'config'])('rejects invalid configuration %s', (input) => {
    expect(() => normalizeConfig(input)).toThrow();
  });

  it('rejects invalid base configuration', () => {
    expect(() => normalizeConfig({}, null)).toThrow();
  });

  it.each(AMOUNT_FIELDS)('validates monetary field %s', (field) => {
    expect(() => normalizeConfig({ [field]: -1 })).toThrow();
  });
});

describe('Business Calculator: calculations', () => {
  it('calculates default business results', () => {
    const result = calculate(DEFAULT_CONFIG);

    expect(result).toEqual({
      currency: 'AMD',
      revenue: 1500000,
      fixedCosts: 350000,
      variableCosts: 600000,
      totalCosts: 950000,
      profit: 550000,
      margin: expect.closeTo(36.6666666667, 8),
    });
  });

  it('handles zero revenue', () => {
    const result = calculate({
      ...DEFAULT_CONFIG,
      revenue: 0,
    });

    expect(result.profit).toBe(-950000);
    expect(result.margin).toBeNull();
  });

  it('handles zero revenue and zero costs', () => {
    const result = calculate({
      currency: 'AMD',
      revenue: 0,
      fixedCosts: 0,
      variableCosts: 0,
    });

    expect(result.totalCosts).toBe(0);
    expect(result.profit).toBe(0);
    expect(result.margin).toBeNull();
  });

  it('handles break-even results', () => {
    const result = calculate({
      currency: 'USD',
      revenue: 100,
      fixedCosts: 40,
      variableCosts: 60,
    });

    expect(result.profit).toBe(0);
    expect(result.margin).toBe(0);
  });

  it('handles negative operating results', () => {
    const result = calculate({
      ...DEFAULT_CONFIG,
      revenue: 100000,
    });

    expect(result.profit).toBe(-850000);
    expect(result.margin).toBe(-850);
  });

  it('handles zero costs', () => {
    const result = calculate({
      currency: 'EUR',
      revenue: 1000,
      fixedCosts: 0,
      variableCosts: 0,
    });

    expect(result.profit).toBe(1000);
    expect(result.margin).toBe(100);
  });

  it('avoids floating-point addition errors', () => {
    const result = calculate({
      currency: 'USD',
      revenue: 0.3,
      fixedCosts: 0.1,
      variableCosts: 0.2,
    });

    expect(result.totalCosts).toBe(0.3);
    expect(result.profit).toBe(0);
  });

  it('preserves decimal profit precision', () => {
    const result = calculate({
      currency: 'USD',
      revenue: 0.3,
      fixedCosts: 0.1,
      variableCosts: 0.1,
    });

    expect(result.profit).toBe(0.1);
    expect(result.margin).toBeCloseTo(33.333333, 5);
  });

  it('supports maximum monetary amounts', () => {
    const result = calculate({
      currency: 'AMD',
      revenue: MAX_AMOUNT,
      fixedCosts: MAX_AMOUNT,
      variableCosts: MAX_AMOUNT,
    });

    expect(result.totalCosts).toBe(2000000000);
    expect(result.profit).toBe(-MAX_AMOUNT);
    expect(result.margin).toBe(-100);
  });

  it('supports the maximum negative operating result', () => {
    const result = calculate({
      currency: 'AMD',
      revenue: 0,
      fixedCosts: MAX_AMOUNT,
      variableCosts: MAX_AMOUNT,
    });

    expect(result.profit).toBe(-2000000000);
    expect(result.margin).toBeNull();
  });

  it('produces finite margins for minimum positive revenue', () => {
    const result = calculate({
      currency: 'USD',
      revenue: 0.01,
      fixedCosts: MAX_AMOUNT,
      variableCosts: MAX_AMOUNT,
    });

    expect(Number.isFinite(result.margin)).toBe(true);
    expect(result.margin).toBeLessThan(0);
  });

  it('does not convert values when currency changes', () => {
    const amd = calculate(DEFAULT_CONFIG);

    const usd = calculate({
      ...DEFAULT_CONFIG,
      currency: 'USD',
    });

    expect(usd).toEqual({
      ...amd,
      currency: 'USD',
    });
  });

  it('does not mutate calculator input', () => {
    const input = Object.freeze({
      ...DEFAULT_CONFIG,
    });

    expect(() => calculate(input)).not.toThrow();
    expect(input).toEqual(DEFAULT_CONFIG);
  });

  it('produces independent result objects', () => {
    const first = calculate(DEFAULT_CONFIG);
    const second = calculate(DEFAULT_CONFIG);

    expect(first).toEqual(second);
    expect(first).not.toBe(second);
  });

  it.each(AMOUNT_FIELDS)('rejects invalid calculation field %s', (field) => {
    expect(() =>
      calculate({
        ...DEFAULT_CONFIG,
        [field]: NaN,
      }),
    ).toThrow();
  });

  it('rejects missing monetary fields', () => {
    expect(() =>
      calculate({
        currency: 'AMD',
      }),
    ).toThrow();
  });

  it('rejects unsupported calculation currency', () => {
    expect(() =>
      calculate({
        ...DEFAULT_CONFIG,
        currency: 'BTC',
      }),
    ).toThrow();
  });
});

describe('Business Calculator: localization', () => {
  const combinations = ['en', 'hy-AM', 'ru'].flatMap((locale) =>
    SUPPORTED_CURRENCIES.map((currency) => [locale, currency]),
  );

  it.each(combinations)('formats money for %s / %s', (locale, currency) => {
    const expected = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(550000.25);

    expect(formatMoney(550000.25, currency, locale)).toBe(expected);
  });

  it('formats negative monetary results', () => {
    expect(formatMoney(-100, 'USD', 'en')).toBe('-$100');
  });

  it('formats zero monetary results', () => {
    expect(formatMoney(0, 'USD', 'en')).toBe('$0');
  });

  it.each([NaN, Infinity, -Infinity, '100', null])(
    'rejects invalid monetary result %s',
    (value) => {
      expect(() => formatMoney(value)).toThrow();
    },
  );

  it('rejects unsupported formatting currency', () => {
    expect(() => formatMoney(100, 'BTC')).toThrow();
  });

  it.each(['en', 'hy-AM', 'ru'])('formats margin for %s', (locale) => {
    const expected = new Intl.NumberFormat(locale, {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(0.3666666667);

    expect(formatMargin(36.66666667, locale)).toBe(expected);
  });

  it('formats undefined margin as a dash', () => {
    expect(formatMargin(null)).toBe('—');
  });

  it('formats zero margin', () => {
    expect(formatMargin(0, 'en')).toBe('0.0%');
  });

  it('formats negative margin', () => {
    expect(formatMargin(-25, 'en')).toBe('-25.0%');
  });

  it.each([NaN, Infinity, -Infinity, '10', undefined])('rejects invalid margin %s', (value) => {
    expect(() => formatMargin(value)).toThrow();
  });
});
