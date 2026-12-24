export const MAX_AMOUNT = 1_000_000_000;

export const SUPPORTED_CURRENCIES = Object.freeze(['AMD', 'USD', 'EUR']);

export const AMOUNT_FIELDS = Object.freeze(['revenue', 'fixedCosts', 'variableCosts']);

export const DEFAULT_CONFIG = Object.freeze({
  theme: 'dark',
  locale: 'en',
  currency: 'AMD',
  revenue: 1500000,
  fixedCosts: 350000,
  variableCosts: 600000,
  showBreakdown: true,
});

function assertRecord(value, name) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${name} must be an object`);
  }
}

export function validateAmount(value, name = 'Amount') {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_AMOUNT) {
    throw new RangeError(`${name} must be a finite number between 0 and ${MAX_AMOUNT}`);
  }

  const rounded = Math.round(value * 100) / 100;

  if (rounded !== value) {
    throw new RangeError(`${name} must have at most two decimal places`);
  }

  return value === 0 ? 0 : value;
}

export function toMinorUnits(value, name) {
  return Math.round(validateAmount(value, name) * 100);
}

export function validateCurrency(currency) {
  if (!SUPPORTED_CURRENCIES.includes(currency)) {
    throw new RangeError('Unsupported currency');
  }

  return currency;
}

export function validateTheme(theme) {
  if (!['light', 'dark', 'auto'].includes(theme)) {
    throw new RangeError('Unsupported theme');
  }

  return theme;
}

export function validateLocale(locale) {
  if (typeof locale !== 'string' || locale.trim().length === 0) {
    throw new TypeError('Locale must be a non-empty string');
  }

  const normalized = Intl.getCanonicalLocales(locale.trim())[0];

  if (!normalized) {
    throw new RangeError('Invalid locale');
  }

  return normalized;
}

export function normalizeConfig(input = {}, base = DEFAULT_CONFIG) {
  assertRecord(input, 'Configuration');
  assertRecord(base, 'Base configuration');

  const merged = {
    ...DEFAULT_CONFIG,
    ...base,
    ...input,
  };

  if (typeof merged.showBreakdown !== 'boolean') {
    throw new TypeError('showBreakdown must be a boolean');
  }

  return {
    theme: validateTheme(merged.theme),
    locale: validateLocale(merged.locale),
    currency: validateCurrency(merged.currency),
    revenue: validateAmount(merged.revenue, 'Revenue'),
    fixedCosts: validateAmount(merged.fixedCosts, 'Fixed costs'),
    variableCosts: validateAmount(merged.variableCosts, 'Variable costs'),
    showBreakdown: merged.showBreakdown,
  };
}

export function parseAmount(input) {
  if (typeof input !== 'string') {
    throw new TypeError('Amount input must be a string');
  }

  const normalized = input.trim();

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    throw new RangeError('Invalid monetary input');
  }

  return validateAmount(Number(normalized));
}

export function calculate(input) {
  assertRecord(input, 'Calculator input');

  const currency = validateCurrency(input.currency);

  const revenue = toMinorUnits(input.revenue, 'Revenue');

  const fixedCosts = toMinorUnits(input.fixedCosts, 'Fixed costs');

  const variableCosts = toMinorUnits(input.variableCosts, 'Variable costs');

  const totalCosts = fixedCosts + variableCosts;
  const profit = revenue - totalCosts;

  const margin = revenue === 0 ? null : (profit / revenue) * 100;

  return {
    currency,
    revenue: revenue / 100,
    fixedCosts: fixedCosts / 100,
    variableCosts: variableCosts / 100,
    totalCosts: totalCosts / 100,
    profit: profit / 100,
    margin,
  };
}

export function formatMoney(value, currency = 'AMD', locale = 'en') {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError('Invalid monetary result');
  }

  return new Intl.NumberFormat(validateLocale(locale), {
    style: 'currency',
    currency: validateCurrency(currency),
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatMargin(value, locale = 'en') {
  if (value === null) {
    return '—';
  }

  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError('Invalid profit margin');
  }

  return new Intl.NumberFormat(validateLocale(locale), {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value / 100);
}
