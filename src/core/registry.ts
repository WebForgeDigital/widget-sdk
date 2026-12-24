import { WidgetError } from '../types/error';

export interface RegisteredWidget {
  readonly id: string;
}

export class WidgetRegistry<T extends RegisteredWidget> {
  private readonly instances = new Map<string, T>();

  get size(): number {
    return this.instances.size;
  }

  register(instance: T): void {
    const id = instance.id;

    if (typeof id !== 'string' || id.trim().length === 0 || id !== id.trim()) {
      throw new WidgetError('INVALID_OPTIONS', 'Widget ID must be a non-empty trimmed string.');
    }

    if (this.instances.has(id)) {
      throw new WidgetError('DUPLICATE_INSTANCE', `Widget "${id}" is already registered.`);
    }

    this.instances.set(id, instance);
  }

  get(id: string): T | undefined {
    return this.instances.get(id);
  }

  has(id: string): boolean {
    return this.instances.has(id);
  }

  unregister(instance: T): boolean {
    if (this.instances.get(instance.id) !== instance) {
      return false;
    }

    return this.instances.delete(instance.id);
  }

  values(): readonly T[] {
    return [...this.instances.values()];
  }
}

export class DocumentWidgetRegistries<T extends RegisteredWidget> {
  private readonly registries = new WeakMap<Document, WidgetRegistry<T>>();

  forDocument(documentRef: Document): WidgetRegistry<T> {
    let registry = this.registries.get(documentRef);

    if (!registry) {
      registry = new WidgetRegistry<T>();

      this.registries.set(documentRef, registry);
    }

    return registry;
  }
}
