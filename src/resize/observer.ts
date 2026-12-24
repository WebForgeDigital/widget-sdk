import { WidgetError } from '../types/error';
import type { WidgetDimensions } from '../types/widget';

export interface WidgetResizeObserverOptions {
  element: HTMLElement;
  onResize: (dimensions: WidgetDimensions) => void;
}

export class WidgetResizeObserver {
  private readonly element: HTMLElement;

  private readonly onResize: (dimensions: WidgetDimensions) => void;

  private readonly host: Window & typeof globalThis;

  private observer: ResizeObserver | undefined;

  private frameId: number | undefined;
  private fallbackTimerId: number | undefined;
  private scheduleToken: object | undefined;

  private previous: WidgetDimensions | undefined;

  private active = false;

  private destroyed = false;

  constructor(options: WidgetResizeObserverOptions) {
    const element = options.element;

    const host = element?.ownerDocument?.defaultView;

    if (!host || !(element instanceof host.HTMLElement) || !element.isConnected) {
      throw new WidgetError(
        'INVALID_CONTAINER',
        'Resize observer requires a connected HTML element.',
      );
    }

    if (
      element === element.ownerDocument.documentElement ||
      element === element.ownerDocument.body
    ) {
      throw new WidgetError('INVALID_CONTAINER', 'Use a dedicated widget content element.');
    }

    if (typeof options.onResize !== 'function') {
      throw new WidgetError('INVALID_OPTIONS', 'Resize callback must be a function.');
    }

    this.element = element;
    this.onResize = options.onResize;
    this.host = host;
  }

  get isActive(): boolean {
    return this.active;
  }

  start(): void {
    if (this.destroyed) {
      throw new WidgetError('DESTROYED', 'Resize observer has been destroyed.');
    }

    if (this.active) {
      return;
    }

    if (!this.element.isConnected) {
      throw new WidgetError('INVALID_CONTAINER', 'Widget content is disconnected.');
    }

    if (typeof this.host.ResizeObserver !== 'function') {
      throw new WidgetError('INVALID_STATE', 'ResizeObserver is not supported.');
    }

    const observer = new this.host.ResizeObserver(() => this.schedule());

    try {
      observer.observe(this.element, {
        box: 'border-box',
      });
    } catch (error) {
      observer.disconnect();
      throw error;
    }

    this.observer = observer;
    this.active = true;

    this.schedule();
  }

  refresh(): void {
    if (this.destroyed) {
      throw new WidgetError('DESTROYED', 'Resize observer has been destroyed.');
    }

    if (!this.active) {
      return;
    }

    this.schedule();
  }

  stop(): void {
    this.active = false;

    this.observer?.disconnect();
    this.observer = undefined;

    this.cancelScheduledMeasurement();

    this.previous = undefined;
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }

    this.destroyed = true;

    this.stop();
  }

  private schedule(): void {
    if (!this.active || this.destroyed || this.scheduleToken !== undefined) {
      return;
    }

    const token = {};
    this.scheduleToken = token;

    const run = () => {
      if (this.scheduleToken !== token) {
        return;
      }

      this.cancelScheduledMeasurement();
      this.measure();
    };

    this.frameId = this.host.requestAnimationFrame(run);
    this.fallbackTimerId = this.host.setTimeout(run, 100);
  }

  private cancelScheduledMeasurement(): void {
    this.scheduleToken = undefined;

    if (this.frameId !== undefined) {
      this.host.cancelAnimationFrame(this.frameId);
      this.frameId = undefined;
    }

    if (this.fallbackTimerId !== undefined) {
      this.host.clearTimeout(this.fallbackTimerId);
      this.fallbackTimerId = undefined;
    }
  }

  private measure(): void {
    if (!this.active || this.destroyed || !this.element.isConnected) {
      return;
    }

    const rect = this.element.getBoundingClientRect();

    const width = Math.max(0, Math.ceil(rect.width));

    const height = Math.max(0, Math.ceil(rect.height));

    if (!Number.isFinite(width) || !Number.isFinite(height)) {
      return;
    }

    if (this.previous?.width === width && this.previous?.height === height) {
      return;
    }

    this.previous = { width, height };

    try {
      this.onResize({ width, height });
    } catch (error) {
      console.error('[WebForge Widget SDK] Resize callback failed:', error);
    }
  }
}
