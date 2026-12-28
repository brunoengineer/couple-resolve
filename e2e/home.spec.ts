import { expect, test } from '@playwright/test';

test.describe('Home (web build)', () => {
  test('loads under the GitHub Pages base path in English', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByText('Couple Resolve')).toBeVisible();
    await expect(page.getByText('Just for fun, not therapy.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start a debate' })).toBeDisabled();
  });

  test('loads in Portuguese for a pt-BR browser', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();
    await page.goto('./');
    await expect(page.getByText('Começar um debate')).toBeVisible();
    await context.close();
  });

  test('has no console errors on load', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto('./');
    await expect(page.getByText('Couple Resolve')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
