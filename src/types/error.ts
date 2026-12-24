export type WidgetErrorCode =
  | 'INVALID_OPTIONS'
  | 'INVALID_URL'
  | 'INVALID_CONTAINER'
  | 'DUPLICATE_INSTANCE'
  | 'INVALID_STATE'
  | 'LOAD_FAILED'
  | 'HANDSHAKE_TIMEOUT'
  | 'PROTOCOL_ERROR'
  | 'SECURITY_VIOLATION'
  | 'DESTROYED';

export type WidgetErrorSource = 'host' | 'widget' | 'transport' | 'security' | 'lifecycle';

export type WidgetErrorSeverity = 'recoverable' | 'fatal';

export interface WidgetErrorOptions {
  source?: WidgetErrorSource;
  severity?: WidgetErrorSeverity;
  remoteCode?: string;
}

export class WidgetError extends Error {
  readonly code: WidgetErrorCode;

  readonly source: WidgetErrorSource;

  readonly severity: WidgetErrorSeverity;

  readonly remoteCode: string | undefined;

  constructor(code: WidgetErrorCode, message: string, options: WidgetErrorOptions = {}) {
    super(message);

    this.name = 'WidgetError';

    this.code = code;

    this.source = options.source ?? 'host';

    this.severity = options.severity ?? 'recoverable';

    this.remoteCode = options.remoteCode;
  }

  get fatal(): boolean {
    return this.severity === 'fatal';
  }
}
