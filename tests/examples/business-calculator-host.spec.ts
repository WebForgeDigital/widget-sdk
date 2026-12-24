import { expect, test } from '@playwright/test';

test.describe('Business Calculator Host', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/business-calculator/');

    await expect(page.locator('#event-log')).toContainText('SDK_LOADED');
  });

  test('loads the calculator host application', async ({ page }) => {
    await expect(page.locator('h1')).toHaveText('Business Calculator Integration');

    await expect(page.locator('#status')).toHaveAttribute('data-state', 'idle');
  });

  test('provides default monetary values', async ({ page }) => {
    await expect(page.locator('#revenue')).toHaveValue('1500000');

    await expect(page.locator('#fixed-costs')).toHaveValue('350000');

    await expect(page.locator('#variable-costs')).toHaveValue('600000');
  });

  test('provides default environment configuration', async ({ page }) => {
    await expect(page.locator('#theme')).toHaveValue('dark');
    await expect(page.locator('#locale')).toHaveValue('en');
    await expect(page.locator('#currency')).toHaveValue('AMD');

    await expect(page.locator('#show-breakdown')).toBeChecked();
  });

  test('provides correct initial lifecycle controls', async ({ page }) => {
    await expect(page.locator('#mount')).toBeEnabled();
    await expect(page.locator('#update')).toBeDisabled();
    await expect(page.locator('#destroy')).toBeDisabled();

    await expect(page.locator('#widget-container iframe')).toHaveCount(0);
  });

  test('does not display unsent configuration', async ({ page }) => {
    await expect(page.locator('#configuration')).toHaveText('{}');

    await expect(page.locator('#result')).toHaveText('No result received');

    await expect(page.locator('#height')).toHaveText('--');
  });

  for (const [field, value] of [
    ['revenue', '-100'],
    ['fixed-costs', '1.234'],
    ['variable-costs', '1000000001'],
  ]) {
    test(`rejects invalid ${field} before mounting`, async ({ page }) => {
      await page.locator(`#${field}`).fill(value!);

      await page.locator('#mount').click();

      await expect(page.locator('#validation-error')).toBeVisible();

      await expect(page.locator('#event-log')).toContainText('INVALID_CONFIGURATION');

      await expect(page.locator('#widget-container iframe')).toHaveCount(0);

      await expect(page.locator('#status')).toHaveAttribute('data-state', 'idle');
    });
  }

  test('clears validation feedback after editing input', async ({ page }) => {
    await page.locator('#revenue').fill('invalid');
    await page.locator('#mount').click();

    await expect(page.locator('#validation-error')).toBeVisible();

    await page.locator('#revenue').fill('1500000');

    await expect(page.locator('#validation-error')).toBeHidden();
  });

  test('clears the event log', async ({ page }) => {
    await page.locator('#clear-log').click();

    await expect(page.locator('#event-log')).toBeEmpty();
  });

  test('does not overflow the viewport', async ({ page }) => {
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth,
    }));

    expect(dimensions.content).toBeLessThanOrEqual(dimensions.viewport + 1);
  });

  test('initializes without uncaught JavaScript errors', async ({ page }) => {
    const errors: string[] = [];

    page.on('pageerror', (error) => {
      errors.push(error.message);
    });

    await page.reload();

    await expect(page.locator('#event-log')).toContainText('SDK_LOADED');

    expect(errors).toEqual([]);
  });
});
