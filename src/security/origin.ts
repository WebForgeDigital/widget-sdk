import { WidgetError } from '../types/error';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export function parseWidgetUrl(input: string): URL {
  let url: URL;

  try {
    url = new URL(input);
  } catch {
    throw new WidgetError('INVALID_URL', 'Widget URL must be an absolute URL.');
  }

  const isHttps = url.protocol === 'https:';

  const isLocalHttp = url.protocol === 'http:' && LOCAL_HOSTS.has(url.hostname);

  if (!isHttps && !isLocalHttp) {
    throw new WidgetError('INVALID_URL', 'Widget URL must use HTTPS or local HTTP.');
  }

  if (url.username || url.password) {
    throw new WidgetError('INVALID_URL', 'Widget URL must not contain credentials.');
  }

  return url;
}

export function getWidgetOrigin(input: string): string {
  return parseWidgetUrl(input).origin;
}

export function isTrustedOrigin(actual: string, expected: string): boolean {
  if (
    !actual ||
    !expected ||
    actual === 'null' ||
    expected === 'null' ||
    actual === '*' ||
    expected === '*'
  ) {
    return false;
  }

  return actual === expected;
}
