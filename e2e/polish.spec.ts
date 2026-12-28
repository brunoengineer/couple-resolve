import { expect, test } from '@playwright/test';

import { mockJudge, playBothTurns, revealWinner, setupCouple, VERDICT } from './helpers';

test.describe('Polish (web build)', () => {
  test('is installable: manifest linked, valid, with loadable icons', async ({ page, request }) => {
    await page.goto('./');
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBe('/couple-resolve/manifest.json');

    const res = await request.get(href!);
    expect(res.ok()).toBe(true);
    const manifest = await res.json();
    expect(manifest).toMatchObject({
      display: 'standalone',
      start_url: '/couple-resolve/',
      scope: '/couple-resolve/',
      theme_color: '#E8466C',
    });
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(
      expect.arrayContaining(['192x192', '512x512']),
    );
    for (const icon of manifest.icons) {
      const img = await request.get(icon.src);
      expect(img.ok(), icon.src).toBe(true);
      expect(img.headers()['content-type']).toContain('image/png');
    }
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#E8466C');
  });

  test('the full reveal with sounds and confetti runs without browser errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
    page.on('pageerror', (err) => errors.push(err.message));

    await mockJudge(page, { status: 200, body: VERDICT });
    await setupCouple(page);
    await playBothTurns(page);
    await expect(page.getByTestId('swinging-bar')).toHaveCount(0);
    await revealWinner(page);
    await expect(page.getByText('Ana wins!')).toBeVisible();
    await expect(page.getByTestId('confetti')).toBeAttached();
    await expect(page.getByText('55%')).toBeVisible({ timeout: 4000 }); // counted up to the real split
    await expect(page.getByText('45%')).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('settings: privacy notice, and switches remembered after reload', async ({ page }) => {
    await setupCouple(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByText(/saved only on this device/)).toBeVisible();

    const sound = page.getByRole('switch', { name: 'Sound effects' });
    await expect(sound).toBeChecked();
    await sound.click();
    await expect(sound).not.toBeChecked();

    // Reloading reopens the Settings page itself (deep link), with the switch still off.
    await page.reload();
    await expect(page).toHaveURL(/\/couple-resolve\/settings$/);
    await expect(page.getByRole('switch', { name: 'Sound effects' })).not.toBeChecked();
    await expect(page.getByRole('switch', { name: 'Vibration' })).toBeChecked();
  });
});
