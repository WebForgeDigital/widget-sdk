import { parseWidgetUrl } from '../security/origin';
import { WidgetError } from '../types/error';

export interface WidgetLoaderOptions {
  url: string;
  container: string | HTMLElement;
  title?: string;
  minHeight?: number;
}

export interface LoadedWidget {
  readonly iframe: HTMLIFrameElement;
  readonly container: HTMLElement;
  readonly origin: string;
  readonly attached: boolean;

  attach(): void;
  destroy(): void;
}

export function resolveContainer(input: string | HTMLElement, documentRef: Document): HTMLElement {
  const HTMLElementClass = documentRef.defaultView?.HTMLElement;

  if (!HTMLElementClass) {
    throw new WidgetError('INVALID_CONTAINER', 'A browser document is required.');
  }

  let element: Element | null;

  if (typeof input === 'string') {
    try {
      element = documentRef.querySelector(input);
    } catch {
      throw new WidgetError('INVALID_CONTAINER', 'Invalid container selector.');
    }
  } else {
    element = input;
  }

  if (
    !(element instanceof HTMLElementClass) ||
    element.ownerDocument !== documentRef ||
    !element.isConnected
  ) {
    throw new WidgetError(
      'INVALID_CONTAINER',
      'Widget container must be a connected HTML element.',
    );
  }

  return element;
}

export function createWidgetFrame(
  options: WidgetLoaderOptions,
  documentRef: Document = document,
): LoadedWidget {
  const url = parseWidgetUrl(options.url);

  const hostOrigin = documentRef.defaultView?.location.origin;

  if (!hostOrigin || hostOrigin === 'null' || hostOrigin === url.origin) {
    throw new WidgetError('SECURITY_VIOLATION', 'Widget must use a separate origin from the host.');
  }

  const container = resolveContainer(options.container, documentRef);

  const minHeight = options.minHeight ?? 100;

  if (!Number.isFinite(minHeight) || minHeight < 0 || minHeight > 10_000) {
    throw new WidgetError('INVALID_OPTIONS', 'Invalid minimum widget height.');
  }

  const iframe = documentRef.createElement('iframe');

  iframe.title = options.title?.trim() || 'Embedded widget';

  iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');

  iframe.setAttribute('referrerpolicy', 'no-referrer');

  iframe.setAttribute('data-webforge-widget', '');

  iframe.loading = 'eager';

  iframe.style.display = 'block';
  iframe.style.width = '100%';
  iframe.style.height = `${minHeight}px`;
  iframe.style.minHeight = `${minHeight}px`;
  iframe.style.border = '0';

  iframe.src = url.href;

  let attached = false;
  let destroyed = false;

  return {
    iframe,
    container,
    origin: url.origin,

    get attached() {
      return attached && iframe.isConnected;
    },

    attach() {
      if (destroyed) {
        throw new WidgetError('DESTROYED', 'Widget frame has been destroyed.');
      }

      if (attached) {
        return;
      }

      if (!container.isConnected) {
        throw new WidgetError('INVALID_CONTAINER', 'Widget container is no longer connected.');
      }

      container.appendChild(iframe);

      attached = true;
    },

    destroy() {
      if (destroyed) {
        return;
      }

      destroyed = true;
      attached = false;

      iframe.remove();
    },
  };
}
