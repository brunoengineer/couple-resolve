import { act, fireEvent, screen, within } from 'expo-router/testing-library';

import { useCoupleStore } from '@/features/couple/store';
import type { DebateRecord } from '@/features/couple/types';
import { SUSPENSE_MS } from '@/features/reveal/steps';
import i18n from '@/i18n';
import { judgeDebate } from '@/services/judge';
import { makeVerdict, renderApp, resetApp } from '@/test-utils';

jest.mock('@/services/judge', () => require('@/test-utils/judge-mock'));
const mockJudge = judgeDebate as jest.MockedFunction<typeof judgeDebate>;

const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));
const store = () => useCoupleStore.getState();

/** Plays a whole debate from Home up to the result screen. */
async function playToResult(winner: 'a' | 'b' | 'draw') {
  mockJudge.mockResolvedValue(makeVerdict({ winner, ...(winner === 'draw' ? { percentA: 50, percentB: 50 } : {}) }));
  await renderApp('/');
  await press('Start a debate');
  await fireEvent.changeText(await screen.findByLabelText('What are you disagreeing about?'), 'Pizza or sushi?');
  await press('No limit');
  await press('Ana');
  await fireEvent.changeText(await screen.findByLabelText("Ana's argument"), 'Pizza is cheaper tonight');
  await press('Submit my argument');
  await press("I'm Bia, I'm ready");
  await fireEvent.changeText(await screen.findByLabelText("Bia's argument"), 'Sushi has a discount today');
  await press('Submit my argument');
  await press('Next');
  await press('Next');
  await act(async () => {
    jest.advanceTimersByTime(SUSPENSE_MS);
  });
  await press('Reveal!');
}

beforeEach(async () => {
  await resetApp();
  store().seedRewards(['A 20-minute massage', 'Choose the movie tonight']);
  mockJudge.mockReset();
  jest.spyOn(Math, 'random').mockReturnValue(0.9);
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Winning a ticket in the reveal', () => {
  it('shows +1 win and progress when no ticket is earned yet', async () => {
    await playToResult('a');
    expect(await screen.findByText('+1 win for Ana')).toBeOnTheScreen();
    expect(screen.getByLabelText('Ana: 1 of 3 wins to the next ticket')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'See details' })).toBeOnTheScreen();
  });

  it('unlocks a ticket on the winning debate and lets the winner pick a reward', async () => {
    useCoupleStore.setState({ progress: { a: 2, b: 0 } });
    await playToResult('a');
    expect(await screen.findByLabelText('Ana: 3 of 3 wins to the next ticket')).toBeOnTheScreen();
    await press('Continue');

    expect(await screen.findByText('Ticket unlocked!')).toBeOnTheScreen();
    expect(screen.getByText('Ana earned a ticket. Pick a reward:')).toBeOnTheScreen();
    expect(screen.getByTestId('illustration-ticket-a')).toBeOnTheScreen(); // Ana (coral) is the one lounging
    await press('A 20-minute massage');
    expect(await screen.findByText('Ana will get: A 20-minute massage')).toBeOnTheScreen();
    expect(store().tickets[0]).toMatchObject({ owner: 'a', rewardTitle: 'A 20-minute massage' });

    await press('Continue');
    expect(await screen.findByTestId('reveal-details')).toBeOnTheScreen();
  });

  it('can decide the reward later, from the wallet', async () => {
    useCoupleStore.setState({ progress: { a: 0, b: 2 } });
    await playToResult('b');
    await press('Continue');
    expect(await screen.findByTestId('illustration-ticket-b')).toBeOnTheScreen(); // Bia (blue) lounges
    await press('Decide later');
    expect(await screen.findByTestId('reveal-details')).toBeOnTheScreen();
    expect(store().tickets[0]).toMatchObject({ owner: 'b', rewardId: null });

    await press('Home');
    expect(await screen.findByTestId('tickets-waiting')).toHaveTextContent('1 ticket to use');
    await press('Rewards');
    await press('Choose a reward');
    expect(await screen.findByText("Pick a reward for Bia's ticket")).toBeOnTheScreen();
    await press('Choose the movie tonight');
    expect(store().tickets[0].rewardTitle).toBe('Choose the movie tonight');
  });

  it('gives no win and no progress for a draw', async () => {
    await playToResult('draw');
    expect(await screen.findByText("It's a tie!")).toBeOnTheScreen();
    expect(screen.queryByText(/\+1 win/)).toBeNull();
    expect(store().progress).toEqual({ a: 0, b: 0 });
  });
});

/** Puts one ticket (with a reward picked) in Ana's wallet. */
function giveAnaATicket() {
  const record: DebateRecord = {
    id: 'd1',
    createdAt: '2026-12-28T10:00:00.000Z',
    topic: 't',
    language: 'en',
    nameA: 'Ana',
    nameB: 'Bia',
    arguments: { a: 'x', b: 'y' },
    verdict: makeVerdict({ winner: 'a' }),
  };
  store().setWinsPerTicket(1);
  const ticket = store().addDebate(record)!;
  store().pickReward(ticket.id, store().rewards[0].id);
  store().setWinsPerTicket(3);
  return ticket;
}

