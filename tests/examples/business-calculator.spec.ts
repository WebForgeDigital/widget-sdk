import { expect, test, type Page } from '@playwright/test';

const money = (value: number, currency = 'AMD', locale = 'en') =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);

const margin = (value: number, locale = 'en') =>
  new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value / 100);

const widget = (page: Page) => page.frameLocator('#widget-container iframe');

async function mount(page: Page) {
  await page.locator('#mount').click();

  await expect(page.locator('#status')).toHaveAttribute('data-state', 'ready');

  await expect(widget(page).locator('#status')).toHaveAttribute('data-state', 'ready');
}

async function update(page: Page) {
  await page.locator('#update').click();
}

test.beforeEach(async ({ page }) => {
  await page.goto('/business-calculator/');

  await expect(page.locator('#event-log')).toContainText('SDK_LOADED');
});

test('mounts the cross-origin calculator', async ({ page }) => {
  await mount(page);

  await expect(page.locator('#widget-container iframe')).toHaveAttribute(
    'src',
    'http://127.0.0.1:4301/business-calculator/',
  );

  await expect(page.locator('#event-log')).toContainText('READY');
});

test('calculates default operating results', async ({ page }) => {
  await mount(page);

  const frame = widget(page);

  await expect(frame.locator('#profit')).toHaveText(money(550000));

  await expect(frame.locator('#total-costs')).toHaveText(money(950000));

  await expect(frame.locator('#margin')).toHaveText(margin(36.6666666667));
});

test('recalculates after user input', async ({ page }) => {
  await mount(page);

  const frame = widget(page);

  await frame.locator('#revenue').fill('2000000');

  await expect(frame.locator('#profit')).toHaveText(money(1050000));

  await expect(frame.locator('#margin')).toHaveText(margin(52.5));
});

test('delivers calculation events to the host', async ({ page }) => {
  await mount(page);

  await widget(page).locator('#revenue').fill('2000000');

  await expect(page.locator('#event-log')).toContainText('calculator.changed');

  await expect(page.locator('#result')).toContainText('"profit": 1050000');
});

test('handles zero revenue', async ({ page }) => {
  await mount(page);

  const frame = widget(page);

  await frame.locator('#revenue').fill('0');

  await expect(frame.locator('#profit')).toHaveText(money(-950000));

  await expect(frame.locator('#margin')).toHaveText('—');
});

test('handles negative operating results', async ({ page }) => {
  await mount(page);

  const frame = widget(page);

  await frame.locator('#revenue').fill('100000');

  await expect(frame.locator('#profit')).toHaveText(money(-850000));

  await expect(frame.locator('#margin')).toHaveText(margin(-850));
});

test('handles decimal amounts precisely', async ({ page }) => {
  await mount(page);

  const frame = widget(page);

  await frame.locator('#revenue').fill('0.3');
  await frame.locator('#fixed-costs').fill('0.1');
  await frame.locator('#variable-costs').fill('0.2');

  await expect(frame.locator('#profit')).toHaveText(money(0));
  await expect(frame.locator('#margin')).toHaveText(margin(0));
});

test('rejects invalid input and preserves last valid result', async ({ page }) => {
  await mount(page);

  const frame = widget(page);

  await frame.locator('#revenue').fill('-100');

  await expect(frame.locator('#validation-error')).toBeVisible();

  await expect(frame.locator('#revenue')).toHaveAttribute('aria-invalid', 'true');

  await expect(frame.locator('#profit')).toHaveText(money(550000));

  await frame.locator('#revenue').fill('2000000');

  await expect(frame.locator('#validation-error')).toBeHidden();

  await expect(frame.locator('#profit')).toHaveText(money(1050000));
});

test('resets values and delivers reset events', async ({ page }) => {
  await mount(page);

  const frame = widget(page);

  await frame.locator('#revenue').fill('2000000');
  await frame.locator('#reset').click();

  await expect(frame.locator('#revenue')).toHaveValue('1500000');

  await expect(frame.locator('#profit')).toHaveText(money(550000));

  await expect(page.locator('#event-log')).toContainText('calculator.reset');
});

test('applies host monetary updates', async ({ page }) => {
  await mount(page);

  const frame = widget(page);
  const errors: string[] = [];

  page.on('pageerror', (error) => errors.push(error.message));

  try {
    await page.locator('#revenue').fill('3000000');

    await expect(page.locator('#revenue')).toHaveValue('3000000');

    await update(page);

    await expect(page.locator('#event-log')).toContainText('UPDATE_SENT');

    await expect(page.locator('#configuration')).toContainText('"revenue": 3000000');

    await expect(frame.locator('#revenue')).toHaveValue('3000000');

    await expect(frame.locator('#profit')).toHaveText(money(2050000));
  } catch (error) {
    console.log('===== FAILURE DIAGNOSTICS =====');

    console.log(
      JSON.stringify(
        {
          hostRevenue: await page.locator('#revenue').inputValue(),
          hostStatus: await page.locator('#status').textContent(),
          hostConfiguration: await page.locator('#configuration').textContent(),
          hostLog: await page.locator('#event-log').textContent(),
          widgetRevenue: await frame.locator('#revenue').inputValue(),
          widgetStatus: await frame.locator('#status').textContent(),
          widgetProfit: await frame.locator('#profit').textContent(),
          pageErrors: errors,
        },
        null,
        2,
      ),
    );

    throw error;
  }
});

