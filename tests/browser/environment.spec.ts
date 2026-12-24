import { test, expect } from '@playwright/test';

import type { Page } from '@playwright/test';

import type {
  WidgetInstance,
  WidgetOptions,
  WidgetConfig,
  WidgetBridge,
  createWidget,
} from '../../src/index';

const HOST = 'http://127.0.0.1:4173';
const WIDGET = 'http://127.0.0.1:4174';

type EnvironmentHost = Window & {
  testSdk: {
    createWidget: typeof createWidget;
  };

  environmentWidget: WidgetInstance;
  secondEnvironmentWidget: WidgetInstance;
  environmentErrors: string[];
};

type EnvironmentFrame = Window & {
  testBridge: WidgetBridge;
};

const BASE: WidgetOptions = {
  id: 'environment-widget',
  url: WIDGET + '/?environment=1',
  container: '#widget-container',
  timeout: 5000,
};

async function mount(page: Page, overrides: Partial<WidgetOptions> = {}) {
  await page.evaluate(
    async (options) => {
      const host = window as unknown as EnvironmentHost;

      host.environmentErrors = [];

      host.environmentWidget = host.testSdk.createWidget(options);

      host.environmentWidget.on('error', (error) => {
        host.environmentErrors.push(error.message);
      });

      await host.environmentWidget.mount();
    },
    {
      ...BASE,
      ...overrides,
    },
  );
}

async function update(page: Page, config: Partial<WidgetConfig>) {
  await page.evaluate((patch) => {
    (window as unknown as EnvironmentHost).environmentWidget.update(patch);
  }, config);
}

function root(page: Page) {
  return page.frameLocator('#widget-container iframe').locator('html');
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({
    colorScheme: 'light',
  });

  await page.goto(HOST);

  await page.waitForFunction(() =>
    Boolean((window as unknown as EnvironmentHost).testSdk?.createWidget),
  );
});

test('applies initial dark theme', async ({ page }) => {
  await mount(page, {
    config: { theme: 'dark' },
  });

  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
});

test('applies initial light theme', async ({ page }) => {
  await mount(page, {
    config: { theme: 'light' },
  });

  await expect(root(page)).toHaveAttribute('data-theme', 'light');
});

test('applies native color scheme', async ({ page }) => {
  await mount(page, {
    config: { theme: 'dark' },
  });

  await expect(root(page)).toHaveCSS('color-scheme', 'dark');
});

test('normalizes Armenian locale', async ({ page }) => {
  await mount(page, {
    config: { locale: 'hy-am' },
  });

  await expect(root(page)).toHaveAttribute('lang', 'hy-AM');

  await expect(root(page)).toHaveAttribute('dir', 'ltr');
});

test('applies RTL locale', async ({ page }) => {
  await mount(page, {
    config: { locale: 'ar-SA' },
  });

  await expect(root(page)).toHaveAttribute('lang', 'ar-SA');

  await expect(root(page)).toHaveAttribute('dir', 'rtl');
});

test('updates theme without reloading iframe', async ({ page }) => {
  await mount(page, {
    config: { theme: 'light' },
  });

  const frame = page.frames().find((item) => item.url().startsWith(WIDGET))!;

  await frame.evaluate(() => {
    document.documentElement.dataset.testMarker = 'original-document';
  });

  await update(page, { theme: 'dark' });

  await expect(root(page)).toHaveAttribute('data-theme', 'dark');

  await expect(root(page)).toHaveAttribute('data-test-marker', 'original-document');
});

test('updates locale dynamically', async ({ page }) => {
  await mount(page, {
    config: { locale: 'hy-AM' },
  });

  await update(page, { locale: 'ru-ru' });

  await expect(root(page)).toHaveAttribute('lang', 'ru-RU');
});

test('switches between RTL and LTR', async ({ page }) => {
  await mount(page, {
    config: { locale: 'ar-SA' },
  });

  await expect(root(page)).toHaveAttribute('dir', 'rtl');

  await update(page, { locale: 'en-US' });

  await expect(root(page)).toHaveAttribute('dir', 'ltr');
});

test('preserves omitted environment fields', async ({ page }) => {
  await mount(page, {
    config: {
      theme: 'dark',
      locale: 'hy-AM',
    },
  });

  await update(page, { locale: 'ru-RU' });

  await expect(root(page)).toHaveAttribute('lang', 'ru-RU');

  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
});

test('resolves initial system dark theme', async ({ page }) => {
  await page.emulateMedia({
    colorScheme: 'dark',
  });

  await mount(page, {
    config: { theme: 'auto' },
  });

  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
});

test('follows system theme changes', async ({ page }) => {
  await mount(page, {
    config: { theme: 'auto' },
  });

  await expect(root(page)).toHaveAttribute('data-theme', 'light');

  await page.emulateMedia({
    colorScheme: 'dark',
  });

  await expect(root(page)).toHaveAttribute('data-theme', 'dark');

  await page.emulateMedia({
    colorScheme: 'light',
  });

  await expect(root(page)).toHaveAttribute('data-theme', 'light');
});

test('explicit theme overrides system preference', async ({ page }) => {
  await page.emulateMedia({
    colorScheme: 'dark',
  });

  await mount(page, {
    config: { theme: 'light' },
  });

  await expect(root(page)).toHaveAttribute('data-theme', 'light');
});

