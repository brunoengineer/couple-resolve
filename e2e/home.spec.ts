import { expect, test } from '@playwright/test';

import { setupCouple } from './helpers';

test.describe('First visit and Home (web build)', () => {
  test('a new couple sets up names, then sees Home', async ({ page }) => {
    await setupCouple(page);
    await expect(page.getByText('Ana')).toBeVisible();
    await expect(page.getByText('Bia')).toBeVisible();
    await expect(page.getByText('Judgy', { exact: true })).toBeVisible();
    await expect(page.getByTestId('tagline')).not.toBeEmpty();
    await expect(page.getByText(/therapy/i)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Start a debate' })).toBeEnabled();
  });

  test('the funny line under the name stays readable, then changes (7–13 s)', async ({ page }) => {
    test.setTimeout(45_000);
    await setupCouple(page);
    const tagline = page.getByTestId('tagline');
    // Wait for the first line to finish fading in before reading it.
    await expect(tagline).toHaveText(/\S.{10,}/);
    const first = (await tagline.textContent())!.trim();
    await page.waitForTimeout(5_000);
    await expect(tagline).toHaveText(first); // still there after 5 s
    await expect(tagline).not.toHaveText(first, { timeout: 12_000 });
    await expect(tagline).toHaveText(/\S.{10,}/);
  });

  test('names are remembered after reloading the page', async ({ page }) => {
    await setupCouple(page);
    await page.reload();
    await expect(page.getByText('Scoreboard')).toBeVisible();
    await expect(page.getByText('Bia')).toBeVisible();
  });

  test('setup is in Portuguese for a pt-BR browser', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'pt-BR' });
    const page = await context.newPage();
    await page.goto('./');
    await expect(page.getByText('Quem vai debater?')).toBeVisible();
    await context.close();
  });

  test('has no console errors on load', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
    page.on('pageerror', (err) => errors.push(err.message));
    await setupCouple(page);
    expect(errors).toEqual([]);
  });
});
