export {
  DEFAULT_LOCALE,
  normalizeLocale,
  resolveTheme,
  resolveDirection,
  resolveEnvironment,
} from './resolver';

export type { ResolvedTheme, TextDirection, WidgetEnvironment } from './resolver';

export { EnvironmentController } from './controller';

export type { EnvironmentControllerOptions, EnvironmentUpdate } from './controller';
