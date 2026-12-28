import { act, fireEvent, screen } from 'expo-router/testing-library';

import { useCoupleStore } from '@/features/couple/store';
import { TOPICS } from '@/features/debate/topics';
import i18n from '@/i18n';
import { SUSPENSE_MS } from '@/features/reveal/steps';
import { judgeDebate, JudgeLimitError, JudgeUnavailableError } from '@/services/judge';
import { makeVerdict, renderApp, resetApp } from '@/test-utils';

jest.mock('@/services/judge', () => require('@/test-utils/judge-mock'));
const mockJudge = judgeDebate as jest.MockedFunction<typeof judgeDebate>;

const ARG_ANA = 'Pizza: we had sushi twice this week and pizza is cheaper.';
const ARG_BIA = 'Sushi, because the new place has a discount today.';

const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));
const type = async (label: string, text: string) => fireEvent.changeText(await screen.findByLabelText(label), text);

/** Home → new debate (Ana first) → both turns → judging. */
async function playBothTurns(topic = 'Pizza or sushi tonight?') {
  const app = await renderApp('/');
  await press('Start a debate');
  expect(await screen.findByTestId('illustration-fight')).toBeOnTheScreen(); // ready to fight
  await type('What are you disagreeing about?', topic);
  await press('Ana');
  expect(await screen.findByText('Ana, defend yourself!')).toBeOnTheScreen();
  await type("Ana's argument", ARG_ANA);
  await press('Submit my argument');

  expect(await screen.findByText('Hand the phone to Bia')).toBeOnTheScreen();
  expect(screen.getByTestId('illustration-handoff')).toBeOnTheScreen();
  expect(screen.queryByText(ARG_ANA)).toBeNull(); // no peeking
  await press("I'm Bia, I'm ready");

  expect(await screen.findByText('Bia, defend yourself!')).toBeOnTheScreen();
  await type("Bia's argument", ARG_BIA);
  await press('Submit my argument');
  return app;
}

