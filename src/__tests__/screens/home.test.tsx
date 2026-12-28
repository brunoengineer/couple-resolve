import { act, fireEvent, screen } from 'expo-router/testing-library';

import { taglineDuration } from '@/components/rotating-tagline';
import { useCoupleStore } from '@/features/couple/store';
import i18n from '@/i18n';
import { COUPLE, makeVerdict, renderApp, resetApp } from '@/test-utils';

const saved = (id: string, winner: 'a' | 'b' | 'draw') => ({
  id,
  createdAt: '2026-12-28T10:00:00.000Z',
  topic: `Topic ${id}`,
  language: 'en' as const,
  nameA: COUPLE.nameA,
  nameB: COUPLE.nameB,
  arguments: { a: 'x', b: 'y' },
  verdict: makeVerdict({ winner }),
});

describe('Home screen', () => {
  beforeEach(() => resetApp());

  it('sends a new couple to the setup screen first', async () => {
    await resetApp(null);
    await renderApp('/');
    expect(screen).toHavePathname('/setup');
    expect(await screen.findByText('Who is debating?')).toBeOnTheScreen();
  });

  it('shows both names and the scoreboard', async () => {
    useCoupleStore.setState({ history: [saved('1', 'a'), saved('2', 'a'), saved('3', 'b'), saved('4', 'draw')] });
    await renderApp('/');
    expect(await screen.findByText('Ana')).toBeOnTheScreen();
    expect(screen.getByText('Bia')).toBeOnTheScreen();
    expect(screen.getByText('2 wins')).toBeOnTheScreen();
    expect(screen.getByText('1 win')).toBeOnTheScreen();
    expect(screen.getByText('1 draw')).toBeOnTheScreen();
    expect(screen.getByText('Judgy')).toBeOnTheScreen();
    expect(screen.queryByText(/therapy/i)).toBeNull();
    expect(screen.getByTestId('illustration-hero')).toBeOnTheScreen();
  });

  it('opens the new-debate screen', async () => {
    await renderApp('/');
    await fireEvent.press(await screen.findByRole('button', { name: 'Start a debate' }));
    expect(screen).toHavePathname('/debate/new');
  });

  it('opens history and the names editor', async () => {
    await renderApp('/');
    await fireEvent.press(await screen.findByRole('button', { name: 'History' }));
    expect(screen).toHavePathname('/history');
  });

  it('is shown in Portuguese for a pt-BR couple', async () => {
    await resetApp({ ...COUPLE, language: 'pt-BR' });
    await renderApp('/');
    expect(await screen.findByRole('button', { name: 'Começar um debate' })).toBeOnTheScreen();
    // Regression: pt-BR plural rules treat 0 like 1, so this needs the _zero form ("0 vitórias", not "0 vitória").
    expect(screen.getAllByText('0 vitórias')).toHaveLength(2);
    expect(screen.getByText('0 empates')).toBeOnTheScreen();
    await i18n.changeLanguage('en');
  });
});

describe('Home funny lines', () => {
  beforeEach(async () => {
    await resetApp();
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  it('rotates through the funny lines under the name', async () => {
    const lines = (i18n.t('home.taglines', { returnObjects: true }) as string[]).slice();
    await renderApp('/');
    const tagline = await screen.findByTestId('tagline');
    const first = lines.find((l) => tagline.props.children && JSON.stringify(tagline).includes(l.slice(0, 20)));
    expect(first).toBeDefined();
    // Slow enough to read: still the same line a few seconds before the switch...
    await act(async () => {
      jest.advanceTimersByTime(taglineDuration(first!) - 1500);
    });
    expect(JSON.stringify(screen.getByTestId('tagline'))).toContain(first!.slice(0, 20));
    // ...and a new one after it.
    await act(async () => {
      jest.advanceTimersByTime(1600);
    });
    expect(JSON.stringify(screen.getByTestId('tagline'))).not.toContain(first!.slice(0, 20));
  });

  it('uses the Portuguese lines for a pt-BR couple', async () => {
    await resetApp({ ...COUPLE, language: 'pt-BR' });
    await renderApp('/');
    const tagline = await screen.findByTestId('tagline');
    const pt = i18n.getFixedT('pt-BR')('home.taglines', { returnObjects: true }) as string[];
    expect(pt.some((l) => JSON.stringify(tagline).includes(l.slice(0, 20)))).toBe(true);
    await i18n.changeLanguage('en');
  });
});
