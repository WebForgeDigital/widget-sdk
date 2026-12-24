import type { JsonValue } from '../types/widget';
import type { WidgetErrorSeverity } from '../types/error';

export const PROTOCOL_NAMESPACE = 'webforge:widget';
export const PROTOCOL_VERSION = 1;

export interface ProtocolEnvelope {
  namespace: typeof PROTOCOL_NAMESPACE;
  version: typeof PROTOCOL_VERSION;
  widgetId: string;
  sessionId: string;
}

export type HostMessage = ProtocolEnvelope &
  (
    | {
        type: 'INIT';
        payload: Record<string, JsonValue>;
      }
    | {
        type: 'UPDATE';
        payload: Record<string, JsonValue>;
      }
    | {
        type: 'DESTROY';
        payload: null;
      }
  );

export type WidgetMessage = ProtocolEnvelope &
  (
    | {
        type: 'READY';
        payload: null;
      }
    | {
        type: 'RESIZE';
        payload: {
          width: number;
          height: number;
        };
      }
    | {
        type: 'EVENT';
        payload: {
          name: string;
          data: JsonValue;
        };
      }
    | {
        type: 'ERROR';
        payload: {
          code: string;
          message: string;
          severity?: WidgetErrorSeverity;
        };
      }
  );

export type ProtocolMessage = HostMessage | WidgetMessage;
