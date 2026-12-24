import type {
  WidgetOptions,
  WidgetInstance,
  WidgetConfig,
  WidgetState,
  JsonValue,
} from '../types/widget';

import type { WidgetEventName, WidgetEventListener } from '../types/events';

import type { WidgetMessage } from '../transport/protocol';

import { WidgetError } from '../types/error';
import { createRemoteError, normalizeError } from '../errors/factory';

import { WidgetLifecycle } from './lifecycle';
import { WidgetEventEmitter } from './event-emitter';
import { WidgetHandshake } from './handshake';

import { DocumentWidgetRegistries } from './registry';

import type { WidgetRegistry } from './registry';

import { createWidgetFrame } from './loader';

import type { LoadedWidget } from './loader';

import { normalizeWidgetOptions } from './options';

import type { NormalizedWidgetOptions } from './options';

import { PostMessageTransport } from '../transport/post-message';

import { createSessionId } from '../security/session';

const registries = new DocumentWidgetRegistries<WidgetController>();

export class WidgetController implements WidgetInstance {
  private options: NormalizedWidgetOptions;

  private readonly lifecycle = new WidgetLifecycle();

  private readonly events = new WidgetEventEmitter();

  private readonly handshake: WidgetHandshake;

  private configuration: Record<string, JsonValue>;

  private registry: WidgetRegistry<WidgetController> | undefined;

  private frame: LoadedWidget | undefined;

  private transport: PostMessageTransport | undefined;

  private mountPromise: Promise<void> | undefined;

  private initSent = false;

  constructor(
    options: WidgetOptions,
    private documentRef: Document | undefined = undefined,
  ) {
    this.options = normalizeWidgetOptions(options);

    this.configuration = this.options.config;

    this.options = {
      ...this.options,
      config: {},
    };

    this.handshake = new WidgetHandshake(this.options.timeout);
  }

  get id(): string {
    return this.options.id;
  }

  get state(): WidgetState {
    return this.lifecycle.state;
  }

  on<K extends WidgetEventName>(event: K, listener: WidgetEventListener<K>): () => void {
    this.assertNotDestroyed();

    return this.events.on(event, listener);
  }

  off<K extends WidgetEventName>(event: K, listener: WidgetEventListener<K>): void {
    this.events.off(event, listener);
  }

  once<K extends WidgetEventName>(event: K, listener: WidgetEventListener<K>): () => void {
    this.assertNotDestroyed();

    return this.events.once(event, listener);
  }

  mount(): Promise<void> {
    if (this.lifecycle.isDestroyed) {
      return Promise.reject(new WidgetError('DESTROYED', 'Widget has been destroyed.'));
    }

    if (this.state === 'error') {
      return Promise.reject(
        new WidgetError('INVALID_STATE', 'A failed widget cannot be remounted.'),
      );
    }

    if (this.mountPromise) {
      return this.mountPromise;
    }

    this.mountPromise = Promise.resolve().then(() => this.performMount());

    return this.mountPromise;
  }

  update(config: Partial<WidgetConfig>): void {
    this.assertNotDestroyed();

    if (!this.lifecycle.isReady) {
      throw new WidgetError('INVALID_STATE', 'Widget must be ready before updating.');
    }

    const patch = normalizeWidgetOptions({
      ...this.options,
      config,
    }).config;

    const next = normalizeWidgetOptions({
      ...this.options,
      config: {
        ...this.configuration,
        ...patch,
      } as WidgetConfig,
    }).config;

    const transport = this.transport;

    if (!transport) {
      throw new WidgetError('INVALID_STATE', 'Widget transport is unavailable.');
    }

    transport.send({
      type: 'UPDATE',
      payload: patch,
    });

    this.configuration = next;
  }

  destroy(): void {
    if (this.lifecycle.isDestroyed) {
      return;
    }

    const previous = this.state;

    this.lifecycle.destroy();

    try {
      if (this.transport?.isActive) {
        this.transport.send({
          type: 'DESTROY',
          payload: null,
        });
      }
    } catch {
      // Remote notification is best-effort.
    } finally {
      this.cleanup();
    }

    this.events.emit('stateChange', {
      previous,
      current: 'destroyed',
    });

    this.events.emit('destroy', undefined);

    this.events.clear();
  }

  private async performMount(): Promise<void> {
    this.assertNotDestroyed();

    try {
      this.transition('mounting');

      this.assertNotDestroyed();

      const documentRef =
        this.documentRef ?? (typeof document !== 'undefined' ? document : undefined);

      const host = documentRef?.defaultView;

      if (!documentRef || !host) {
        throw new WidgetError('INVALID_CONTAINER', 'A browser document is required.');
      }

      const registry = registries.forDocument(documentRef);

      registry.register(this);

      this.registry = registry;

      const sessionId = createSessionId();

      const frame = createWidgetFrame(this.options, documentRef);

      this.frame = frame;

      frame.iframe.addEventListener('load', this.handleLoad);

      frame.iframe.addEventListener('error', this.handleLoadError);

      frame.attach();

      const target = frame.iframe.contentWindow;

      if (!target) {
        throw new WidgetError('LOAD_FAILED', 'Widget iframe window is unavailable.');
      }

      const transport = new PostMessageTransport({
        host,
        target,
        origin: frame.origin,
        widgetId: this.id,
        sessionId,
      });

      this.transport = transport;

      transport.subscribe(this.handleMessage);

      transport.start();

      await this.handshake.start();

      this.assertNotDestroyed();

      this.transition('ready');

      this.assertNotDestroyed();

      this.events.emit('ready', undefined);

      this.assertNotDestroyed();
    } catch (cause) {
      if (this.lifecycle.isDestroyed) {
        throw new WidgetError('DESTROYED', 'Widget was destroyed during mounting.');
      }

      const error =
        cause instanceof WidgetError
          ? cause
          : new WidgetError('LOAD_FAILED', 'Widget mounting failed.');

      const fatalError = this.classifyFatalError(error);

      this.fail(fatalError);

      throw fatalError;
    }
  }