test('switches from explicit theme to auto', async ({ page }) => {
  await page.emulateMedia({
    colorScheme: 'dark',
  });

  await mount(page, {
    config: { theme: 'light' },
  });

  await update(page, { theme: 'auto' });

  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
});

test('provides environment callback data', async ({ page }) => {
  await mount(page, {
    config: {
      theme: 'dark',
      locale: 'ar-SA',
    },
  });

  const frame = page.frames().find((item) => item.url().startsWith(WIDGET))!;

  const environment = await frame.evaluate(
    () =>
      (
        window as unknown as {
          testEnvironment: unknown;
        }
      ).testEnvironment,
  );

  expect(environment).toEqual({
    theme: 'dark',
    locale: 'ar-SA',
    direction: 'rtl',
  });
});

test('does not modify environment without opt-in', async ({ page }) => {
  await mount(page, {
    url: WIDGET,
    config: { theme: 'dark' },
  });

  await expect(root(page)).not.toHaveAttribute('data-theme', 'dark');
});

test('rejects invalid locale updates', async ({ page }) => {
  await mount(page, {
    config: {
      theme: 'light',
      locale: 'hy-AM',
    },
  });

  await expect(
    update(page, {
      theme: 'dark',
      locale: 'en_US',
    }),
  ).rejects.toThrow('Invalid locale identifier.');

  expect(
    await page.evaluate(() => (window as unknown as EnvironmentHost).environmentErrors),
  ).toEqual([]);

  await expect(root(page)).toHaveAttribute('data-theme', 'light');

  await expect(root(page)).toHaveAttribute('lang', 'hy-AM');
});

test('recovers from rejected local configuration', async ({ page }) => {
  await mount(page, {
    config: {
      theme: 'light',
      locale: 'hy-AM',
    },
  });

  await expect(
    update(page, {
      theme: 'dark',
      locale: 'en_US',
    }),
  ).rejects.toThrow('Invalid locale identifier.');

  await update(page, { locale: 'ru-ru' });

  await expect(root(page)).toHaveAttribute('lang', 'ru-RU');
  await expect(root(page)).toHaveAttribute('data-theme', 'light');
});

test('keeps independent widget environments', async ({ page }) => {
  await mount(page, {
    config: {
      theme: 'dark',
      locale: 'hy-AM',
    },
  });

  await page.evaluate(
    async (options) => {
      const host = window as unknown as EnvironmentHost;

      host.secondEnvironmentWidget = host.testSdk.createWidget(options);

      await host.secondEnvironmentWidget.mount();
    },
    {
      ...BASE,
      id: 'second-environment',
      container: '#second-container',
      config: {
        theme: 'light',
        locale: 'ar-SA',
      },
    },
  );

  const secondRoot = page.frameLocator('#second-container iframe').locator('html');

  await expect(root(page)).toHaveAttribute('data-theme', 'dark');

  await expect(secondRoot).toHaveAttribute('data-theme', 'light');

  await expect(root(page)).toHaveAttribute('dir', 'ltr');

  await expect(secondRoot).toHaveAttribute('dir', 'rtl');
});

test('stops environment updates after bridge destruction', async ({ page }) => {
  await mount(page, {
    config: { theme: 'auto' },
  });

  await expect(root(page)).toHaveAttribute('data-theme', 'light');

  const frame = page.frames().find((item) => item.url().startsWith(WIDGET))!;

  await frame.evaluate(() => {
    (window as unknown as EnvironmentFrame).testBridge.destroy();
  });

  await page.emulateMedia({
    colorScheme: 'dark',
  });

  await frame.waitForFunction(() => matchMedia('(prefers-color-scheme: dark)').matches);

  await frame.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve());
        });
      }),
  );

  await expect(root(page)).toHaveAttribute('data-theme', 'light');
});

test('environment callback sees initial configuration', async ({ page }) => {
  await mount(page, {
    config: {
      theme: 'dark',
      locale: 'hy-am',
      businessId: '123',
    },
  });

  const frame = page.frames().find((item) => item.url().startsWith(WIDGET))!;

  const config = await frame.evaluate(
    () =>
      (
        window as unknown as {
          testEnvironmentConfig: unknown;
        }
      ).testEnvironmentConfig,
  );

  expect(config).toEqual({
    theme: 'dark',
    locale: 'hy-AM',
    businessId: '123',
  });
});

test('environment callback sees updated configuration', async ({ page }) => {
  await mount(page, {
    config: {
      theme: 'light',
      locale: 'hy-AM',
      businessId: '123',
    },
  });

  await update(page, {
    theme: 'dark',
    locale: 'ru-ru',
    businessId: '456',
  });

  await expect(root(page)).toHaveAttribute('lang', 'ru-RU');

  const frame = page.frames().find((item) => item.url().startsWith(WIDGET))!;

  const config = await frame.evaluate(
    () =>
      (
        window as unknown as {
          testEnvironmentConfig: unknown;
        }
      ).testEnvironmentConfig,
  );

  expect(config).toEqual({
    theme: 'dark',
    locale: 'ru-RU',
    businessId: '456',
  });
});
