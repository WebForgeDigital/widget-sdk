import { WidgetError } from '../types/error';

import type { WidgetErrorCode, WidgetErrorSource, WidgetErrorSeverity } from '../types/error';

export interface ErrorContext {
  source: WidgetErrorSource;
  severity: WidgetErrorSeverity;
}

export function normalizeError(
  cause: unknown,
  fallbackCode: WidgetErrorCode,
  fallbackMessage: string,
  context: ErrorContext,
): WidgetError {
  if (cause instanceof WidgetError) {
    return new WidgetError(cause.code, cause.message, {
      source: context.source,
      severity: context.severity,

      ...(cause.remoteCode !== undefined ? { remoteCode: cause.remoteCode } : {}),
    });
  }

  return new WidgetError(fallbackCode, fallbackMessage, {
    source: context.source,
    severity: context.severity,
  });
}

export function createRemoteError(
  code: string,
  message: string,
  severity: WidgetErrorSeverity = 'recoverable',
): WidgetError {
  return new WidgetError('PROTOCOL_ERROR', message, {
    source: 'widget',
    severity,
    remoteCode: code,
  });
}
