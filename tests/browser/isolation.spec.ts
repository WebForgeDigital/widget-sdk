import { test, expect } from '@playwright/test';

const HOST = 'http://127.0.0.1:4173';
const WIDGET = 'http://127.0.0.1:4174';

test.beforeEach(async ({ page }) => {
  await page.goto(HOST);

  await page.waitForFunction(() => Boolean(window.testSdk));

  await page.evaluate((url) => {
    window.testSdk
      .createWidgetFrame({
        url,
        container: '#widget-container',
      })
      .attach();
  }, WIDGET);

  await expect(page.frameLocator('iframe').locator('h1')).toBeVisible();
});

test('isolates host CSS selectors', async ({ page }) => {
  const heading = page.frameLocator('iframe').locator('h1');

  const before = await heading.evaluate((element) => getComputedStyle(element).color);

  await page.addStyleTag({
    content: `
      h1 {
        color: rgb(255, 0, 0) !important;
        display: none !important;
      }
    `,
  });

  await expect(heading).toBeVisible();
  await expect(heading).toHaveCSS('color', before);
});

test('isolates aggressive host CSS resets', async ({ page }) => {
  const heading = page.frameLocator('iframe').locator('h1');

  const before = await heading.evaluate((element) => ({
    fontSize: getComputedStyle(element).fontSize,
    marginTop: getComputedStyle(element).marginTop,
  }));

  await page.addStyleTag({
    content: `
      html, body, h1, pre, div {
        margin: 0 !important;
        padding: 0 !important;
        font-size: 8px !important;
      }
    `,
  });

  await expect(heading).toHaveCSS('font-size', before.fontSize);

  await expect(heading).toHaveCSS('margin-top', before.marginTop);
});

test('isolates inherited host fonts', async ({ page }) => {
  const heading = page.frameLocator('iframe').locator('h1');

  const before = await heading.evaluate((element) => getComputedStyle(element).fontFamily);

  await page.addStyleTag({
    content: `
      body {
        font-family: monospace !important;
      }
    `,
  });

  await expect(heading).toHaveCSS('font-family', before);
});

test('isolates host CSS custom properties', async ({ page }) => {
  await page.addStyleTag({
    content: `
      :root {
        --webforge-primary: rgb(255, 0, 0);
      }
    `,
  });

  const hostValue = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--webforge-primary').trim(),
  );

  const widgetValue = await page
    .frameLocator('iframe')
    .locator('html')
    .evaluate((element) => getComputedStyle(element).getPropertyValue('--webforge-primary').trim());

  expect(hostValue).toBe('rgb(255, 0, 0)');
  expect(widgetValue).toBe('');
});

test('prevents widget CSS from affecting host elements', async ({ page }) => {
  await page.evaluate(() => {
    const heading = document.createElement('h1');
    heading.id = 'host-heading';
    heading.textContent = 'Host heading';
    document.body.appendChild(heading);
  });

  const hostHeading = page.locator('#host-heading');

  const before = await hostHeading.evaluate((element) => getComputedStyle(element).color);

  const frame = page.frames().find((item) => item.url().startsWith(WIDGET))!;

  await frame.addStyleTag({
    content: `
      h1 {
        color: rgb(255, 0, 0) !important;
      }
    `,
  });

  await expect(page.frameLocator('iframe').locator('h1')).toHaveCSS('color', 'rgb(255, 0, 0)');

  await expect(hostHeading).toHaveCSS('color', before);
});

test('isolates widget CSS custom properties from host', async ({ page }) => {
  const frame = page.frames().find((item) => item.url().startsWith(WIDGET))!;

  await frame.addStyleTag({
    content: `
      :root {
        --widget-accent: rgb(0, 255, 0);
      }
    `,
  });

  const widgetValue = await frame.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--widget-accent').trim(),
  );

  const hostValue = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--widget-accent').trim(),
  );

  expect(widgetValue).toBe('rgb(0, 255, 0)');
  expect(hostValue).toBe('');
});

test('isolates styles between widget instances', async ({ page }) => {
  await page.evaluate((url) => {
    window.testSdk
      .createWidgetFrame({
        url: url + '/?instance=second',
        container: '#second-container',
      })
      .attach();
  }, WIDGET);

  const firstHeading = page.frameLocator('#widget-container iframe').locator('h1');

  const secondHeading = page.frameLocator('#second-container iframe').locator('h1');

  await expect(secondHeading).toBeVisible();

  const before = await secondHeading.evaluate((element) => getComputedStyle(element).color);

  const firstFrame = page
    .frames()
    .find((item) => item.url().startsWith(WIDGET) && !item.url().includes('instance=second'))!;

  await firstFrame.addStyleTag({
    content: `
      h1 {
        color: rgb(255, 0, 0) !important;
      }
    `,
  });

  await expect(firstHeading).toHaveCSS('color', 'rgb(255, 0, 0)');

  await expect(secondHeading).toHaveCSS('color', before);
});

test('isolates widget DOM from host document queries', async ({ page }) => {
  const result = await page.evaluate(() => ({
    hostCanFindWidgetHeading: document.querySelector('h1') !== null,

    hostCanFindWidgetConfig: document.querySelector('#config') !== null,
  }));

  expect(result).toEqual({
    hostCanFindWidgetHeading: false,
    hostCanFindWidgetConfig: false,
  });

  await expect(page.frameLocator('iframe').locator('h1')).toHaveText('WebForge Test Widget');
});
