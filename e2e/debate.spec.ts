import { expect, test } from '@playwright/test';

import { mockJudge, playBothTurns, revealWinner, setupCouple, VERDICT } from './helpers';

test.describe('A full debate (web build)', () => {
  test('AI judge: turns, good points, suspense, winner, details and history', async ({ page }) => {
    await mockJudge(page, { status: 200, body: VERDICT });
    await setupCouple(page);
    await playBothTurns(page);

    // No winner and no bar before the suspense step.
    await expect(page.getByText(/What (Ana|Bia) got right/)).toBeVisible();
    await expect(page.getByText(/(offered a compromise|gave a concrete example)/)).toBeVisible();
    await expect(page.getByText('Ana wins!')).toHaveCount(0);
    await expect(page.getByTestId('result-bar')).toHaveCount(0);

    await revealWinner(page);
    await expect(page.getByText('Ana wins!')).toBeVisible();
    await expect(page.getByLabel('Ana 55%, Bia 45%')).toBeVisible();

    await page.getByRole('button', { name: 'See details' }).click();
    await expect(page.getByText('Ana argued with more evidence than Bia.')).toBeVisible();
    await expect(page.getByText('Judged by: AI judge')).toBeVisible();

    await page.getByRole('button', { name: 'Home' }).click();
    await expect(page.getByText('1 win', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'History' }).click();
    await expect(page.getByText('Pizza or sushi tonight?')).toBeVisible();
    await expect(page.getByText(/Ana won/)).toBeVisible();
  });

  test('Couple Jury: when the AI judge is down, partners score each other', async ({ page }) => {
    await mockJudge(page, { status: 503 });
    await setupCouple(page);
    await playBothTurns(page);

    await expect(page.getByText("Bia, score Ana's argument")).toBeVisible();
    await page.getByRole('radio', { name: 'Logic 100' }).click();
    await page.getByRole('button', { name: 'Submit scores' }).click();
    await expect(page.getByText('Now hand the phone to Ana')).toBeVisible();
    await page.getByRole('button', { name: "I'm Ana, I'm ready" }).click();
    await expect(page.getByText("Ana, score Bia's argument")).toBeVisible();
    await page.getByRole('radio', { name: 'Logic 20' }).click();
    await page.getByRole('button', { name: 'Submit scores' }).click();

    await revealWinner(page);
    await expect(page.getByText('Ana wins!')).toBeVisible();
    await page.getByRole('button', { name: 'See details' }).click();
    await expect(page.getByText('Judged by: Couple Jury')).toBeVisible();
  });

  test('safety pause: no winner when the judge flags a real conflict', async ({ page }) => {
    await mockJudge(page, { status: 200, body: { ...VERDICT, safetyFlag: true } });
    await setupCouple(page);
    await playBothTurns(page);
    await expect(page.getByText("Let's take a pause")).toBeVisible();
    await page.getByRole('button', { name: 'Back home' }).click();
    await expect(page.getByText('0 wins', { exact: true }).first()).toBeVisible();
  });
});

test('a suggested topic can be debated (web build)', async ({ page }) => {
  await setupCouple(page);
  await page.getByRole('button', { name: 'Start a debate' }).click();
  const topic = page.getByLabel('What are you disagreeing about?');
  await page.getByRole('button', { name: 'Suggest a topic' }).click();
  await expect(topic).not.toHaveValue('');
  const first = await topic.inputValue();
  await page.getByRole('button', { name: 'Suggest a topic' }).click();
  await expect(topic).not.toHaveValue(first);
  const chosen = await topic.inputValue();
  await page.getByRole('button', { name: 'Ana', exact: true }).click();
  await expect(page.getByText(chosen)).toBeVisible();
});
