import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';

import type { WidgetInstance, WidgetBridge, createWidget } from '../../src/index';

const HOST = 'http://127.0.0.1:4173';
const WIDGET = 'http://127.0.0.1:4174';

type TestHost = Window & {
  testSdk: { createWidget: typeof createWidget };
  stressWidgets: WidgetInstance[];
};

type TestFrame = Window & {
  testBridge: WidgetBridge;
};

test.beforeEach(async ({ page }) => {
  await page.goto(HOST);

  await page.waitForFunction(() => Boolean((window as unknown as TestHost).testSdk?.createWidget));
});

async function mountWidgets(page: Page, count: number) {
  return page.evaluate(
    async ({ count, url }) => {
      const host = window as unknown as TestHost;

      host.stressWidgets = [];

      for (let index = 0; index < count; index++) {
        const widget = host.testSdk.createWidget({
          id: 'stress-' + index,
          url: url + '/?instance=' + index,
          container: '#widget-container',
          timeout: 15000,
          config: {
            index,
            theme: 'light',
          },
        });

        host.stressWidgets.push(widget);
      }

      await Promise.all(host.stressWidgets.map((widget) => widget.mount()));

      return host.stressWidgets.map((widget) => widget.state);
    },
    { count, url: WIDGET },
  );
}

async function destroyWidgets(page: Page) {
  return page.evaluate(() => {
    const host = window as unknown as TestHost;

    for (const widget of host.stressWidgets) {
      widget.destroy();
    }

    return host.stressWidgets.map((widget) => widget.state);
  });
}

for (const count of [10, 25]) {
  test('mounts ' + count + ' widgets concurrently', async ({ page }) => {
    const states = await mountWidgets(page, count);

    expect(states).toEqual(Array(count).fill('ready'));

    await expect(page.locator('#widget-container iframe')).toHaveCount(count);

    const destroyed = await destroyWidgets(page);

    expect(destroyed).toEqual(Array(count).fill('destroyed'));

    await expect(page.locator('#widget-container iframe')).toHaveCount(0);
  });
}

test('isolates updates across 20 widgets', async ({ page }) => {
  const count = 20;

  await mountWidgets(page, count);

  await page.evaluate(() => {
    const host = window as unknown as TestHost;

    host.stressWidgets.forEach((widget, index) => {
      widget.update({
        index,
        value: 'updated-' + index,
        theme: index % 2 === 0 ? 'dark' : 'light',
      });
    });
  });

  const frames = page.frames().filter((frame) => frame.url().startsWith(WIDGET));

  expect(frames).toHaveLength(count);

  await Promise.all(
    frames.map(async (frame) => {
      const index = Number(new URL(frame.url()).searchParams.get('instance'));

      await expect
        .poll(() =>
          frame.evaluate(() => {
            const bridge = (window as unknown as TestFrame).testBridge;

            return bridge.config;
          }),
        )
        .toEqual({
          index,
          value: 'updated-' + index,
          theme: index % 2 === 0 ? 'dark' : 'light',
        });
    }),
  );

  await destroyWidgets(page);

  await expect(page.locator('#widget-container iframe')).toHaveCount(0);
});

test('supports 100 sequential lifecycle cycles', async ({ page }) => {
  test.setTimeout(120000);

  const result = await page.evaluate(async (url) => {
    const host = window as unknown as TestHost;

    let completed = 0;

    for (let index = 0; index < 100; index++) {
      const widget = host.testSdk.createWidget({
        id: 'repeated-widget',
        url,
        container: '#widget-container',
        timeout: 15000,
        config: { cycle: index },
      });

      await widget.mount();

      if (widget.state !== 'ready') {
        throw new Error('Widget failed to become ready');
      }

      widget.destroy();

      if (document.querySelector('#widget-container iframe')) {
        throw new Error('Iframe was not removed');
      }

      completed++;
    }

    return completed;
  }, WIDGET);

  expect(result).toBe(100);

  await expect(page.locator('#widget-container iframe')).toHaveCount(0);
});

test('reuses IDs after bulk destruction', async ({ page }) => {
  const count = 15;

  for (let cycle = 0; cycle < 3; cycle++) {
    const states = await mountWidgets(page, count);

    expect(states).toEqual(Array(count).fill('ready'));

    await expect(page.locator('#widget-container iframe')).toHaveCount(count);

    const destroyed = await destroyWidgets(page);

    expect(destroyed).toEqual(Array(count).fill('destroyed'));

    await expect(page.locator('#widget-container iframe')).toHaveCount(0);
  }
});
