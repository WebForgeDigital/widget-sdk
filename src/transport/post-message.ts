import { PROTOCOL_NAMESPACE, PROTOCOL_VERSION } from './protocol';

import type { HostMessage, WidgetMessage } from './protocol';

import { isHostMessage } from './validate-message';

import { isWithinPayloadLimit, validateIncomingMessage, getWidgetOrigin } from '../security';

import { WidgetError } from '../types/error';

export interface PostMessageTransportOptions {
  host: Window;
  target: Window;
  origin: string;
  widgetId: string;
  sessionId: string;
}

type OutgoingMessage<T = HostMessage> = T extends HostMessage ? Pick<T, 'type' | 'payload'> : never;

export type TransportListener = (message: WidgetMessage) => void;

export class PostMessageTransport {
  private readonly options: PostMessageTransportOptions;

  private readonly listeners = new Set<TransportListener>();

  private started = false;
  private destroyed = false;

  constructor(options: PostMessageTransportOptions) {
    if (getWidgetOrigin(options.origin) !== options.origin) {
      throw new WidgetError('INVALID_URL', 'Transport requires an exact target origin.');
    }

    this.options = { ...options };
  }

  get isActive(): boolean {
    return this.started && !this.destroyed;
  }

  start(): void {
    this.assertNotDestroyed();

    if (this.started) {
      return;
    }

    this.options.host.addEventListener('message', this.handleMessage);

    this.started = true;
  }

  subscribe(listener: TransportListener): () => void {
    this.assertNotDestroyed();

    this.listeners.add(listener);

    return () => {
      this.listeners.delete(listener);
    };
  }

  send(message: OutgoingMessage): void {
    this.assertNotDestroyed();

    if (!this.started) {
      throw new WidgetError('INVALID_STATE', 'Transport has not been started.');
    }

    const envelope = {
      namespace: PROTOCOL_NAMESPACE,
      version: PROTOCOL_VERSION,
      widgetId: this.options.widgetId,
      sessionId: this.options.sessionId,
      type: message.type,
      payload: message.payload,
    };

    if (!isWithinPayloadLimit(envelope) || !isHostMessage(envelope)) {
      throw new WidgetError('PROTOCOL_ERROR', 'Invalid outgoing protocol message.');
    }

    this.options.target.postMessage(envelope, this.options.origin);
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }

    this.destroyed = true;

    if (this.started) {
      this.options.host.removeEventListener('message', this.handleMessage);
    }

    this.started = false;
    this.listeners.clear();
  }

  private assertNotDestroyed(): void {
    if (this.destroyed) {
      throw new WidgetError('DESTROYED', 'Transport has been destroyed.');
    }
  }

  private readonly handleMessage = (event: MessageEvent<unknown>): void => {
    if (!this.isActive) {
      return;
    }

    const message = validateIncomingMessage(event, {
      origin: this.options.origin,
      source: this.options.target,
      widgetId: this.options.widgetId,
      sessionId: this.options.sessionId,
    });

    if (!message) {
      return;
    }

    for (const listener of [...this.listeners]) {
      if (!this.isActive) {
        break;
      }

      if (this.listeners.has(listener)) {
        listener(message);
      }
    }
  };
}
