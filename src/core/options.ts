import { normalizeLocale, resolveTheme } from '../environment/resolver';
import type { WidgetTheme } from '../types/widget';

import type { WidgetOptions, JsonValue } from '../types/widget';

import { WidgetError } from '../types/error';

import { parseWidgetUrl } from '../security/origin';

import { isWithinPayloadLimit } from '../security/payload';

import { isJsonRecord } from '../security/validation';

import { DEFAULT_HANDSHAKE_TIMEOUT } from './handshake';

export const DEFAULT_MIN_HEIGHT = 100;
export const DEFAULT_MAX_HEIGHT = 10_000;
export const MAX_WIDGET_HEIGHT = 10_000;

export interface NormalizedWidgetOptions {
  readonly id: string;
  readonly url: string;
  readonly container: string | HTMLElement;
  readonly config: Record<string, JsonValue>;
  readonly timeout: number;
  readonly autoResize: boolean;
  readonly minHeight: number;
  readonly maxHeight: number;
  readonly title: string;
}

export function normalizeWidgetOptions(options: WidgetOptions): NormalizedWidgetOptions {
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new WidgetError('INVALID_OPTIONS', 'Widget options must be an object.');
  }

  if (
    typeof options.id !== 'string' ||
    options.id.trim().length === 0 ||
    options.id !== options.id.trim() ||
    options.id.length > 128
  ) {
    throw new WidgetError(
      'INVALID_OPTIONS',
      'Widget ID must contain 1 to 128 characters without surrounding whitespace.',
    );
  }

  if (typeof options.url !== 'string' || options.url.trim().length === 0) {
    throw new WidgetError('INVALID_URL', 'Widget URL must be a non-empty string.');
  }

  const url = parseWidgetUrl(options.url);

  if (
    typeof options.container === 'string'
      ? options.container.trim().length === 0
      : !options.container || typeof options.container !== 'object'
  ) {
    throw new WidgetError('INVALID_CONTAINER', 'Widget container is required.');
  }

  const timeout = options.timeout ?? DEFAULT_HANDSHAKE_TIMEOUT;

  if (!Number.isInteger(timeout) || timeout < 1 || timeout > 120_000) {
    throw new WidgetError('INVALID_OPTIONS', 'Invalid handshake timeout.');
  }

  const minHeight = options.minHeight ?? DEFAULT_MIN_HEIGHT;

  const maxHeight = options.maxHeight ?? DEFAULT_MAX_HEIGHT;

  if (
    !Number.isFinite(minHeight) ||
    !Number.isFinite(maxHeight) ||
    minHeight < 0 ||
    maxHeight < minHeight ||
    maxHeight > MAX_WIDGET_HEIGHT
  ) {
    throw new WidgetError('INVALID_OPTIONS', 'Invalid widget height limits.');
  }

  const autoResize = options.autoResize ?? true;

  if (typeof autoResize !== 'boolean') {
    throw new WidgetError('INVALID_OPTIONS', 'autoResize must be a boolean.');
  }

  const config = options.config === undefined ? {} : options.config;

  if (!isWithinPayloadLimit(config) || !isJsonRecord(config)) {
    throw new WidgetError('INVALID_OPTIONS', 'Widget config must be a valid JSON object.');
  }

  const normalizedConfig = structuredClone(config);

  if (normalizedConfig.theme !== undefined) {
    resolveTheme(normalizedConfig.theme as WidgetTheme);
  }

  if (normalizedConfig.locale !== undefined) {
    normalizedConfig.locale = normalizeLocale(normalizedConfig.locale as string);
  }

  if (!isWithinPayloadLimit(normalizedConfig)) {
    throw new WidgetError('INVALID_OPTIONS', 'Normalized widget config exceeds its limit.');
  }

  if (options.title !== undefined && typeof options.title !== 'string') {
    throw new WidgetError('INVALID_OPTIONS', 'Widget title must be a string.');
  }

  return {
    id: options.id,
    url: url.href,
    container: options.container,
    config: normalizedConfig,
    timeout,
    autoResize,
    minHeight,
    maxHeight,
    title: options.title?.trim() || 'Embedded widget',
  };
}
