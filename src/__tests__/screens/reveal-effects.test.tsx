import { act, fireEvent, screen } from 'expo-router/testing-library';
import * as Haptics from 'expo-haptics';

import { SETTLE_MS } from '@/components/result-bar';
import { useCoupleStore } from '@/features/couple/store';
import { HEARTBEAT_MS } from '@/features/reveal/reveal-sequence';
import { SUSPENSE_MS } from '@/features/reveal/steps';
import { useSettingsStore } from '@/features/settings/store';
import { judgeDebate } from '@/services/judge';
import { clearEffects, makeVerdict, playedSounds, renderApp, resetApp } from '@/test-utils';

jest.mock('@/services/judge', () => {
  class JudgeUnavailableError extends Error {}
  return { JudgeUnavailableError, judgeDebate: jest.fn() };
});
const mockJudge = judgeDebate as jest.MockedFunction<typeof judgeDebate>;

const press = async (name: string | RegExp) => fireEvent.press(await screen.findByRole('button', { name }));
const wait = async (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

/** Plays a debate up to the first good-points screen. */
async function playToReveal(winner: 'a' | 'b' | 'draw' = 'a') {
  mockJudge.mockResolvedValue(
    makeVerdict({ winner, ...(winner === 'draw' ? { percentA: 50, percentB: 50 } : {}) }),
  );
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
  expect(await screen.findByText(/got right/)).toBeOnTheScreen();
}

beforeEach(async () => {
  await resetApp();
  mockJudge.mockReset();
  jest.spyOn(Math, 'random').mockReturnValue(0.9);
  jest.useFakeTimers();
  clearEffects();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Reveal effects', () => {
  it('pops for each good-points screen, then heartbeat and drumroll during the suspense', async () => {
    await playToReveal();
    expect(playedSounds()).toEqual(['pop']);
    await press('Next');
    expect(playedSounds()).toEqual(['pop', 'pop']);
    await press('Next');

    expect(await screen.findByText('And the winner is…')).toBeOnTheScreen();
    expect(screen.getByTestId('swinging-bar', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(playedSounds()).toEqual(['pop', 'pop', 'suspense']);

    (Haptics.impactAsync as jest.Mock).mockClear();
    await wait(SUSPENSE_MS);
    // One beat at the start, then one every HEARTBEAT_MS until the Reveal button unlocks.
    const beats = (Haptics.impactAsync as jest.Mock).mock.calls.filter(([s]) => s === 'heavy').length;
    expect(beats).toBe(Math.floor(SUSPENSE_MS / HEARTBEAT_MS));
    // ...and the heartbeat stops once the button is ready.
    await wait(HEARTBEAT_MS * 3);
    expect((Haptics.impactAsync as jest.Mock).mock.calls.filter(([s]) => s === 'heavy').length).toBe(beats);
  });

  it('celebrates the winner: fanfare, success vibration, confetti, and numbers counting up', async () => {
    await playToReveal('a');
    await press('Next');
    await press('Next');
    await wait(SUSPENSE_MS);
    (Haptics.notificationAsync as jest.Mock).mockClear();
    await press('Reveal!');

    expect(await screen.findByText('Ana wins!')).toBeOnTheScreen();
    expect(playedSounds().at(-1)).toBe('win');
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
    expect(screen.getByTestId('confetti')).toBeOnTheScreen();

    // The numbers start at 0 and settle on the real split.
    expect(screen.getAllByText('0%')).toHaveLength(2);
    await wait(SETTLE_MS + 100);
    expect(screen.getByText('55%')).toBeOnTheScreen();
    expect(screen.getByText('45%')).toBeOnTheScreen();
  });

  it('plays the friendly chime for a tie', async () => {
    await playToReveal('draw');
    await press('Next');
    await press('Next');
    await wait(SUSPENSE_MS);
    await press('Reveal!');
    expect(await screen.findByText("It's a tie!")).toBeOnTheScreen();
    expect(playedSounds().at(-1)).toBe('tie');
  });

  it('plays the ticket sparkle and shows confetti when a ticket is unlocked', async () => {
    useCoupleStore.setState({ progress: { a: 2, b: 0 } });
    await playToReveal('a');
    await press('Next');
    await press('Next');
    await wait(SUSPENSE_MS);
    await press('Reveal!');
    await press('Continue');
    expect(await screen.findByText('Ticket unlocked!')).toBeOnTheScreen();
    expect(playedSounds().at(-1)).toBe('ticket');
    expect(screen.getByTestId('confetti')).toBeOnTheScreen();
  });

  it('stays silent and still when sound and vibration are switched off', async () => {
    useSettingsStore.setState({ soundOn: false, hapticsOn: false });
    await playToReveal('a');
    await press('Next');
    await press('Next');
    await wait(SUSPENSE_MS);
    await press('Reveal!');
    expect(await screen.findByText('Ana wins!')).toBeOnTheScreen();
    expect(playedSounds()).toEqual([]);
    expect(Haptics.impactAsync).not.toHaveBeenCalled();
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });
});
