import type { WidgetEventName, WidgetEventListener } from './events';

export type WidgetState = 'idle' | 'mounting' | 'ready' | 'error' | 'destroyed';

export type WidgetTheme = 'light' | 'dark' | 'auto';

export type JsonValue =
  string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface WidgetConfig {
  theme?: WidgetTheme;
  locale?: string;
  [key: string]: JsonValue | undefined;
}

export interface WidgetDimensions {
  width: number;
  height: number;
}

export interface WidgetOptions {
  id: string;
  url: string;
  container: string | HTMLElement;
  config?: WidgetConfig;
  timeout?: number;
  autoResize?: boolean;
  minHeight?: number;
  maxHeight?: number;
  title?: string;
}

export interface WidgetInstance {
  readonly id: string;
  readonly state: WidgetState;

  mount(): Promise<void>;
  update(config: Partial<WidgetConfig>): void;
  destroy(): void;

  on<K extends WidgetEventName>(event: K, listener: WidgetEventListener<K>): () => void;

  off<K extends WidgetEventName>(event: K, listener: WidgetEventListener<K>): void;

  once<K extends WidgetEventName>(event: K, listener: WidgetEventListener<K>): () => void;
}
