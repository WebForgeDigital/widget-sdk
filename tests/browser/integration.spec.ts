import { test, expect } from '@playwright/test';

import type {
  WidgetInstance,
  WidgetOptions,
  WidgetBridge,
  WidgetEventMap,
  createWidget,
} from '../../src/index';

const HOST = 'http://127.0.0.1:4173';
const WIDGET = 'http://127.0.0.1:4174';

type TestHost = Window & {
  testSdk: {
    createWidget: typeof createWidget;
  };
  widget: WidgetInstance;
  secondWidget: WidgetInstance;
  messages: WidgetEventMap['message'][];
  errors: string[];
  states: string[];
};

type TestFrame = Window & {
  testBridge: WidgetBridge;
};

const BASE: WidgetOptions = {
  id: 'integration-widget',
  url: WIDGET,
  container: '#widget-container',
  timeout: 3000,
};

test.beforeEach(async ({ page }) => {
  await page.goto(HOST);

  await page.waitForFunction(() => Boolean((window as unknown as TestHost).testSdk?.createWidget));
});

test('completes a real cross-origin handshake', async ({ page }) => {
  const state = await page.evaluate(async (options) => {
    const host = window as unknown as TestHost;

    host.widget = host.testSdk.createWidget(options);

    await host.widget.mount();

    return host.widget.state;
  }, BASE);

  expect(state).toBe('ready');

  await expect(page.locator('iframe[data-webforge-widget]')).toHaveCount(1);
});

test('delivers initial configuration', async ({ page }) => {
  await page.evaluate(
    async (options) => {
      const host = window as unknown as TestHost;

      host.widget = host.testSdk.createWidget(options);

      await host.widget.mount();
    },
    {
      ...BASE,
      config: {
        theme: 'dark',
        locale: 'hy',
      },
    },
  );

  await expect(page.frameLocator('iframe').locator('#config')).toHaveText(
    '{"theme":"dark","locale":"hy"}',
  );
});

test('delivers configuration updates', async ({ page }) => {
  await page.evaluate(
    async (options) => {
      const host = window as unknown as TestHost;

      host.widget = host.testSdk.createWidget(options);

      await host.widget.mount();

      host.widget.update({
        theme: 'light',
      });
    },
    {
      ...BASE,
      config: {
        theme: 'dark',
        locale: 'hy',
      },
    },
  );

  await expect(page.frameLocator('iframe').locator('#config')).toHaveText(
    '{"theme":"light","locale":"hy"}',
  );
});

test('receives custom widget events', async ({ page }) => {
  await page.evaluate(async (options) => {
    const host = window as unknown as TestHost;

    host.messages = [];

    host.widget = host.testSdk.createWidget(options);

    host.widget.on('message', (message) => {
      host.messages.push(message);
    });

    await host.widget.mount();
  }, BASE);

  const frame = page.frames().find((item) => item.url().startsWith(WIDGET));

  expect(frame).toBeDefined();

  await frame!.evaluate(() => {
    const widget = window as unknown as TestFrame;

    widget.testBridge.emit('booking.completed', { bookingId: '12345' });
  });

  await expect
    .poll(() => page.evaluate(() => (window as unknown as TestHost).messages))
    .toEqual([
      {
        name: 'booking.completed',
        data: {
          bookingId: '12345',
        },
      },
    ]);
});

test('resizes the iframe', async ({ page }) => {
  await page.evaluate(async (options) => {
    const host = window as unknown as TestHost;

    host.widget = host.testSdk.createWidget(options);

    await host.widget.mount();
  }, BASE);

  const frame = page.frames().find((item) => item.url().startsWith(WIDGET))!;

  await frame.evaluate(() => {
    (window as unknown as TestFrame).testBridge.resize(320, 480);
  });

  await expect(page.locator('iframe')).toHaveCSS('height', '480px');
});

test('clamps widget height', async ({ page }) => {
  await page.evaluate(
    async (options) => {
      const host = window as unknown as TestHost;

      host.widget = host.testSdk.createWidget(options);

      await host.widget.mount();
    },
    {
      ...BASE,
      minHeight: 200,
      maxHeight: 600,
    },
  );

  const frame = page.frames().find((item) => item.url().startsWith(WIDGET))!;

  await frame.evaluate(() => {
    (window as unknown as TestFrame).testBridge.resize(320, 5000);
  });

  await expect(page.locator('iframe')).toHaveCSS('height', '600px');

  await frame.evaluate(() => {
    (window as unknown as TestFrame).testBridge.resize(320, 10);
  });

  await expect(page.locator('iframe')).toHaveCSS('height', '200px');
});

