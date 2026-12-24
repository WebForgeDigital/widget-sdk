import { EnvironmentController } from '../environment/controller';
import { normalizeLocale, resolveTheme } from '../environment/resolver';
import type { EnvironmentUpdate } from '../environment/controller';
import type { WidgetEnvironment } from '../environment/resolver';
import type { WidgetTheme } from '../types/widget';
import { WidgetResizeObserver } from '../resize/observer';
import { PROTOCOL_NAMESPACE, PROTOCOL_VERSION } from '../transport/protocol';

import type { HostMessage, WidgetMessage } from '../transport/protocol';

import { isHostMessage, isWidgetMessage } from '../transport/validate-message';

import { getWidgetOrigin, isTrustedOrigin } from '../security/origin';

import { isWithinPayloadLimit } from '../security/payload';

import { WidgetError } from '../types/error';
import type { WidgetErrorSeverity } from '../types/error';

import type { JsonValue } from '../types/widget';

export type BridgeState = 'idle' | 'waiting' | 'ready' | 'destroyed';

export type BridgeConfig = Record<string, JsonValue>;

export interface WidgetBridgeOptions {
  syncEnvironment?: boolean;

  onEnvironmentChange?: (environment: WidgetEnvironment) => void;

  resizeElement?: HTMLElement;
  parentOrigin: string;

  onInit?: (config: BridgeConfig) => void;

  onUpdate?: (config: BridgeConfig) => void;

  onDestroy?: () => void;
}

type OutgoingMessage<T = WidgetMessage> = T extends WidgetMessage
  ? Pick<T, 'type' | 'payload'>
  : never;

interface BridgeSession {
  widgetId: string;
  sessionId: string;
}

export class WidgetBridge {
  private environmentController: EnvironmentController | undefined;

  private resizeObserver: WidgetResizeObserver | undefined;
  private current: BridgeState = 'idle';

  private session: BridgeSession | undefined;

  private configuration: BridgeConfig = {};

  private options: WidgetBridgeOptions;

  private readonly host: Window;

  private readonly parent: Window;

  constructor(options: WidgetBridgeOptions, windowRef: Window = window) {
    if (getWidgetOrigin(options.parentOrigin) !== options.parentOrigin) {
      throw new WidgetError('INVALID_URL', 'Parent origin must be an exact origin.');
    }

    if (windowRef.parent === windowRef) {
      throw new WidgetError('INVALID_STATE', 'Widget bridge must run inside an iframe.');
    }

    if (windowRef.location.origin === options.parentOrigin) {
      throw new WidgetError(
        'SECURITY_VIOLATION',
        'Widget bridge requires a separate parent origin.',
      );
    }

    if (options.syncEnvironment !== undefined && typeof options.syncEnvironment !== 'boolean') {
      throw new WidgetError('INVALID_OPTIONS', 'syncEnvironment must be a boolean.');
    }

    if (
      options.onEnvironmentChange !== undefined &&
      typeof options.onEnvironmentChange !== 'function'
    ) {
      throw new WidgetError('INVALID_OPTIONS', 'Environment callback must be a function.');
    }

    this.options = { ...options };
    this.host = windowRef;
    this.parent = windowRef.parent;
  }

  get state(): BridgeState {
    return this.current;
  }

  get isReady(): boolean {
    return this.current === 'ready';
  }

  get config(): BridgeConfig {
    return structuredClone(this.configuration);
  }

  start(): void {
    if (this.current === 'destroyed') {
      throw new WidgetError('DESTROYED', 'Widget bridge has been destroyed.');
    }

    if (this.current !== 'idle') {
      return;
    }

    this.current = 'waiting';

    this.host.addEventListener('message', this.handleMessage);
  }

  resize(width: number, height: number): void {
    this.send({
      type: 'RESIZE',
      payload: { width, height },
    });
  }

  emit(name: string, data: JsonValue): void {
    this.send({
      type: 'EVENT',
      payload: { name, data },
    });
  }

  reportError(code: string, message: string, severity: WidgetErrorSeverity = 'recoverable'): void {
    this.send({
      type: 'ERROR',
      payload: {
        code,
        message,
        severity,
      },
    });

    if (severity === 'fatal') {
      this.destroy();
    }
  }

  private reportFatalError(code: string, message: string): void {
    try {
      if (this.session) {
        this.post({
          type: 'ERROR',
          payload: {
            code,
            message,
            severity: 'fatal',
          },
        });
      }
    } catch {
      // Fatal notification is best-effort.
    } finally {
      this.destroy();
    }
  }

  destroy(): void {
    if (this.current === 'destroyed') {
      return;
    }

    this.current = 'destroyed';

    const onDestroy = this.options.onDestroy;

    this.options = {
      parentOrigin: this.options.parentOrigin,
    };

    this.environmentController?.destroy();
    this.environmentController = undefined;

    this.resizeObserver?.destroy();
    this.resizeObserver = undefined;

    this.host.removeEventListener('message', this.handleMessage);

    this.session = undefined;
    this.configuration = {};

    try {
      onDestroy?.();
    } catch (error) {
      console.error('[WebForge Widget SDK] Destroy callback failed:', error);
    }
  }

