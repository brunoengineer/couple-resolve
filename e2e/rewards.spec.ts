import { expect, test } from '@playwright/test';

import { mockJudge, playBothTurns, revealWinner, setupCouple, VERDICT } from './helpers';

test.describe('Rewards and tickets (web build)', () => {
  test('earn a ticket, pick a reward, and use it with the other partner’s confirmation', async ({ page }) => {
    await mockJudge(page, { status: 200, body: VERDICT }); // Ana wins
    await setupCouple(page);

    // A ticket after 2 wins.
    await page.getByRole('button', { name: 'Rewards' }).click();
    await expect(page.getByText('A 20-minute massage')).toBeVisible(); // suggested rewards
    await page.getByRole('button', { name: '2 wins' }).click();
    await page.getByRole('button', { name: 'Back' }).click();

    // Debate 1: +1 win, no ticket yet.
    await playBothTurns(page);
    await revealWinner(page);
    await expect(page.getByText('+1 win for Ana')).toBeVisible();
    await page.getByRole('button', { name: 'See details' }).click();
    await page.getByRole('button', { name: 'Home' }).click();

    // Debate 2: the ticket is unlocked.
    await playBothTurns(page);
    await revealWinner(page);
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Ticket unlocked!')).toBeVisible();
    await page.getByRole('button', { name: 'A 20-minute massage' }).click();
    await expect(page.getByText('Ana will get: A 20-minute massage')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Home' }).click();
    await expect(page.getByText('1 ticket to use')).toBeVisible();

    // Use it: Bia must confirm. It survives a reload first (saved on the device).
    await page.reload();
    await page.getByRole('button', { name: 'Rewards' }).click();
    await page.getByRole('button', { name: 'Use ticket' }).click();
    await expect(page.getByText('Bia, please confirm')).toBeVisible();
    await page.getByRole('button', { name: 'Yes, confirm' }).click();
    await expect(page.getByText('Used', { exact: true })).toBeVisible();
  });
});