describe('Ticket wallet', () => {
  it('needs the other partner to confirm before a ticket is used', async () => {
    giveAnaATicket();
    await renderApp('/rewards');
    await press('Use ticket');

    const confirm = await screen.findByTestId('confirm-ticket');
    expect(within(confirm).getByText('Bia, please confirm')).toBeOnTheScreen();
    expect(within(confirm).getByText('Ana wants to use a ticket for: A 20-minute massage')).toBeOnTheScreen();
    await fireEvent.press(within(confirm).getByRole('button', { name: 'Yes, confirm' }));

    expect(screen.queryByTestId('confirm-ticket')).toBeNull();
    expect(await screen.findByText('Used')).toBeOnTheScreen();
    expect(store().tickets[0].redeemedAt).not.toBeNull();
  });

  it('keeps the ticket when the confirmation is cancelled', async () => {
    giveAnaATicket();
    await renderApp('/rewards');
    await press('Use ticket');
    await fireEvent.press(within(await screen.findByTestId('confirm-ticket')).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByTestId('confirm-ticket')).toBeNull();
    expect(store().tickets[0].redeemedAt).toBeNull();
  });

  it('explains how to earn the first ticket', async () => {
    await renderApp('/rewards');
    expect(await screen.findByText('No tickets yet. Win 3 debates to earn one!')).toBeOnTheScreen();
  });

  it('shows each partner’s progress', async () => {
    useCoupleStore.setState({ progress: { a: 2, b: 1 } });
    await renderApp('/rewards');
    expect(await screen.findByLabelText('Ana: 2 of 3 wins to the next ticket')).toBeOnTheScreen();
    expect(screen.getByLabelText('Bia: 1 of 3 wins to the next ticket')).toBeOnTheScreen();
  });
});

describe('Managing rewards', () => {
  it('adds a new reward and refuses a duplicate', async () => {
    await renderApp('/rewards');
    await fireEvent.changeText(await screen.findByLabelText('New reward'), 'A foot massage');
    await press('Add');
    expect(await screen.findByText('A foot massage')).toBeOnTheScreen();
    expect(screen.getByLabelText('New reward')).toHaveDisplayValue('');

    await fireEvent.changeText(screen.getByLabelText('New reward'), 'a FOOT massage');
    await press('Add');
    expect(screen.getByRole('alert')).toHaveTextContent('Write a new reward (not empty, not repeated).');
  });

  it('removes a reward', async () => {
    await renderApp('/rewards');
    await press('Remove Choose the movie tonight');
    expect(screen.queryByText('Choose the movie tonight')).toBeNull();
    expect(store().rewards).toHaveLength(1);
  });

  it('changes how many wins a ticket needs', async () => {
    await renderApp('/rewards');
    await press('5 wins');
    expect(store().winsPerTicket).toBe(5);
    expect(screen.getByLabelText('Ana: 0 of 5 wins to the next ticket')).toBeOnTheScreen();
  });
});

describe('Home and setup', () => {
  it('shows progress dots for both partners on Home', async () => {
    useCoupleStore.setState({ progress: { a: 1, b: 2 } });
    await renderApp('/');
    expect(await screen.findByLabelText('Ana: 1 of 3 wins to the next ticket')).toBeOnTheScreen();
    expect(screen.getByLabelText('Bia: 2 of 3 wins to the next ticket')).toBeOnTheScreen();
    expect(screen.queryByTestId('tickets-waiting')).toBeNull();
  });

  it('starts a new couple with suggested rewards in their language', async () => {
    await resetApp(null);
    await renderApp('/setup');
    await fireEvent.changeText(await screen.findByLabelText("First partner's name"), 'Ana');
    await fireEvent.changeText(screen.getByLabelText("Second partner's name"), 'Bia');
    await press('Português');
    await press('Vamos lá');
    expect(store().rewards.map((r) => r.title)).toContain('Café da manhã na cama');
    await i18n.changeLanguage('en');
  });

  it('keeps existing rewards when names are edited', async () => {
    await renderApp('/setup');
    await press("Let's go");
    expect(store().rewards.map((r) => r.title)).toEqual(['A 20-minute massage', 'Choose the movie tonight']);
  });
});

describe('One win per ticket', () => {
  beforeEach(async () => {
    await resetApp();
    store().seedRewards(['A 20-minute massage']);
  });

  it('can be chosen, and the texts use the singular', async () => {
    await renderApp('/rewards');
    await press('1 win');
    expect(store().winsPerTicket).toBe(1);
    expect(screen.getByLabelText('Ana: 0 of 1 wins to the next ticket')).toBeOnTheScreen();
    expect(screen.getByText('No tickets yet. Win 1 debate to earn one!')).toBeOnTheScreen();
  });

  it('earns a ticket on every single win', async () => {
    store().setWinsPerTicket(1);
    const record = (id: string, winner: 'a' | 'b') => ({
      id,
      createdAt: '2026-12-28T10:00:00.000Z',
      topic: 't',
      language: 'en' as const,
      nameA: 'Ana',
      nameB: 'Bia',
      arguments: { a: 'x', b: 'y' },
      verdict: makeVerdict({ winner }),
    });
    expect(store().addDebate(record('d1', 'a'))?.owner).toBe('a');
    expect(store().addDebate(record('d2', 'b'))?.owner).toBe('b');
    expect(store().addDebate(record('d3', 'a'))?.owner).toBe('a');
    expect(store().tickets).toHaveLength(3);
    expect(store().progress).toEqual({ a: 0, b: 0 });
  });
});
