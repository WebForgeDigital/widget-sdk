import { WidgetError } from '../types/error';

export function createSessionId(): string {
  const cryptoApi = globalThis.crypto;

  if (!cryptoApi?.getRandomValues) {
    throw new WidgetError('SECURITY_VIOLATION', 'Secure random generation is unavailable.');
  }

  const bytes = new Uint8Array(16);

  cryptoApi.getRandomValues(bytes);

  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}