/** From the suspense screen: waits out the suspense and presses Reveal. */
async function revealWinner() {
  expect(await screen.findByText('And the winner is…')).toBeOnTheScreen();
  expect(screen.getByTestId('illustration-suspense')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Reveal!' })).toBeDisabled();
  await act(async () => {
    jest.advanceTimersByTime(SUSPENSE_MS);
  });
  await press('Reveal!');
}

beforeEach(async () => {
  await resetApp();
  mockJudge.mockReset();
  // Coin flips use Math.random() < 0.5 → partner B. 0.1 makes Bia's good points come first.
  jest.spyOn(Math, 'random').mockReturnValue(0.1);
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Debate with the AI judge', () => {
  it('plays a full debate: turns, handoff, good points, suspense, winner, details, history', async () => {
    mockJudge.mockResolvedValue(makeVerdict());
    await playBothTurns();

    expect(mockJudge).toHaveBeenCalledTimes(1);
    expect(mockJudge).toHaveBeenCalledWith({
      topic: 'Pizza or sushi tonight?',
      language: 'en',
      argumentA: ARG_ANA,
      argumentB: ARG_BIA,
    });

    // 1–2: good points, Bia first (random order), names filled in, no score or winner yet.
    expect(await screen.findByText('What Bia got right')).toBeOnTheScreen();
    expect(screen.getByText('Bia offered a compromise')).toBeOnTheScreen();
    expect(screen.queryByText(/wins!/)).toBeNull();
    expect(screen.queryByTestId('result-bar')).toBeNull();
    await press('Next');
    expect(await screen.findByText('What Ana got right')).toBeOnTheScreen();
    expect(screen.getByText('Ana gave a concrete example')).toBeOnTheScreen();
    await press('Next');

    // 3–4: suspense, then the reveal.
    expect(screen.queryByText(/wins!/)).toBeNull();
    await revealWinner();
    expect(await screen.findByText('Ana wins!')).toBeOnTheScreen();
    expect(screen.getByTestId('illustration-winner-a')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ana 55%, Bia 45%')).toBeOnTheScreen();

    // 5: details.
    await press('See details');
    expect(await screen.findByText('Ana argued with more evidence than Bia.')).toBeOnTheScreen();
    expect(screen.getByText('Ana: 90 / 100')).toBeOnTheScreen();
    expect(screen.getByText('Judged by: AI judge')).toBeOnTheScreen();

    // Saved to history and counted on Home.
    expect(useCoupleStore.getState().history).toHaveLength(1);
    await press('Home');
    expect(screen).toHavePathname('/');
    expect(await screen.findByText('1 win')).toBeOnTheScreen();
  });

  it('returns to the existing Home instead of stacking a new one (regression)', async () => {
    mockJudge.mockResolvedValue(makeVerdict());
    const app = await playBothTurns();
    await press('Next');
    await press('Next');
    await revealWinner();
    await press('See details');
    await press('Home');
    expect(screen).toHavePathname('/');
    // Only Home is left in the stack, so "back" cannot return into a finished debate.
    const stack = app.getRouterState()?.routes[0]?.state?.routes.map((r) => r.name);
    expect(stack).toEqual(['index']);
  });

  it('cannot reveal the winner before the suspense time is over', async () => {
    mockJudge.mockResolvedValue(makeVerdict());
    await playBothTurns();
    await press('Next');
    await press('Next');
    expect(await screen.findByText('And the winner is…')).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(SUSPENSE_MS - 100);
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Reveal!' }));
    expect(screen.queryByText('Ana wins!')).toBeNull();
  });

  it('shows a tie', async () => {
    mockJudge.mockResolvedValue(makeVerdict({ winner: 'draw', percentA: 51, percentB: 49 }));
    await playBothTurns();
    await press('Next');
    await press('Next');
    await revealWinner();
    expect(await screen.findByText("It's a tie!")).toBeOnTheScreen();
    expect(screen.getByTestId('illustration-tie')).toBeOnTheScreen();
  });

  it("shows Bia's celebration when Bia wins", async () => {
    mockJudge.mockResolvedValue(makeVerdict({ winner: 'b', percentA: 40, percentB: 60 }));
    await playBothTurns();
    await press('Next');
    await press('Next');
    await revealWinner();
    expect(await screen.findByText('Bia wins!')).toBeOnTheScreen();
    expect(screen.getByTestId('illustration-winner-b')).toBeOnTheScreen();
    expect(screen.queryByTestId('illustration-winner-a')).toBeNull();
  });

  it('starts a rematch from the details screen', async () => {
    mockJudge.mockResolvedValue(makeVerdict());
    await playBothTurns();
    await press('Next');
    await press('Next');
    await revealWinner();
    await press('See details');
    await press('New debate');
    expect(screen).toHavePathname('/debate/new');
  });

  it('pauses instead of scoring when the judge flags a real conflict', async () => {
    mockJudge.mockResolvedValue(makeVerdict({ safetyFlag: true }));
    await playBothTurns();
    expect(await screen.findByText("Let's take a pause")).toBeOnTheScreen();
    expect(screen.queryByTestId('result-bar')).toBeNull();
    expect(useCoupleStore.getState().history).toHaveLength(0);
    await press('Back home');
    expect(screen).toHavePathname('/');
  });
});

describe('Couple Jury fallback', () => {
  it('lets the partners score each other when the AI judge is unavailable', async () => {
    mockJudge.mockRejectedValue(new JudgeUnavailableError('down'));
    await playBothTurns();

    // Ana spoke first, so Bia scores Ana's argument first.
    expect(await screen.findByText("Bia, score Ana's argument")).toBeOnTheScreen();
    expect(screen.getByText(ARG_ANA)).toBeOnTheScreen();
    for (const c of ['Logic', 'Evidence', 'Relevance', 'Fairness', 'Respect']) {
      await fireEvent.press(screen.getByRole('radio', { name: `${c} 100` }));
    }
    await type('What did Ana get right? (one per line)', 'Good point about variety\n- Cheaper');
    await press('Submit scores');

    expect(await screen.findByText('Now hand the phone to Ana')).toBeOnTheScreen();
    expect(screen.getByTestId('illustration-jury')).toBeOnTheScreen();
    await press("I'm Ana, I'm ready");

    expect(await screen.findByText("Ana, score Bia's argument")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Logic 20' }));
    await press('Submit scores');

    // Reveal: Bia's good points first (none typed), then Ana's.
    expect(await screen.findByText('What Bia got right')).toBeOnTheScreen();
    expect(screen.getByText('No notes this time, but a brave effort!')).toBeOnTheScreen();
    await press('Next');
    expect(await screen.findByText('Good point about variety')).toBeOnTheScreen();
    expect(screen.getByText('Cheaper')).toBeOnTheScreen();
    await press('Next');
    await revealWinner();
    expect(await screen.findByText('Ana wins!')).toBeOnTheScreen();
    await press('See details');
    expect(await screen.findByText('Judged by: Couple Jury')).toBeOnTheScreen();
    expect(useCoupleStore.getState().history[0].verdict.mode).toBe('jury');
  });
});

describe('Daily limit', () => {
  it('explains that today’s free AI judging is used up and suggests an own key', async () => {
    mockJudge.mockRejectedValue(new JudgeLimitError('device'));
    await playBothTurns();
    expect(await screen.findByText("Bia, score Ana's argument")).toBeOnTheScreen();
    expect(screen.getByTestId('jury-intro')).toHaveTextContent(/free AI judging is used up/);
    expect(screen.getByTestId('jury-intro')).toHaveTextContent(/own free AI key in Settings/);
  });

  it('keeps the usual message when the AI is simply unavailable', async () => {
    mockJudge.mockRejectedValue(new JudgeUnavailableError('down'));
    await playBothTurns();
    expect(await screen.findByTestId('jury-intro')).toHaveTextContent(/AI judge is unavailable/);
  });
});

describe('Input checks', () => {
  it('asks for a topic before starting', async () => {
    await renderApp('/debate/new');
    await press('Ana');
    expect(await screen.findByText('Write the topic (at least 3 characters).')).toBeOnTheScreen();
    expect(screen).toHavePathname('/debate/new');
  });

  it('suggests a ready-made topic, a different one each time, and can debate it', async () => {
    jest.restoreAllMocks(); // real randomness for the deck
    await renderApp('/debate/new');
    const field = await screen.findByLabelText('What are you disagreeing about?');
    await press('Suggest a topic');
    const first = field.props.value as string;
    expect(TOPICS.en).toContain(first);
    await press('Suggest a topic');
    const second = screen.getByLabelText('What are you disagreeing about?').props.value as string;
    expect(TOPICS.en).toContain(second);
    expect(second).not.toBe(first);

    await press('Ana');
    expect(await screen.findByText(second)).toBeOnTheScreen(); // shown on the turn screen
  });

  it('suggests Portuguese topics for a Portuguese couple', async () => {
    await resetApp({ nameA: 'Ana', nameB: 'Bia', language: 'pt-BR' });
    await renderApp('/debate/new');
    await press('Sugerir um tema');
    const value = screen.getByLabelText('Sobre o que vocês discordam?').props.value as string;
    expect(TOPICS['pt-BR']).toContain(value);
    await i18n.changeLanguage('en');
  });

  it('clears the "write a topic" error when a suggestion is picked', async () => {
    await renderApp('/debate/new');
    await press('Ana');
    expect(await screen.findByText('Write the topic (at least 3 characters).')).toBeOnTheScreen();
    await press('Suggest a topic');
    expect(screen.queryByText('Write the topic (at least 3 characters).')).toBeNull();
  });

  it('keeps the submit button disabled until the argument is long enough', async () => {
    await renderApp('/debate/new');
    await type('What are you disagreeing about?', 'Pizza or sushi?');
    await press('Bia');
    expect(await screen.findByText('Bia, defend yourself!')).toBeOnTheScreen();
    await type("Bia's argument", 'Short');
    expect(screen.getByRole('button', { name: 'Submit my argument' })).toBeDisabled();
    await type("Bia's argument", 'Long enough argument now');
    expect(screen.getByRole('button', { name: 'Submit my argument' })).toBeEnabled();
  });

  it.each([
    [0.1, 'Bia'],
    [0.9, 'Ana'],
  ])('lets a coin flip choose who goes first (random %s → %s)', async (random, first) => {
    (Math.random as jest.Mock).mockReturnValue(random);
    await renderApp('/debate/new');
    await type('What are you disagreeing about?', 'Pizza or sushi?');
    await press('Flip a coin');
    expect(await screen.findByText(`${first}, defend yourself!`)).toBeOnTheScreen();
  });

  it('sends /debate back home when no debate is in progress', async () => {
    await renderApp('/debate');
    expect(screen).toHavePathname('/');
  });
});