  private handleMessage = (event: MessageEvent<unknown>): void => {
    if (this.current === 'idle' || this.current === 'destroyed') {
      return;
    }

    if (!isTrustedOrigin(event.origin, this.options.parentOrigin) || event.source !== this.parent) {
      return;
    }

    if (!isWithinPayloadLimit(event.data) || !isHostMessage(event.data)) {
      return;
    }

    const message = event.data;

    if (this.current === 'waiting') {
      if (message.type === 'INIT') {
        this.initialize(message);
      }

      return;
    }

    if (
      !this.session ||
      message.widgetId !== this.session.widgetId ||
      message.sessionId !== this.session.sessionId
    ) {
      return;
    }

    switch (message.type) {
      case 'UPDATE':
        this.applyUpdate(message.payload);
        break;

      case 'DESTROY':
        this.destroy();
        break;

      case 'INIT':
        break;
    }
  };

  private initialize(message: Extract<HostMessage, { type: 'INIT' }>): void {
    this.session = {
      widgetId: message.widgetId,
      sessionId: message.sessionId,
    };

    try {
      const config = structuredClone(message.payload);

      const environmentOptions = this.getEnvironmentOptions(config);

      if (environmentOptions.locale !== undefined) {
        config.locale = environmentOptions.locale;
      }

      if (!isWithinPayloadLimit(config)) {
        throw new WidgetError('INVALID_OPTIONS', 'Normalized configuration exceeds its limit.');
      }

      this.configuration = config;

      this.startEnvironmentController();

      if (this.state !== 'waiting') {
        return;
      }

      this.options.onInit?.(this.config);

      if (this.state !== 'waiting') {
        return;
      }

      this.current = 'ready';

      this.startResizeObserver();

      this.send({
        type: 'READY',
        payload: null,
      });
    } catch {
      this.reportFatalError('INIT_FAILED', 'Widget initialization failed.');
    }
  }

  private getEnvironmentOptions(config: BridgeConfig): EnvironmentUpdate {
    const options: EnvironmentUpdate = {};

    if (config.theme !== undefined) {
      resolveTheme(config.theme as WidgetTheme);
      options.theme = config.theme as WidgetTheme;
    }

    if (config.locale !== undefined) {
      options.locale = normalizeLocale(config.locale as string);
    }

    return options;
  }

  private startEnvironmentController(): void {
    if (!this.options.syncEnvironment) {
      return;
    }

    const controller = new EnvironmentController(
      {
        ...this.getEnvironmentOptions(this.configuration),

        onChange: (environment) => {
          this.options.onEnvironmentChange?.(environment);
        },
      },
      this.host.document,
    );

    this.environmentController = controller;

    controller.start();
  }

  private startResizeObserver(): void {
    const element = this.options.resizeElement;

    if (element === undefined) {
      return;
    }

    if (element.ownerDocument !== this.host.document) {
      throw new WidgetError(
        'INVALID_CONTAINER',
        'Resize element must belong to the widget document.',
      );
    }

    const observer = new WidgetResizeObserver({
      element,
      onResize: ({ width, height }) => {
        if (this.isReady) {
          this.resize(width, height);
        }
      },
    });

    this.resizeObserver = observer;
    observer.start();
  }

  private applyUpdate(config: BridgeConfig): void {
    const next = {
      ...this.configuration,
      ...structuredClone(config),
    };

    if (!isWithinPayloadLimit(next)) {
      this.reportError('CONFIG_LIMIT', 'Widget configuration exceeds its limit.');

      return;
    }

    let environmentOptions: EnvironmentUpdate | undefined;

    try {
      environmentOptions = this.getEnvironmentOptions(next);

      if (environmentOptions.locale !== undefined) {
        next.locale = environmentOptions.locale;
      }
    } catch {
      this.reportError('INVALID_ENVIRONMENT', 'Invalid widget environment configuration.');

      return;
    }

    if (!isWithinPayloadLimit(next)) {
      this.reportError('CONFIG_LIMIT', 'Normalized configuration exceeds its limit.');

      return;
    }

    const previous = this.configuration;

    this.configuration = next;

    try {
      this.environmentController?.update(environmentOptions);
    } catch {
      if (this.isReady) {
        this.configuration = previous;

        this.reportFatalError('ENVIRONMENT_UPDATE_FAILED', 'Widget environment update failed.');
      }

      return;
    }

    if (!this.isReady) {
      return;
    }

    try {
      this.options.onUpdate?.(this.config);
    } catch {
      if (this.isReady) {
        this.reportError('UPDATE_FAILED', 'Widget configuration update failed.');
      }
    }
  }

  private send(message: OutgoingMessage): void {
    if (this.current === 'destroyed') {
      throw new WidgetError('DESTROYED', 'Widget bridge has been destroyed.');
    }

    if (!this.isReady) {
      throw new WidgetError('INVALID_STATE', 'Widget bridge is not ready.');
    }

    this.post(message);
  }

  private post(message: OutgoingMessage): void {
    if (!this.session) {
      throw new WidgetError('INVALID_STATE', 'Widget session is not initialized.');
    }

    const envelope = {
      namespace: PROTOCOL_NAMESPACE,
      version: PROTOCOL_VERSION,
      widgetId: this.session.widgetId,
      sessionId: this.session.sessionId,
      ...message,
    };

    if (!isWithinPayloadLimit(envelope) || !isWidgetMessage(envelope)) {
      throw new WidgetError('PROTOCOL_ERROR', 'Invalid outgoing widget message.');
    }

    this.parent.postMessage(envelope, this.options.parentOrigin);
  }
}

export function createWidgetBridge(options: WidgetBridgeOptions): WidgetBridge {
  return new WidgetBridge(options);
}
