import { expect, test, type Page } from '@playwright/test';

const HOST = 'http://127.0.0.1:4300';
const WIDGET = 'http://127.0.0.1:4301';

async function mount(page: Page) {
  await page.locator('#mount').click();

  await expect(page.locator('#status')).toHaveAttribute('data-state', 'ready');

  const frame = page.frameLocator('#widget-container iframe');

  await expect(frame.locator('#status')).toHaveAttribute('data-state', 'ready');

  return frame;
}

test.beforeEach(async ({ page }) => {
  await page.goto('/vanilla/');

  await expect(page.locator('#event-log')).toContainText('SDK_LOADED');
});

test('loads the host application', async ({ page }) => {
  await expect(page.locator('h1')).toHaveText('Vanilla JavaScript Integration');

  await expect(page.locator('#status')).toHaveText('idle');
  await expect(page.locator('#mount')).toBeEnabled();
  await expect(page.locator('#update')).toBeDisabled();
  await expect(page.locator('#destroy')).toBeDisabled();
});

test('mounts a cross-origin widget', async ({ page }) => {
  await mount(page);

  await expect(page.locator('#widget-container iframe')).toHaveAttribute(
    'src',
    `${WIDGET}/vanilla/`,
  );

  expect(new URL(page.url()).origin).toBe(HOST);

  await expect(page.locator('#event-log')).toContainText('READY');
  await expect(page.locator('#mount')).toBeDisabled();
  await expect(page.locator('#update')).toBeEnabled();
});

test('delivers initial configuration', async ({ page }) => {
  await page.locator('#message').fill('Initial configuration');

  const frame = await mount(page);

  await expect(frame.locator('#message')).toHaveText('Initial configuration');
});

test('updates widget configuration', async ({ page }) => {
  const frame = await mount(page);

  await page.locator('#message').fill('Updated configuration');
  await page.locator('#update').click();

  await expect(frame.locator('#message')).toHaveText('Updated configuration');

  await expect(page.locator('#event-log')).toContainText('UPDATE_SENT');
});

test('receives counter events', async ({ page }) => {
  const frame = await mount(page);

  await frame.locator('#increment').click();
  await frame.locator('#increment').click();

  await expect(frame.locator('#counter')).toHaveText('2');

  await expect(page.locator('#event-log')).toContainText('counter.changed');

  await expect(page.locator('#event-log')).toContainText('"value":2');
});

test('resets the counter', async ({ page }) => {
  const frame = await mount(page);

  await frame.locator('#increment').click();
  await frame.locator('#reset').click();

  await expect(frame.locator('#counter')).toHaveText('0');

  await expect(page.locator('#event-log')).toContainText('"action":"reset"');
});

test('synchronizes the light theme', async ({ page }) => {
  const frame = await mount(page);

  await page.locator('#theme').selectOption('light');
  await page.locator('#update').click();

  await expect(frame.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('synchronizes the dark theme', async ({ page }) => {
  await page.locator('#theme').selectOption('light');

  const frame = await mount(page);

  await page.locator('#theme').selectOption('dark');
  await page.locator('#update').click();

  await expect(frame.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('synchronizes Armenian locale', async ({ page }) => {
  const frame = await mount(page);

  await page.locator('#locale').selectOption('hy-AM');
  await page.locator('#update').click();

  await expect(frame.locator('html')).toHaveAttribute('lang', 'hy-AM');

  await expect(frame.locator('#increment')).toHaveText('Ավելացնել');
});

test('synchronizes Russian locale', async ({ page }) => {
  const frame = await mount(page);

  await page.locator('#locale').selectOption('ru');
  await page.locator('#update').click();

  await expect(frame.locator('html')).toHaveAttribute('lang', 'ru');

  await expect(frame.locator('#increment')).toHaveText('Увеличить');
});

test('supports Arabic RTL direction', async ({ page }) => {
  const frame = await mount(page);

  await page.locator('#locale').selectOption('ar');
  await page.locator('#update').click();

  await expect(frame.locator('html')).toHaveAttribute('lang', 'ar');
  await expect(frame.locator('html')).toHaveAttribute('dir', 'rtl');

  await page.locator('#locale').selectOption('en');
  await page.locator('#update').click();

  await expect(frame.locator('html')).toHaveAttribute('dir', 'ltr');
});

test('automatically expands and shrinks the iframe', async ({ page }) => {
  const frame = await mount(page);
  const iframe = page.locator('#widget-container iframe');

  await expect(page.locator('#height')).toHaveText(/^\d+px$/);

  const getHeight = () => iframe.evaluate((element) => element.getBoundingClientRect().height);

  const initial = await getHeight();

  await frame.locator('#toggle-details').click();
  await expect(frame.locator('#details')).toBeVisible();

  await expect.poll(getHeight).toBeGreaterThan(initial);

  const expanded = await getHeight();

  await frame.locator('#toggle-details').click();
  await expect(frame.locator('#details')).toBeHidden();

  await expect.poll(getHeight).toBeLessThan(expanded);
});

test('destroys the widget and removes the iframe', async ({ page }) => {
  await mount(page);

  await page.locator('#destroy').click();

  await expect(page.locator('#status')).toHaveText('destroyed');

  await expect(page.locator('#widget-container iframe')).toHaveCount(0);

  await expect(page.locator('#mount')).toBeEnabled();
  await expect(page.locator('#update')).toBeDisabled();
});

test('mounts a fresh instance after destruction', async ({ page }) => {
  const first = await mount(page);

  await first.locator('#increment').click();
  await expect(first.locator('#counter')).toHaveText('1');

  await page.locator('#destroy').click();

  const second = await mount(page);

  await expect(second.locator('#counter')).toHaveText('0');

  await expect(page.locator('#widget-container iframe')).toHaveCount(1);
});

test('clears the event log', async ({ page }) => {
  await page.locator('#clear-log').click();

  await expect(page.locator('#event-log')).toBeEmpty();
});

test('does not overflow the host viewport', async ({ page }) => {
  await mount(page);

  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
  });

  expect(overflow).toBe(false);
});

test('renders configuration messages as plain text', async ({ page }) => {
  const message = '<img src=x onerror=alert(1)>';

  await page.locator('#message').fill(message);

  const frame = await mount(page);

  await expect(frame.locator('#message')).toHaveText(message);
  await expect(frame.locator('#message img')).toHaveCount(0);
});

test('completes the lifecycle without uncaught errors', async ({ page }) => {
  const errors: string[] = [];

  page.on('pageerror', (error) => {
    errors.push(error.message);
  });

  await page.reload();

  const frame = await mount(page);

  await frame.locator('#increment').click();

  await page.locator('#theme').selectOption('light');
  await page.locator('#update').click();

  await expect(frame.locator('html')).toHaveAttribute('data-theme', 'light');

  await page.locator('#destroy').click();

  await expect(page.locator('#status')).toHaveText('destroyed');

  expect(errors).toEqual([]);
});
