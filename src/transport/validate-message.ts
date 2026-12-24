import { PROTOCOL_NAMESPACE, PROTOCOL_VERSION } from './protocol';

import type { HostMessage, WidgetMessage } from './protocol';

import {
  isRecord,
  isNonEmptyString,
  isValidDimension,
  isJsonValue,
  isJsonRecord,
} from '../security/validation';

function hasValidEnvelope(value: unknown): value is Record<string, unknown> {
  return (
    isRecord(value) &&
    value.namespace === PROTOCOL_NAMESPACE &&
    value.version === PROTOCOL_VERSION &&
    isNonEmptyString(value.widgetId) &&
    isNonEmptyString(value.sessionId)
  );
}

export function isHostMessage(value: unknown): value is HostMessage {
  if (!hasValidEnvelope(value)) {
    return false;
  }

  switch (value.type) {
    case 'INIT':
    case 'UPDATE':
      return isJsonRecord(value.payload);

    case 'DESTROY':
      return value.payload === null;

    default:
      return false;
  }
}

export function isWidgetMessage(value: unknown): value is WidgetMessage {
  if (!hasValidEnvelope(value)) {
    return false;
  }

  const payload = value.payload;

  switch (value.type) {
    case 'READY':
      return payload === null;

    case 'RESIZE':
      return (
        isRecord(payload) && isValidDimension(payload.width) && isValidDimension(payload.height)
      );

    case 'EVENT':
      return isRecord(payload) && isNonEmptyString(payload.name) && isJsonValue(payload.data);

    case 'ERROR':
      return (
        isRecord(payload) &&
        isNonEmptyString(payload.code) &&
        typeof payload.message === 'string' &&
        (!Object.prototype.hasOwnProperty.call(payload, 'severity') ||
          payload.severity === 'recoverable' ||
          payload.severity === 'fatal')
      );

    default:
      return false;
  }
}
