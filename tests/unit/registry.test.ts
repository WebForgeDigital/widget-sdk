import { describe, expect, it } from 'vitest';

import { WidgetRegistry, DocumentWidgetRegistries } from '../../src/core/registry';

import { WidgetError } from '../../src/types/error';

describe('WidgetRegistry', () => {
  it('starts empty', () => {
    const registry = new WidgetRegistry();

    expect(registry.size).toBe(0);
    expect(registry.values()).toEqual([]);
  });

  it('registers an instance', () => {
    const registry = new WidgetRegistry();
    const widget = { id: 'booking' };

    registry.register(widget);

    expect(registry.size).toBe(1);
    expect(registry.get('booking')).toBe(widget);
  });

  it('supports multiple instances', () => {
    const registry = new WidgetRegistry();

    registry.register({ id: 'booking' });
    registry.register({ id: 'reviews' });
    registry.register({ id: 'qr-menu' });

    expect(registry.size).toBe(3);
  });

  it('rejects duplicate identifiers', () => {
    const registry = new WidgetRegistry();
    const first = { id: 'booking' };

    registry.register(first);

    expect(() => registry.register({ id: 'booking' })).toThrow(
      expect.objectContaining({
        code: 'DUPLICATE_INSTANCE',
      }),
    );

    expect(registry.get('booking')).toBe(first);
    expect(registry.size).toBe(1);
  });

  it('rejects registering the same instance twice', () => {
    const registry = new WidgetRegistry();
    const widget = { id: 'booking' };

    registry.register(widget);

    expect(() => registry.register(widget)).toThrow(WidgetError);
  });

  it.each(['', ' ', '  ', ' booking', 'booking '])('rejects invalid ID "%s"', (id) => {
    const registry = new WidgetRegistry();

    expect(() => registry.register({ id })).toThrow(
      expect.objectContaining({
        code: 'INVALID_OPTIONS',
      }),
    );

    expect(registry.size).toBe(0);
  });

  it('checks instance existence', () => {
    const registry = new WidgetRegistry();

    registry.register({ id: 'booking' });

    expect(registry.has('booking')).toBe(true);
    expect(registry.has('unknown')).toBe(false);
  });

  it('returns undefined for unknown identifiers', () => {
    const registry = new WidgetRegistry();

    expect(registry.get('unknown')).toBeUndefined();
  });

  it('unregisters an instance', () => {
    const registry = new WidgetRegistry();
    const widget = { id: 'booking' };

    registry.register(widget);

    expect(registry.unregister(widget)).toBe(true);
    expect(registry.has('booking')).toBe(false);
    expect(registry.size).toBe(0);
  });

  it('handles repeated unregister calls', () => {
    const registry = new WidgetRegistry();
    const widget = { id: 'booking' };

    registry.register(widget);

    expect(registry.unregister(widget)).toBe(true);
    expect(registry.unregister(widget)).toBe(false);
  });

  it('allows ID reuse after unregistering', () => {
    const registry = new WidgetRegistry();
    const first = { id: 'booking' };
    const second = { id: 'booking' };

    registry.register(first);
    registry.unregister(first);
    registry.register(second);

    expect(registry.get('booking')).toBe(second);
  });

  it('protects replacement instances from stale references', () => {
    const registry = new WidgetRegistry();
    const first = { id: 'booking' };
    const second = { id: 'booking' };

    registry.register(first);
    registry.unregister(first);
    registry.register(second);

    expect(registry.unregister(first)).toBe(false);
    expect(registry.get('booking')).toBe(second);
  });

  it('does not remove another instance with the same ID', () => {
    const registry = new WidgetRegistry();
    const widget = { id: 'booking' };

    registry.register(widget);

    expect(registry.unregister({ id: 'booking' })).toBe(false);

    expect(registry.get('booking')).toBe(widget);
  });

  it('returns a snapshot of registered instances', () => {
    const registry = new WidgetRegistry();

    const first = { id: 'booking' };
    const second = { id: 'reviews' };

    registry.register(first);

    const snapshot = registry.values();

    registry.register(second);

    expect(snapshot).toEqual([first]);
    expect(registry.values()).toEqual([first, second]);
  });

  it('keeps independent registries', () => {
    const first = new WidgetRegistry();
    const second = new WidgetRegistry();

    first.register({ id: 'booking' });

    expect(second.size).toBe(0);
  });

  it('supports identifiers matching object properties', () => {
    const registry = new WidgetRegistry();
    const widget = { id: '__proto__' };

    registry.register(widget);

    expect(registry.get('__proto__')).toBe(widget);
  });
});

describe('DocumentWidgetRegistries', () => {
  it('reuses the registry for the same document', () => {
    const registries = new DocumentWidgetRegistries();

    const documentRef = {} as Document;

    expect(registries.forDocument(documentRef)).toBe(registries.forDocument(documentRef));
  });

  it('isolates registries across documents', () => {
    const registries = new DocumentWidgetRegistries();

    const first = {} as Document;
    const second = {} as Document;

    registries.forDocument(first).register({
      id: 'booking',
    });

    expect(registries.forDocument(second).size).toBe(0);
  });

  it('allows identical IDs in separate documents', () => {
    const registries = new DocumentWidgetRegistries();

    const first = {} as Document;
    const second = {} as Document;

    const widgetA = { id: 'booking' };
    const widgetB = { id: 'booking' };

    registries.forDocument(first).register(widgetA);
    registries.forDocument(second).register(widgetB);

    expect(registries.forDocument(first).get('booking')).toBe(widgetA);

    expect(registries.forDocument(second).get('booking')).toBe(widgetB);
  });
});
