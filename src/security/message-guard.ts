import type { WidgetMessage } from '../transport/protocol';
import { isWidgetMessage } from '../transport/validate-message';
import { isTrustedOrigin } from './origin';
import { isWithinPayloadLimit } from './payload';

export interface MessageGuardOptions {
  origin: string;
  source: Window;
  widgetId: string;
  sessionId: string;
}

export function validateIncomingMessage(
  event: MessageEvent<unknown>,
  options: MessageGuardOptions,
): WidgetMessage | null {
  if (!isTrustedOrigin(event.origin, options.origin)) {
    return null;
  }

  if (event.source !== options.source) {
    return null;
  }

  if (!isWithinPayloadLimit(event.data)) {
    return null;
  }

  if (!isWidgetMessage(event.data)) {
    return null;
  }

  if (event.data.widgetId !== options.widgetId || event.data.sessionId !== options.sessionId) {
    return null;
  }

  return event.data;
}
