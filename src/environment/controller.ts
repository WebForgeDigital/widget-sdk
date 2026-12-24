import { WidgetError } from '../types/error';

import type { WidgetTheme } from '../types/widget';

import { DEFAULT_LOCALE, normalizeLocale, resolveEnvironment, resolveTheme } from './resolver';

import type { WidgetEnvironment } from './resolver';

export interface EnvironmentControllerOptions {
  theme?: WidgetTheme;
  locale?: string;
  onChange?: (environment: WidgetEnvironment) => void;
}

export interface EnvironmentUpdate {
  theme?: WidgetTheme;
  locale?: string;
}

export class EnvironmentController {
  private readonly documentRef: Document;

  private readonly root: HTMLElement;

  private readonly host: Window;

  private readonly onChange: ((environment: WidgetEnvironment) => void) | undefined;

  private theme: WidgetTheme;

  private locale: string;

  private media: MediaQueryList | undefined;

  private current: WidgetEnvironment | undefined;

  private active = false;

  private destroyed = false;

  constructor(options: EnvironmentControllerOptions = {}, documentRef: Document = document) {
    const host = documentRef.defaultView;

    if (!host || !documentRef.documentElement) {
      throw new WidgetError('INVALID_CONTAINER', 'A browser document is required.');
    }

    const theme = options.theme === undefined ? 'auto' : options.theme;

    resolveTheme(theme);

    this.locale = normalizeLocale(options.locale === undefined ? DEFAULT_LOCALE : options.locale);

    if (options.onChange !== undefined && typeof options.onChange !== 'function') {
      throw new WidgetError('INVALID_OPTIONS', 'Environment callback must be a function.');
    }

    this.theme = theme;
    this.documentRef = documentRef;
    this.root = documentRef.documentElement;
    this.host = host;
    this.onChange = options.onChange;
  }

  get isActive(): boolean {
    return this.active;
  }

  get environment(): WidgetEnvironment {
    return resolveEnvironment(this.theme, this.locale, this.prefersDark());
  }

  start(): void {
    this.assertNotDestroyed();

    if (this.active) {
      return;
    }

    if (this.documentRef.documentElement !== this.root) {
      throw new WidgetError('INVALID_CONTAINER', 'Document root has changed.');
    }

    this.active = true;

    try {
      this.syncMediaListener();
      this.apply();
    } catch (error) {
      this.stop();
      throw error;
    }
  }

  update(options: EnvironmentUpdate): void {
    this.assertNotDestroyed();

    if (!options || typeof options !== 'object' || Array.isArray(options)) {
      throw new WidgetError('INVALID_OPTIONS', 'Environment update must be an object.');
    }

    const nextTheme = options.theme === undefined ? this.theme : options.theme;

    const nextLocale = options.locale === undefined ? this.locale : normalizeLocale(options.locale);

    resolveTheme(nextTheme);

    this.theme = nextTheme;
    this.locale = nextLocale;

    if (this.active) {
      this.syncMediaListener();
      this.apply();
    }
  }

  stop(): void {
    this.active = false;

    this.detachMediaListener();

    this.current = undefined;
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }

    this.destroyed = true;

    this.stop();
  }

  private prefersDark(): boolean {
    if (this.theme !== 'auto') {
      return false;
    }

    if (this.media) {
      return this.media.matches;
    }

    if (typeof this.host.matchMedia !== 'function') {
      return false;
    }

    return this.host.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  private syncMediaListener(): void {
    if (!this.active || this.theme !== 'auto') {
      this.detachMediaListener();
      return;
    }

    if (this.media || typeof this.host.matchMedia !== 'function') {
      return;
    }

    const media = this.host.matchMedia('(prefers-color-scheme: dark)');

    media.addEventListener('change', this.handleMediaChange);

    this.media = media;
  }

  private detachMediaListener(): void {
    this.media?.removeEventListener('change', this.handleMediaChange);

    this.media = undefined;
  }

  private readonly handleMediaChange = (): void => {
    if (this.active && !this.destroyed && this.theme === 'auto') {
      this.apply();
    }
  };

  private apply(): void {
    if (!this.active || this.destroyed) {
      return;
    }

    const next = this.environment;

    this.root.setAttribute('data-theme', next.theme);

    this.root.setAttribute('lang', next.locale);

    this.root.setAttribute('dir', next.direction);

    this.root.style.colorScheme = next.theme;

    if (
      this.current?.theme === next.theme &&
      this.current?.locale === next.locale &&
      this.current?.direction === next.direction
    ) {
      return;
    }

    this.current = next;

    try {
      this.onChange?.({ ...next });
    } catch (error) {
      console.error('[WebForge Widget SDK] Environment callback failed:', error);
    }
  }

  private assertNotDestroyed(): void {
    if (this.destroyed) {
      throw new WidgetError('DESTROYED', 'Environment controller has been destroyed.');
    }
  }
}