test('resets to latest host-provided defaults', async ({ page }) => {
  await mount(page);

  await page.locator('#revenue').fill('3000000');
  await update(page);

  const frame = widget(page);

  await expect(frame.locator('#revenue')).toHaveValue('3000000');

  await frame.locator('#revenue').fill('4000000');
  await frame.locator('#reset').click();

  await expect(frame.locator('#revenue')).toHaveValue('3000000');
});

test('preserves user values when changing theme', async ({ page }) => {
  await mount(page);

  const frame = widget(page);

  await frame.locator('#revenue').fill('2000000');

  await page.locator('#theme').selectOption('light');
  await update(page);

  await expect(frame.locator('html')).toHaveAttribute('data-theme', 'light');

  await expect(frame.locator('#revenue')).toHaveValue('2000000');

  await expect(frame.locator('#profit')).toHaveText(money(1050000));
});

test('localizes Armenian and preserves user values', async ({ page }) => {
  await mount(page);

  const frame = widget(page);

  await frame.locator('#revenue').fill('2000000');

  await page.locator('#locale').selectOption('hy-AM');
  await update(page);

  await expect(frame.locator('html')).toHaveAttribute('lang', 'hy-AM');

  await expect(frame.locator('#title')).toHaveText('Բիզնես հաշվիչ');

  await expect(frame.locator('#revenue')).toHaveValue('2000000');
});

test('localizes Russian', async ({ page }) => {
  await mount(page);

  await page.locator('#locale').selectOption('ru');
  await update(page);

  const frame = widget(page);

  await expect(frame.locator('html')).toHaveAttribute('lang', 'ru');

  await expect(frame.locator('#title')).toHaveText('Бизнес-калькулятор');
});

test('changes currency without converting amounts', async ({ page }) => {
  await mount(page);

  const frame = widget(page);

  for (const currency of ['USD', 'EUR']) {
    await page.locator('#currency').selectOption(currency);
    await update(page);

    await expect(frame.locator('#profit')).toHaveText(money(550000, currency));

    await expect(frame.locator('#revenue')).toHaveValue('1500000');
  }
});

test('automatically resizes when toggling cost breakdown', async ({ page }) => {
  await mount(page);

  const frame = widget(page);
  const iframe = page.locator('#widget-container iframe');

  const height = async () =>
    iframe.evaluate((element) => Math.round(element.getBoundingClientRect().height));

  await expect.poll(async () => page.locator('#height').textContent()).not.toBe('--');

  const expanded = await height();

  await page.locator('#show-breakdown').uncheck();
  await update(page);

  await expect(frame.locator('#breakdown')).toBeHidden();

  await expect.poll(height).toBeLessThan(expanded);

  await page.locator('#show-breakdown').check();
  await update(page);

  await expect(frame.locator('#breakdown')).toBeVisible();

  await expect.poll(height).toBeGreaterThanOrEqual(expanded - 1);
});

test('rejects invalid host updates', async ({ page }) => {
  await mount(page);

  await page.locator('#revenue').fill('-1');
  await update(page);

  await expect(page.locator('#validation-error')).toBeVisible();

  await expect(widget(page).locator('#revenue')).toHaveValue('1500000');

  await expect(page.locator('#status')).toHaveAttribute('data-state', 'ready');
});

test('destroys and remounts a fresh calculator', async ({ page }) => {
  await mount(page);

  await widget(page).locator('#revenue').fill('2000000');

  await page.locator('#destroy').click();

  await expect(page.locator('#widget-container iframe')).toHaveCount(0);

  await expect(page.locator('#status')).toHaveAttribute('data-state', 'destroyed');

  await mount(page);

  await expect(widget(page).locator('#revenue')).toHaveValue('1500000');
});

test('does not overflow the host or widget viewport', async ({ page }) => {
  await mount(page);

  const hostDimensions = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));

  expect(hostDimensions.content).toBeLessThanOrEqual(hostDimensions.width + 1);

  const frameDimensions = await widget(page)
    .locator('html')
    .evaluate((element) => ({
      width: element.clientWidth,
      content: element.scrollWidth,
    }));

  expect(frameDimensions.content).toBeLessThanOrEqual(frameDimensions.width + 1);
});

test('completes lifecycle without uncaught errors', async ({ page }) => {
  const errors: string[] = [];

  page.on('pageerror', (error) => errors.push(error.message));

  await mount(page);

  await widget(page).locator('#revenue').fill('2000000');

  await expect(page.locator('#result')).toContainText('"profit": 1050000');

  await page.locator('#theme').selectOption('light');
  await update(page);

  await expect(widget(page).locator('html')).toHaveAttribute('data-theme', 'light');

  await page.locator('#destroy').click();

  await expect(page.locator('#widget-container iframe')).toHaveCount(0);

  expect(errors).toEqual([]);
});
