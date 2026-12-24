import { expect, test, type Page } from '@playwright/test';

const ids = ['counter-a', 'counter-b', 'calculator'];

const panel = (page: Page, id: string) => page.locator(`#panel-${id}`);

const frame = (page: Page, id: string) => panel(page, id).frameLocator('iframe');

const action = (page: Page, id: string, name: string) =>
  panel(page, id).locator(`[data-action="${name}"]`);

async function mountAll(page: Page) {
  await page.locator('#mount-all').click();

  await expect(page.locator('#active-count')).toHaveText('3');

  for (const id of ids) {
    await expect(panel(page, id).locator('.status')).toHaveAttribute('data-state', 'ready');
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/multi-widget/');

  await expect(page.locator('#event-log')).toContainText('SDK_LOADED');
});

test('loads three independent widget panels', async ({ page }) => {
  await expect(page.locator('#dashboard > section')).toHaveCount(3);

  await expect(page.locator('#active-count')).toHaveText('0');

  await expect(page.locator('#dashboard iframe')).toHaveCount(0);
});

test('mounts all three widgets concurrently', async ({ page }) => {
  await mountAll(page);

  await expect(page.locator('#dashboard iframe')).toHaveCount(3);

  for (const id of ids) {
    await expect(page.locator('#event-log')).toContainText(`[${id}] READY`);
  }
});

test('mounts a single widget independently', async ({ page }) => {
  await action(page, 'counter-a', 'mount').click();

  await expect(page.locator('#active-count')).toHaveText('1');

  await expect(panel(page, 'counter-a').locator('iframe')).toHaveCount(1);

  await expect(panel(page, 'counter-b').locator('iframe')).toHaveCount(0);
});

test('maintains independent counter values', async ({ page }) => {
  await mountAll(page);

  await frame(page, 'counter-a').locator('#increment').click();

  await expect(frame(page, 'counter-a').locator('#counter')).toHaveText('1');

  await expect(frame(page, 'counter-b').locator('#counter')).toHaveText('0');

  await frame(page, 'counter-b').locator('#increment').click();
  await frame(page, 'counter-b').locator('#increment').click();

  await expect(frame(page, 'counter-b').locator('#counter')).toHaveText('2');

  await expect(frame(page, 'counter-a').locator('#counter')).toHaveText('1');
});

test('routes events to the correct widget panel', async ({ page }) => {
  await mountAll(page);

  await frame(page, 'counter-a').locator('#increment').click();

  await expect(panel(page, 'counter-a').locator('[data-result]')).toContainText('counter.changed');

  await expect(panel(page, 'counter-b').locator('[data-result]')).toHaveText('No events received');

  await expect(page.locator('#event-log')).toContainText('[counter-a] EVENT');
});

test('runs the business calculator independently', async ({ page }) => {
  await mountAll(page);

  await frame(page, 'calculator').locator('#revenue').fill('2000000');

  await expect(panel(page, 'calculator').locator('[data-result]')).toContainText(
    '"profit": 1050000',
  );

  await expect(frame(page, 'counter-a').locator('#counter')).toHaveText('0');

  await expect(frame(page, 'counter-b').locator('#counter')).toHaveText('0');
});

test('updates the theme across all widgets', async ({ page }) => {
  await mountAll(page);

  await page.locator('#theme').selectOption('light');
  await page.locator('#update-all').click();

  for (const id of ids) {
    await expect(frame(page, id).locator('html')).toHaveAttribute('data-theme', 'light');
  }
});

test('updates only the selected widget', async ({ page }) => {
  await mountAll(page);

  await page.locator('#theme').selectOption('light');

  await action(page, 'counter-a', 'update').click();

  await expect(frame(page, 'counter-a').locator('html')).toHaveAttribute('data-theme', 'light');

  for (const id of ['counter-b', 'calculator']) {
    await expect(frame(page, id).locator('html')).toHaveAttribute('data-theme', 'dark');
  }
});

test('synchronizes locale across all widgets', async ({ page }) => {
  await mountAll(page);

  await page.locator('#locale').selectOption('hy-AM');
  await page.locator('#update-all').click();

  for (const id of ids) {
    await expect(frame(page, id).locator('html')).toHaveAttribute('lang', 'hy-AM');
  }
});