  private readonly handleLoad = (): void => {
    if (this.state === 'ready') {
      this.fail(new WidgetError('SECURITY_VIOLATION', 'Unexpected widget navigation.'));

      return;
    }

    if (this.state !== 'mounting' || !this.handshake.isPending) {
      return;
    }

    if (this.initSent) {
      this.handshake.reject(
        new WidgetError('SECURITY_VIOLATION', 'Unexpected navigation during handshake.'),
      );

      return;
    }

    try {
      const transport = this.transport;

      if (!transport) {
        throw new WidgetError('LOAD_FAILED', 'Widget transport is unavailable.');
      }

      this.initSent = true;

      transport.send({
        type: 'INIT',
        payload: this.configuration,
      });
    } catch (cause) {
      this.handshake.reject(
        cause instanceof WidgetError
          ? cause
          : new WidgetError('LOAD_FAILED', 'Widget initialization failed.'),
      );
    }
  };

  private readonly handleLoadError = (): void => {
    const error = new WidgetError('LOAD_FAILED', 'Widget iframe failed to load.');

    if (this.state === 'mounting') {
      this.handshake.reject(error);
    } else if (this.state === 'ready') {
      this.fail(error);
    }
  };

  private readonly handleMessage = (message: WidgetMessage): void => {
    if (this.state === 'mounting') {
      if (!this.initSent) {
        return;
      }

      if (message.type === 'READY') {
        this.handshake.resolve();
      } else if (message.type === 'ERROR') {
        this.handshake.reject(
          createRemoteError(message.payload.code, message.payload.message, 'fatal'),
        );
      }

      return;
    }

    if (!this.lifecycle.isReady) {
      return;
    }

    switch (message.type) {
      case 'READY':
        break;

      case 'RESIZE': {
        if (!this.options.autoResize) {
          break;
        }

        const frame = this.frame;

        if (!frame) {
          break;
        }

        const height = Math.min(
          this.options.maxHeight,
          Math.max(this.options.minHeight, message.payload.height),
        );

        frame.iframe.style.height = `${height}px`;

        this.events.emit('resize', {
          width: message.payload.width,
          height,
        });

        break;
      }

      case 'EVENT':
        this.events.emit('message', message.payload);

        break;

      case 'ERROR': {
        const error = createRemoteError(
          message.payload.code,
          message.payload.message,
          message.payload.severity ?? 'recoverable',
        );

        if (error.fatal) {
          this.fail(error);
        } else {
          this.events.emit('error', error);
        }

        break;
      }
    }
  };

  private transition(next: WidgetState): void {
    const previous = this.state;

    this.lifecycle.transition(next);

    this.events.emit('stateChange', {
      previous,
      current: next,
    });
  }

  private classifyFatalError(error: WidgetError): WidgetError {
    if (error.fatal) {
      return error;
    }

    let source = error.source;

    if (source === 'host') {
      switch (error.code) {
        case 'SECURITY_VIOLATION':
          source = 'security';
          break;

        case 'HANDSHAKE_TIMEOUT':
        case 'DUPLICATE_INSTANCE':
        case 'INVALID_STATE':
        case 'DESTROYED':
          source = 'lifecycle';
          break;
      }
    }

    return normalizeError(error, error.code, error.message, {
      source,
      severity: 'fatal',
    });
  }

  private fail(error: WidgetError): void {
    if (this.lifecycle.isDestroyed || this.state === 'error') {
      return;
    }

    const fatalError = this.classifyFatalError(error);

    const previous = this.state;

    this.lifecycle.transition('error');

    this.cleanup();

    this.events.emit('stateChange', {
      previous,
      current: 'error',
    });

    if (!this.lifecycle.isDestroyed) {
      this.events.emit('error', fatalError);
    }
  }

  private cleanup(): void {
    this.handshake.cancel();

    this.transport?.destroy();
    this.transport = undefined;

    if (this.frame) {
      this.frame.iframe.removeEventListener('load', this.handleLoad);

      this.frame.iframe.removeEventListener('error', this.handleLoadError);

      this.frame.destroy();
      this.frame = undefined;
    }

    this.registry?.unregister(this);
    this.registry = undefined;

    this.configuration = {};

    this.options = {
      ...this.options,
      container: '',
      config: {},
    };

    this.documentRef = undefined;
    this.mountPromise = undefined;
    this.initSent = false;
  }

  private assertNotDestroyed(): void {
    if (this.lifecycle.isDestroyed) {
      throw new WidgetError('DESTROYED', 'Widget has been destroyed.');
    }
  }
}
