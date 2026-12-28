import { expect, type Page } from '@playwright/test';

/** A verdict as the deployed judge function returns it: Ana (A) wins 55 | 45. */
export const VERDICT = {
  scores: {
    a: { logic: 90, evidence: 90, relevance: 90, fairness: 90, respect: 90 },
    b: { logic: 80, evidence: 80, relevance: 80, fairness: 80, respect: 80 },
  },
  strengthsA: ['{{A}} gave a concrete example'],
  strengthsB: ['{{B}} offered a compromise'],
  tipsA: 'Acknowledge {{B}} more.',
  tipsB: 'Add a concrete reason.',
  summary: '{{A}} argued with more evidence than {{B}}.',
  safetyFlag: false,
  scoreA: 90,
  scoreB: 80,
  percentA: 55,
  percentB: 45,
  winner: 'a',
  mode: 'hosted',
  provider: 'groq',
  model: 'e2e',
};

/** Intercepts calls to the Supabase judge function, so browser tests never use the real AI. */
export async function mockJudge(page: Page, response: { status: number; body?: unknown }) {
  await page.route('**/functions/v1/judge', (route) =>
    route.fulfill({
      status: response.status,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify(response.body ?? { error: 'Judge unavailable' }),
    }),
  );
}

export async function setupCouple(page: Page, nameA = 'Ana', nameB = 'Bia') {
  await page.goto('./');
  await expect(page.getByText('Who is debating?')).toBeVisible();
  await page.getByLabel("First partner's name").fill(nameA);
  await page.getByLabel("Second partner's name").fill(nameB);
  await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('button', { name: "Let's go" }).click();
  await expect(page.getByText('Scoreboard')).toBeVisible();
}

/** Starts a debate with Ana first and plays both turns. */
export async function playBothTurns(page: Page) {
  await page.getByRole('button', { name: 'Start a debate' }).click();
  await page.getByLabel('What are you disagreeing about?').fill('Pizza or sushi tonight?');
  await page.getByRole('button', { name: 'Ana', exact: true }).click();
  await expect(page.getByText('Ana, defend yourself!')).toBeVisible();
  await page.getByLabel("Ana's argument").fill('Pizza: we had sushi twice this week and pizza is cheaper.');
  await page.getByRole('button', { name: 'Submit my argument' }).click();
  await expect(page.getByText('Hand the phone to Bia')).toBeVisible();
  await page.getByRole('button', { name: "I'm Bia, I'm ready" }).click();
  await expect(page.getByText('Bia, defend yourself!')).toBeVisible();
  await page.getByLabel("Bia's argument").fill('Sushi, because the new place has a discount today.');
  await page.getByRole('button', { name: 'Submit my argument' }).click();
}

/** Clicks through both good-points screens (random order), then waits out the suspense. */
export async function revealWinner(page: Page) {
  await expect(page.getByText(/What (Ana|Bia) got right/)).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText(/What (Ana|Bia) got right/)).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('And the winner is…')).toBeVisible();
  const reveal = page.getByRole('button', { name: 'Reveal!' });
  await expect(reveal).toBeDisabled();
  await expect(reveal).toBeEnabled({ timeout: 5000 });
  await reveal.click();
}

/**
 * Installs a fake browser speech engine (window.webkitSpeechRecognition) before the app loads.
 * Headless Chrome can't hear, so tests drive it with window.__speech.say(...) while the app's
 * real web speech code (expo-speech-recognition's Web Speech API path) runs unchanged.
 */
export async function installFakeSpeech(page: Page) {
  await page.addInitScript(() => {
    type Alt = { transcript: string; confidence: number };
    class FakeSpeechRecognition extends EventTarget {
      lang = '';
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      start() {
        const w = window as any;
        w.__speech.instance = this;
        w.__speech.lang = this.lang;
        w.__speech.started++;
        setTimeout(() => this.dispatchEvent(new Event('start')), 0);
      }
      stop() {
        setTimeout(() => this.dispatchEvent(new Event('end')), 0);
      }
      abort() {
        this.stop();
      }
    }
    const emitResult = (transcript: string, isFinal: boolean) => {
      const alt: Alt = { transcript, confidence: 0.9 };
      const result = Object.assign([alt], { isFinal, item: (i: number) => [alt][i] });
      const event = Object.assign(new Event('result'), {
        resultIndex: 0,
        results: Object.assign([result], { item: (i: number) => [result][i] }),
      });
      (window as any).__speech.instance?.dispatchEvent(event);
    };
    (window as any).__speech = {
      instance: null,
      lang: '',
      started: 0,
      hear: (t: string) => emitResult(t, false),
      say: (t: string) => emitResult(t, true),
      fail: (error: string) => {
        const inst = (window as any).__speech.instance;
        inst?.dispatchEvent(Object.assign(new Event('error'), { error, message: error }));
        inst?.dispatchEvent(new Event('end'));
      },
    };
    (window as any).webkitSpeechRecognition = FakeSpeechRecognition;
  });
}