test('preserves widget state during global updates', async ({ page }) => {
  await mountAll(page);

  await frame(page, 'counter-a').locator('#increment').click();

  await frame(page, 'calculator').locator('#revenue').fill('2000000');

  await page.locator('#theme').selectOption('light');
  await page.locator('#update-all').click();

  for (const id of ids) {
    await expect(frame(page, id).locator('html')).toHaveAttribute('data-theme', 'light');
  }

  await expect(frame(page, 'counter-a').locator('#counter')).toHaveText('1');

  await expect(frame(page, 'calculator').locator('#revenue')).toHaveValue('2000000');
});

test('destroys one widget without affecting others', async ({ page }) => {
  await mountAll(page);

  await action(page, 'counter-a', 'destroy').click();

  await expect(page.locator('#active-count')).toHaveText('2');

  await expect(panel(page, 'counter-a').locator('iframe')).toHaveCount(0);

  await frame(page, 'counter-b').locator('#increment').click();

  await expect(frame(page, 'counter-b').locator('#counter')).toHaveText('1');

  await expect(panel(page, 'calculator').locator('.status')).toHaveAttribute('data-state', 'ready');
});

test('remounts a fresh independent instance', async ({ page }) => {
  await mountAll(page);

  await frame(page, 'counter-a').locator('#increment').click();

  await action(page, 'counter-a', 'destroy').click();
  await action(page, 'counter-a', 'mount').click();

  await expect(page.locator('#active-count')).toHaveText('3');

  await expect(frame(page, 'counter-a').locator('#counter')).toHaveText('0');
});

test('prevents duplicate instances on repeated mount all', async ({ page }) => {
  await mountAll(page);

  await page.locator('#mount-all').click();

  await expect(page.locator('#dashboard iframe')).toHaveCount(3);

  await expect(page.locator('#active-count')).toHaveText('3');
});

test('receives independent resize events', async ({ page }) => {
  await mountAll(page);

  for (const id of ids) {
    await expect(panel(page, id).locator('[data-height]')).toHaveText(/^\d+px$/);
  }
});

test('destroys all widgets and removes their frames', async ({ page }) => {
  await mountAll(page);

  await page.locator('#destroy-all').click();

  await expect(page.locator('#active-count')).toHaveText('0');

  await expect(page.locator('#dashboard iframe')).toHaveCount(0);

  for (const id of ids) {
    await expect(panel(page, id).locator('.status')).toHaveAttribute('data-state', 'destroyed');
  }
});

test('supports repeated dashboard lifecycle cycles', async ({ page }) => {
  for (let cycle = 0; cycle < 3; cycle++) {
    await mountAll(page);

    await page.locator('#destroy-all').click();

    await expect(page.locator('#dashboard iframe')).toHaveCount(0);
  }
});

test('clears the shared event log', async ({ page }) => {
  await page.locator('#clear-log').click();

  await expect(page.locator('#event-log')).toHaveText('');
});

test('does not overflow the host viewport', async ({ page }) => {
  await mountAll(page);

  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));

  expect(dimensions.content).toBeLessThanOrEqual(dimensions.width + 1);
});

test('navigates between all three demos', async ({ page }) => {
  await page.locator('nav a[href="/vanilla/"]').click();

  await expect(page).toHaveURL(/\/vanilla\/$/);

  await page.locator('nav a[href="/business-calculator/"]').click();

  await expect(page).toHaveURL(/\/business-calculator\/$/);

  await page.locator('nav a[href="/multi-widget/"]').click();

  await expect(page).toHaveURL(/\/multi-widget\/$/);

  await expect(page.locator('#event-log')).toContainText('SDK_LOADED');
});

test('completes dashboard lifecycle without uncaught errors', async ({ page }) => {
  const errors: string[] = [];

  page.on('pageerror', (error) => errors.push(error.message));

  await mountAll(page);

  await frame(page, 'counter-a').locator('#increment').click();

  await expect(panel(page, 'counter-a').locator('[data-result]')).toContainText('counter.changed');

  await page.locator('#theme').selectOption('light');
  await page.locator('#update-all').click();

  for (const id of ids) {
    await expect(frame(page, id).locator('html')).toHaveAttribute('data-theme', 'light');
  }

  await page.locator('#destroy-all').click();

  await expect(page.locator('#dashboard iframe')).toHaveCount(0);

  expect(errors).toEqual([]);
});
