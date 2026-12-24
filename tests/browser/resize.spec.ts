import { test, expect } from '@playwright/test';

import type { Page, Frame } from '@playwright/test';

import type {
  WidgetInstance,
  WidgetOptions,
  WidgetDimensions,
  WidgetBridge,
  createWidget,
} from '../../src/index';

const HOST = 'http://127.0.0.1:4173';
const WIDGET = 'http://127.0.0.1:4174';

type ResizeHost = Window & {
  testSdk: {
    createWidget: typeof createWidget;
  };
  resizeWidget: WidgetInstance;
  resizeEvents: WidgetDimensions[];
};

type ResizeFrame = Window & {
  testBridge: WidgetBridge;
};

const BASE: WidgetOptions = {
  id: 'automatic-resize',
  url: WIDGET + '/?auto-resize=1',
  container: '#widget-container',
  timeout: 5000,
};

async function mount(page: Page, overrides: Partial<WidgetOptions> = {}) {
  await page.evaluate(
    async (options) => {
      const host = window as unknown as ResizeHost;

      host.resizeEvents = [];

      host.resizeWidget = host.testSdk.createWidget(options);

      host.resizeWidget.on('resize', (dimensions) => {
        host.resizeEvents.push(dimensions);
      });

      await host.resizeWidget.mount();
    },
    {
      ...BASE,
      ...overrides,
    },
  );
}

function getFrame(page: Page): Frame {
  const frame = page.frames().find((item) => item.url().startsWith(WIDGET));

  if (!frame) {
    throw new Error('Widget frame not found');
  }

  return frame;
}

async function setHeight(page: Page, height: number) {
  await getFrame(page).evaluate((value) => {
    document.getElementById('dynamic-content')!.style.height = value + 'px';
  }, height);
}

async function waitForFrames(page: Page) {
  await getFrame(page).evaluate(
    () =>
      new Promise<void>((resolve) => {
        let remaining = 5;

        function next() {
          remaining -= 1;

          if (remaining === 0) {
            resolve();
            return;
          }

          requestAnimationFrame(next);
        }

        requestAnimationFrame(next);
      }),
  );
}

async function eventCount(page: Page) {
  return page.evaluate(() => (window as unknown as ResizeHost).resizeEvents.length);
}

test.beforeEach(async ({ page }) => {
  await page.goto(HOST);

  await page.waitForFunction(() =>
    Boolean((window as unknown as ResizeHost).testSdk?.createWidget),
  );
});

test('automatically measures initial content', async ({ page }) => {
  await mount(page);

  await expect(page.locator('iframe')).toHaveCSS('height', '240px');
});

test('automatically grows with content', async ({ page }) => {
  await mount(page);

  await expect(page.locator('iframe')).toHaveCSS('height', '240px');

  await setHeight(page, 600);

  await expect(page.locator('iframe')).toHaveCSS('height', '600px');
});

test('automatically shrinks with content', async ({ page }) => {
  await mount(page);

  await setHeight(page, 700);

  await expect(page.locator('iframe')).toHaveCSS('height', '700px');

  await setHeight(page, 150);

  await expect(page.locator('iframe')).toHaveCSS('height', '150px');
});

test('respects maximum height', async ({ page }) => {
  await mount(page, {
    maxHeight: 400,
  });

  await setHeight(page, 1000);

  await expect(page.locator('iframe')).toHaveCSS('height', '400px');
});

test('respects minimum height', async ({ page }) => {
  await mount(page, {
    minHeight: 200,
  });

  await setHeight(page, 50);

  await expect(page.locator('iframe')).toHaveCSS('height', '200px');
});

test('deduplicates unchanged dimensions', async ({ page }) => {
  await mount(page);

  await expect(page.locator('iframe')).toHaveCSS('height', '240px');

  await waitForFrames(page);

  const before = await eventCount(page);

  expect(before).toBeGreaterThan(0);

  await setHeight(page, 240);
  await waitForFrames(page);

  expect(await eventCount(page)).toBe(before);
});

test('supports disabling host automatic resize', async ({ page }) => {
  await mount(page, {
    autoResize: false,
    minHeight: 180,
  });

  await setHeight(page, 800);
  await waitForFrames(page);

  await expect(page.locator('iframe')).toHaveCSS('height', '180px');

  expect(await eventCount(page)).toBe(0);
});

test('emits automatic resize events', async ({ page }) => {
  await mount(page);

  await setHeight(page, 520);

  await expect
    .poll(() => page.evaluate(() => (window as unknown as ResizeHost).resizeEvents.at(-1)?.height))
    .toBe(520);
});

test('stops automatic resizing after bridge destruction', async ({ page }) => {
  await mount(page);

  await expect(page.locator('iframe')).toHaveCSS('height', '240px');

  await waitForFrames(page);

  const before = await eventCount(page);

  await getFrame(page).evaluate(() => {
    (window as unknown as ResizeFrame).testBridge.destroy();
  });

  await setHeight(page, 900);
  await waitForFrames(page);

  await expect(page.locator('iframe')).toHaveCSS('height', '240px');

  expect(await eventCount(page)).toBe(before);
});

test('removes automatically resized widgets', async ({ page }) => {
  await mount(page);

  await expect(page.locator('iframe')).toHaveCSS('height', '240px');

  const state = await page.evaluate(() => {
    const host = window as unknown as ResizeHost;

    host.resizeWidget.destroy();

    return host.resizeWidget.state;
  });

  expect(state).toBe('destroyed');

  await expect(page.locator('iframe')).toHaveCount(0);
});

test('rejects an invalid resize root', async ({ page }) => {
  const result = await page.evaluate(
    async (options) => {
      const host = window as unknown as ResizeHost;

      host.resizeWidget = host.testSdk.createWidget(options);

      try {
        await host.resizeWidget.mount();
        return null;
      } catch (error) {
        return {
          code: (error as { code: string }).code,
          state: host.resizeWidget.state,
        };
      }
    },
    {
      ...BASE,
      url: WIDGET + '/?auto-resize=1&invalid-root=1',
    },
  );

  expect(result).toEqual({
    code: 'PROTOCOL_ERROR',
    state: 'error',
  });

  await expect(page.locator('iframe')).toHaveCount(0);
});
