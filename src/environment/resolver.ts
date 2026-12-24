import type { WidgetTheme } from '../types/widget';
import { WidgetError } from '../types/error';

export type ResolvedTheme = 'light' | 'dark';

export type TextDirection = 'ltr' | 'rtl';

export interface WidgetEnvironment {
  readonly theme: ResolvedTheme;
  readonly locale: string;
  readonly direction: TextDirection;
}

export const DEFAULT_LOCALE = 'en';

const RTL_SCRIPTS = new Set([
  'Arab',
  'Hebr',
  'Thaa',
  'Nkoo',
  'Adlm',
  'Rohg',
  'Syrc',
  'Samr',
  'Mand',
]);

export function normalizeLocale(locale: string = DEFAULT_LOCALE): string {
  if (typeof locale !== 'string' || locale.trim().length === 0) {
    throw new WidgetError('INVALID_OPTIONS', 'Locale must be a non-empty string.');
  }

  try {
    const canonical = Intl.getCanonicalLocales(locale.trim())[0];

    if (!canonical) {
      throw new Error('Missing locale');
    }

    return canonical;
  } catch {
    throw new WidgetError('INVALID_OPTIONS', 'Invalid locale identifier.');
  }
}

export function resolveTheme(theme: WidgetTheme = 'auto', prefersDark = false): ResolvedTheme {
  switch (theme) {
    case 'light':
      return 'light';

    case 'dark':
      return 'dark';

    case 'auto':
      return prefersDark ? 'dark' : 'light';

    default:
      throw new WidgetError('INVALID_OPTIONS', 'Invalid widget theme.');
  }
}

export function resolveDirection(locale: string): TextDirection {
  const normalized = normalizeLocale(locale);

  const script = new Intl.Locale(normalized).maximize().script;

  return script && RTL_SCRIPTS.has(script) ? 'rtl' : 'ltr';
}

export function resolveEnvironment(
  theme: WidgetTheme = 'auto',
  locale: string = DEFAULT_LOCALE,
  prefersDark = false,
): WidgetEnvironment {
  const normalized = normalizeLocale(locale);

  return {
    theme: resolveTheme(theme, prefersDark),
    locale: normalized,
    direction: resolveDirection(normalized),
  };
}