test('supports independent widget instances', async ({ page }) => {
  const states = await page.evaluate(
    async (options) => {
      const host = window as unknown as TestHost;

      host.widget = host.testSdk.createWidget(options);

      host.secondWidget = host.testSdk.createWidget({
        ...options,
        id: 'second-widget',
        container: '#second-container',
        config: {
          locale: 'en',
        },
      });

      await Promise.all([host.widget.mount(), host.secondWidget.mount()]);

      return [host.widget.state, host.secondWidget.state];
    },
    {
      ...BASE,
      config: {
        locale: 'hy',
      },
    },
  );

  expect(states).toEqual(['ready', 'ready']);

  await expect(page.frameLocator('#widget-container iframe').locator('#config')).toHaveText(
    '{"locale":"hy"}',
  );

  await expect(page.frameLocator('#second-container iframe').locator('#config')).toHaveText(
    '{"locale":"en"}',
  );
});

test('rejects duplicate mounted IDs', async ({ page }) => {
  const result = await page.evaluate(async (options) => {
    const host = window as unknown as TestHost;

    host.widget = host.testSdk.createWidget(options);

    await host.widget.mount();

    const duplicate = host.testSdk.createWidget({
      ...options,
      container: '#second-container',
    });

    try {
      await duplicate.mount();

      return 'unexpected-success';
    } catch (error) {
      return (error as { code: string }).code;
    }
  }, BASE);

  expect(result).toBe('DUPLICATE_INSTANCE');

  await expect(page.locator('iframe')).toHaveCount(1);
});

test('cleans up after handshake timeout', async ({ page }) => {
  const result = await page.evaluate(
    async (options) => {
      const host = window as unknown as TestHost;

      host.widget = host.testSdk.createWidget(options);

      try {
        await host.widget.mount();

        return null;
      } catch (error) {
        return {
          code: (error as { code: string }).code,
          state: host.widget.state,
        };
      }
    },
    {
      ...BASE,
      url: WIDGET + '/?silent=1',
      timeout: 500,
    },
  );

  expect(result).toEqual({
    code: 'HANDSHAKE_TIMEOUT',
    state: 'error',
  });

  await expect(page.locator('iframe')).toHaveCount(0);
});

test('handles remote initialization failure', async ({ page }) => {
  const result = await page.evaluate(
    async (options) => {
      const host = window as unknown as TestHost;

      host.widget = host.testSdk.createWidget(options);

      try {
        await host.widget.mount();

        return null;
      } catch (error) {
        return {
          code: (error as { code: string }).code,
          state: host.widget.state,
        };
      }
    },
    {
      ...BASE,
      url: WIDGET + '/?fail=1',
    },
  );

  expect(result).toEqual({
    code: 'PROTOCOL_ERROR',
    state: 'error',
  });

  await expect(page.locator('iframe')).toHaveCount(0);
});

test('destroys the iframe and releases its ID', async ({ page }) => {
  const states = await page.evaluate(async (options) => {
    const host = window as unknown as TestHost;

    host.widget = host.testSdk.createWidget(options);

    await host.widget.mount();

    host.widget.destroy();

    host.secondWidget = host.testSdk.createWidget(options);

    await host.secondWidget.mount();

    return [host.widget.state, host.secondWidget.state];
  }, BASE);

  expect(states).toEqual(['destroyed', 'ready']);

  await expect(page.locator('iframe')).toHaveCount(1);
});

test('cancels an active handshake', async ({ page }) => {
  const result = await page.evaluate(
    async (options) => {
      const host = window as unknown as TestHost;

      host.widget = host.testSdk.createWidget(options);

      const mounting = host.widget.mount();

      await Promise.resolve();

      host.widget.destroy();

      try {
        await mounting;

        return null;
      } catch (error) {
        return {
          code: (error as { code: string }).code,
          state: host.widget.state,
        };
      }
    },
    {
      ...BASE,
      url: WIDGET + '/?silent=1',
    },
  );

  expect(result).toEqual({
    code: 'DESTROYED',
    state: 'destroyed',
  });

  await expect(page.locator('iframe')).toHaveCount(0);
});
