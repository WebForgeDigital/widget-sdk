import { WidgetController } from './core/controller';

import type { WidgetOptions, WidgetInstance } from './types/widget';

export function createWidget(options: WidgetOptions): WidgetInstance {
  return new WidgetController(options);
}
