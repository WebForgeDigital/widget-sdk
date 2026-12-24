import type { WidgetError } from './error';
import type { JsonValue, WidgetDimensions, WidgetState } from './widget';

export interface WidgetEventMap {
  ready: undefined;
  resize: WidgetDimensions;
  error: WidgetError;
  destroy: undefined;
  stateChange: {
    previous: WidgetState;
    current: WidgetState;
  };
  message: {
    name: string;
    data: JsonValue;
  };
}

export type WidgetEventName = keyof WidgetEventMap;

export type WidgetEventListener<T extends WidgetEventName> = (payload: WidgetEventMap[T]) => void;
