import { expect, test } from '@playwright/test';

import { installFakeSpeech, mockJudge, revealWinner, setupCouple, VERDICT } from './helpers';

test.describe('Voice input on the web build', () => {
  test('both partners speak their arguments, and the debate is judged', async ({ page }) => {
    await installFakeSpeech(page);
    await mockJudge(page, { status: 200, body: VERDICT });
    await setupCouple(page);

    await page.getByRole('button', { name: 'Start a debate' }).click();
    await page.getByLabel('What are you disagreeing about?').fill('Pizza or sushi tonight?');
    await page.getByRole('button', { name: 'Ana', exact: true }).click();

    // The speaking clock waits for the first tap on the microphone.
    const timer = page.getByTestId('turn-timer');
    await expect(timer).toHaveText('Speaking time: 2:00 (starts when you tap to speak)');
    await page.waitForTimeout(1500);
    await expect(timer).toHaveText('Speaking time: 2:00 (starts when you tap to speak)');

    // Ana speaks, and the clock starts.
    await page.getByRole('button', { name: 'Tap to speak' }).click();
    await expect(page.getByText('Listening… speak now')).toBeVisible();
    await expect(timer).toHaveText(/^Time left: (2:00|1:5\d)$/);
    await expect(timer).toHaveText(/^Time left: 1:5\d$/, { timeout: 3000 });
    expect(await page.evaluate(() => (window as any).__speech.lang)).toBe('en-US');
    await page.evaluate(() => (window as any).__speech.hear('pizza is'));
    await expect(page.getByLabel("Ana's argument")).toHaveValue('pizza is');
    await page.evaluate(() => (window as any).__speech.say('Pizza is cheaper and we had sushi twice'));
    await expect(page.getByLabel("Ana's argument")).toHaveValue('Pizza is cheaper and we had sushi twice');
    await page.getByRole('button', { name: 'Stop' }).click();
    await expect(page.getByRole('button', { name: 'Tap to speak' })).toBeVisible();
    await page.getByRole('button', { name: 'Submit my argument' }).click();

    // Bia speaks.
    await page.getByRole('button', { name: "I'm Bia, I'm ready" }).click();
    await page.getByRole('button', { name: 'Tap to speak' }).click();
    await expect(page.getByText('Listening… speak now')).toBeVisible();
    await page.evaluate(() => (window as any).__speech.say('Sushi because the new place has a discount'));
    await expect(page.getByLabel("Bia's argument")).toHaveValue('Sushi because the new place has a discount');
    await page.getByRole('button', { name: 'Submit my argument' }).click();

    await revealWinner(page);
    await expect(page.getByText('Ana wins!')).toBeVisible();
  });

  test('listens in Portuguese for a Portuguese couple', async ({ page }) => {
    await installFakeSpeech(page);
    await page.goto('./');
    await page.getByLabel("First partner's name").fill('Ana');
    await page.getByLabel("Second partner's name").fill('Bia');
    await page.getByRole('button', { name: 'Português' }).click();
    await page.getByRole('button', { name: 'Vamos lá' }).click();
    await page.getByRole('button', { name: 'Começar um debate' }).click();
    await page.getByLabel('Sobre o que vocês discordam?').fill('Pizza ou sushi?');
    await page.getByRole('button', { name: 'Ana', exact: true }).click();
    await page.getByRole('button', { name: 'Toque para falar' }).click();
    await expect(page.getByText('Ouvindo… pode falar')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__speech.lang)).toBe('pt-BR');
  });

  test('explains a blocked microphone and keeps typing available', async ({ page }) => {
    await installFakeSpeech(page);
    await setupCouple(page);
    await page.getByRole('button', { name: 'Start a debate' }).click();
    await page.getByLabel('What are you disagreeing about?').fill('Pizza or sushi?');
    await page.getByRole('button', { name: 'Ana', exact: true }).click();
    await page.getByRole('button', { name: 'Tap to speak' }).click();
    await expect(page.getByText('Listening… speak now')).toBeVisible();
    await page.evaluate(() => (window as any).__speech.fail('not-allowed'));
    await expect(page.getByText(/Microphone access was denied/)).toBeVisible();
    await page.getByLabel("Ana's argument").fill('Typing works when the mic is blocked');
    await expect(page.getByRole('button', { name: 'Submit my argument' })).toBeEnabled();
  });

  test('without browser speech support, shows a note and the typing box', async ({ page }) => {
    // Headless Chromium has no real webkitSpeechRecognition; make sure of it.
    await page.addInitScript(() => {
      delete (window as any).webkitSpeechRecognition;
      delete (window as any).SpeechRecognition;
    });
    await setupCouple(page);
    await page.getByRole('button', { name: 'Start a debate' }).click();
    await page.getByLabel('What are you disagreeing about?').fill('Pizza or sushi?');
    await page.getByRole('button', { name: 'Ana', exact: true }).click();
    await expect(page.getByText(/isn't available in this browser/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Tap to speak' })).toHaveCount(0);
    await expect(page.getByLabel("Ana's argument")).toBeVisible();
  });
});
