import type { WidgetEventMap, WidgetEventName, WidgetEventListener } from '../types/events';

type ListenerStore = {
  [K in WidgetEventName]: Set<WidgetEventListener<K>>;
};

export class WidgetEventEmitter {
  private readonly listeners: ListenerStore = {
    ready: new Set(),
    resize: new Set(),
    error: new Set(),
    destroy: new Set(),
    stateChange: new Set(),
    message: new Set(),
  };

  constructor(
    private readonly onListenerError: (error: unknown) => void = (error) => {
      console.error('[WebForge Widget SDK] Event listener failed:', error);
    },
  ) {}

  on<K extends WidgetEventName>(event: K, listener: WidgetEventListener<K>): () => void {
    this.listeners[event].add(listener);

    return () => {
      this.off(event, listener);
    };
  }

  off<K extends WidgetEventName>(event: K, listener: WidgetEventListener<K>): void {
    this.listeners[event].delete(listener);
  }

  once<K extends WidgetEventName>(event: K, listener: WidgetEventListener<K>): () => void {
    const wrapped: WidgetEventListener<K> = (payload) => {
      this.off(event, wrapped);
      listener(payload);
    };

    return this.on(event, wrapped);
  }

  emit<K extends WidgetEventName>(event: K, payload: WidgetEventMap[K]): void {
    const listeners = this.listeners[event];

    for (const listener of [...listeners]) {
      if (!listeners.has(listener)) {
        continue;
      }

      try {
        listener(payload);
      } catch (error) {
        try {
          this.onListenerError(error);
        } catch {
          // Error reporting must not interrupt dispatch.
        }
      }
    }
  }

  listenerCount(event: WidgetEventName): number {
    return this.listeners[event].size;
  }

  clear(event?: WidgetEventName): void {
    if (event !== undefined) {
      this.listeners[event].clear();
      return;
    }

    for (const listeners of Object.values(this.listeners)) {
      listeners.clear();
    }
  }
}
