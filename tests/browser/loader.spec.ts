import { test, expect } from '@playwright/test';

import type { createWidgetFrame, resolveContainer, LoadedWidget } from '../../src/core/loader';

declare global {
  interface Window {
    testSdk: {
      createWidgetFrame: typeof createWidgetFrame;
      resolveContainer: typeof resolveContainer;
    };

    testFrame?: LoadedWidget;
  }
}

const HOST_URL = 'http://127.0.0.1:4173';
const WIDGET_URL = 'http://127.0.0.1:4174';

test.beforeEach(async ({ page }) => {
  await page.goto(HOST_URL);

  await page.waitForFunction(() => Boolean(window.testSdk));
});

test('mounts a cross-origin widget', async ({ page }) => {
  await page.evaluate((url) => {
    const frame = window.testSdk.createWidgetFrame({
      url,
      container: '#widget-container',
    });

    frame.attach();
  }, WIDGET_URL);

  const iframe = page.locator('#widget-container iframe');

  await expect(iframe).toHaveCount(1);

  await expect(page.frameLocator('iframe').locator('h1')).toHaveText('WebForge Test Widget');
});

test('sets secure iframe attributes', async ({ page }) => {
  await page.evaluate((url) => {
    window.testSdk
      .createWidgetFrame({
        url,
        container: '#widget-container',
      })
      .attach();
  }, WIDGET_URL);

  const iframe = page.locator('iframe');

  await expect(iframe).toHaveAttribute('sandbox', 'allow-scripts allow-same-origin');

  await expect(iframe).toHaveAttribute('referrerpolicy', 'no-referrer');
});

test('supports custom accessibility titles', async ({ page }) => {
  await page.evaluate((url) => {
    window.testSdk
      .createWidgetFrame({
        url,
        container: '#widget-container',
        title: 'Restaurant booking',
      })
      .attach();
  }, WIDGET_URL);

  await expect(page.locator('iframe')).toHaveAttribute('title', 'Restaurant booking');
});

test('supports custom minimum height', async ({ page }) => {
  await page.evaluate((url) => {
    window.testSdk
      .createWidgetFrame({
        url,
        container: '#widget-container',
        minHeight: 350,
      })
      .attach();
  }, WIDGET_URL);

  await expect(page.locator('iframe')).toHaveCSS('min-height', '350px');
});

test('supports HTMLElement containers', async ({ page }) => {
  await page.evaluate((url) => {
    const container = document.getElementById('widget-container')!;

    window.testSdk
      .createWidgetFrame({
        url,
        container,
      })
      .attach();
  }, WIDGET_URL);

  await expect(page.locator('#widget-container iframe')).toHaveCount(1);
});

test('does not attach duplicate frames', async ({ page }) => {
  await page.evaluate((url) => {
    const frame = window.testSdk.createWidgetFrame({
      url,
      container: '#widget-container',
    });

    frame.attach();
    frame.attach();
    frame.attach();
  }, WIDGET_URL);

  await expect(page.locator('iframe')).toHaveCount(1);
});

test('removes the iframe on destroy', async ({ page }) => {
  await page.evaluate((url) => {
    const frame = window.testSdk.createWidgetFrame({
      url,
      container: '#widget-container',
    });

    frame.attach();
    window.testFrame = frame;
  }, WIDGET_URL);

  await expect(page.locator('iframe')).toHaveCount(1);

  await page.evaluate(() => {
    window.testFrame?.destroy();
    window.testFrame?.destroy();
  });

  await expect(page.locator('iframe')).toHaveCount(0);
});

test('rejects attachment after destruction', async ({ page }) => {
  const code = await page.evaluate((url) => {
    const frame = window.testSdk.createWidgetFrame({
      url,
      container: '#widget-container',
    });

    frame.destroy();

    try {
      frame.attach();
      return null;
    } catch (error) {
      return (error as { code: string }).code;
    }
  }, WIDGET_URL);

  expect(code).toBe('DESTROYED');
});

test('rejects missing containers', async ({ page }) => {
  const code = await page.evaluate((url) => {
    try {
      window.testSdk.createWidgetFrame({
        url,
        container: '#missing-container',
      });

      return null;
    } catch (error) {
      return (error as { code: string }).code;
    }
  }, WIDGET_URL);

  expect(code).toBe('INVALID_CONTAINER');
});

test('rejects same-origin widgets', async ({ page }) => {
  const code = await page.evaluate(() => {
    try {
      window.testSdk.createWidgetFrame({
        url: window.location.origin,
        container: '#widget-container',
      });

      return null;
    } catch (error) {
      return (error as { code: string }).code;
    }
  });

  expect(code).toBe('SECURITY_VIOLATION');
});

test('supports independent widget instances', async ({ page }) => {
  await page.evaluate((url) => {
    const first = window.testSdk.createWidgetFrame({
      url,
      container: '#widget-container',
    });

    const second = window.testSdk.createWidgetFrame({
      url,
      container: '#second-container',
    });

    first.attach();
    second.attach();

    first.destroy();
  }, WIDGET_URL);

  await expect(page.locator('#widget-container iframe')).toHaveCount(0);

  await expect(page.locator('#second-container iframe')).toHaveCount(1);
});

test('enforces cross-origin DOM isolation', async ({ page }) => {
  await page.evaluate((url) => {
    window.testSdk
      .createWidgetFrame({
        url,
        container: '#widget-container',
      })
      .attach();
  }, WIDGET_URL);

  await expect(page.frameLocator('iframe').locator('h1')).toBeVisible();

  const isolated = await page.evaluate(() => {
    const iframe = document.querySelector('iframe')!;

    try {
      void iframe.contentWindow!.document;
      return false;
    } catch (error) {
      return error instanceof DOMException && error.name === 'SecurityError';
    }
  });

  expect(isolated).toBe(true);
});
