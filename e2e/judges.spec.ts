import { expect, test } from '@playwright/test';

import { mockJudge, playBothTurns, revealWinner, setupCouple } from './helpers';

const rubric = (n: number) => ({ logic: n, evidence: n, relevance: n, fairness: n, respect: n });

test.describe('AI judges (web build)', () => {
  test('with their own Groq key, the browser judges directly, without the shared server', async ({ page }) => {
    let serverCalls = 0;
    await page.route('**/functions/v1/judge', (route) => {
      serverCalls++;
      return route.fulfill({ status: 500, body: '{}' });
    });
    // Groq: key check, then the verdict (B scores higher, whatever the A/B order in the prompt).
    await page.route('https://api.groq.com/openai/v1/models', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"data":[]}' }),
    );
    let auth = '';
    await page.route('https://api.groq.com/openai/v1/chat/completions', async (route) => {
      auth = route.request().headers()['authorization'];
      const user: string = route.request().postDataJSON().messages[1].content;
      const bFirst = user.indexOf('Sushi') < user.indexOf('Pizza:');
      const content = JSON.stringify({
        scores: { '1': rubric(bFirst ? 85 : 60), '2': rubric(bFirst ? 60 : 85) },
        strengths: { '1': ['one'], '2': ['two'] },
        tips: { '1': '', '2': '' },
        summary: '{{B}} made the stronger case.',
        safetyFlag: false,
      });
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ choices: [{ message: { content } }] }),
      });
    });

    await setupCouple(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByLabel('API key').fill('gsk_my_own_key');
    await page.getByRole('button', { name: 'Save and test' }).click();
    await expect(page.getByText('Using your own Groq key.')).toBeVisible();
    await page.getByRole('button', { name: 'Back' }).click();

    await playBothTurns(page);
    await revealWinner(page);
    await expect(page.getByText('Bia wins!')).toBeVisible();
    expect(auth).toBe('Bearer gsk_my_own_key');
    expect(serverCalls).toBe(0);

    await page.getByRole('button', { name: 'See details' }).click();
    await expect(page.getByText('Bia made the stronger case.')).toBeVisible();
  });

  test('when today’s free judging is used up, Couple Jury explains it', async ({ page }) => {
    await mockJudge(page, { status: 429, body: { error: 'Daily limit reached', reason: 'device' } });
    await setupCouple(page);
    await playBothTurns(page);
    await expect(page.getByText("Bia, score Ana's argument")).toBeVisible();
    await expect(page.getByText(/free AI judging is used up/)).toBeVisible();
  });

  test('sends an anonymous device id and the panel choice to the shared judge', async ({ page }) => {
    let headers: Record<string, string> = {};
    let body: Record<string, unknown> = {};
    await page.route('**/functions/v1/judge', (route) => {
      headers = route.request().headers();
      body = route.request().postDataJSON();
      return route.fulfill({ status: 503, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{}' });
    });
    await setupCouple(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('switch', { name: /Panel mode/ }).click();
    await page.getByRole('button', { name: 'Back' }).click();
    await playBothTurns(page);
    await expect(page.getByText("Bia, score Ana's argument")).toBeVisible();
    expect(headers['x-device-id']).toMatch(/^d-[a-z0-9]{8}-[a-z0-9]{8}$/);
    expect(body.panel).toBe(true);
  });
});

test('with their own (paid) Claude key, the browser judges directly through Anthropic', async ({ page }) => {
  const cors = { 'Access-Control-Allow-Origin': '*' };
  let serverCalls = 0;
  await page.route('**/functions/v1/judge', (route) => {
    serverCalls++;
    return route.fulfill({ status: 500, body: '{}' });
  });
  await page.route('https://api.anthropic.com/v1/models', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: '{"data":[]}' }),
  );
  let headers: Record<string, string> = {};
  await page.route('https://api.anthropic.com/v1/messages', async (route) => {
    headers = route.request().headers();
    const user: string = route.request().postDataJSON().messages[0].content;
    const aFirst = user.indexOf('Pizza:') < user.indexOf('Sushi');
    const r = (n: number) => ({ logic: n, evidence: n, relevance: n, fairness: n, respect: n });
    const text = JSON.stringify({
      scores: { '1': r(aFirst ? 88 : 64), '2': r(aFirst ? 64 : 88) },
      strengths: { '1': ['one'], '2': ['two'] },
      tips: { '1': '', '2': '' },
      summary: '{{A}} gave clearer reasons.',
      safetyFlag: false,
    });
    await route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ content: [{ type: 'text', text }] }) });
  });

  await setupCouple(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Claude (paid)' }).click();
  await page.getByLabel('API key').fill('sk-ant-my-key');
  await page.getByRole('button', { name: 'Save and test' }).click();
  await expect(page.getByText('Using your own Claude key.')).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();

  await playBothTurns(page);
  await revealWinner(page);
  await expect(page.getByText('Ana wins!')).toBeVisible();
  expect(headers['x-api-key']).toBe('sk-ant-my-key');
  expect(headers['anthropic-dangerous-direct-browser-access']).toBe('true');
  expect(serverCalls).toBe(0);
});
