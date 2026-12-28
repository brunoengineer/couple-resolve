import { fireEvent, screen } from 'expo-router/testing-library';

import { useCoupleStore } from '@/features/couple/store';
import i18n from '@/i18n';
import { makeVerdict, renderApp, resetApp } from '@/test-utils';

describe('Setup screen', () => {
  beforeEach(() => resetApp(null));
  afterEach(() => i18n.changeLanguage('en'));

  it('saves the couple and opens Home', async () => {
    await renderApp('/');
    await fireEvent.changeText(await screen.findByLabelText("First partner's name"), '  Ana ');
    await fireEvent.changeText(screen.getByLabelText("Second partner's name"), 'Bia');
    await fireEvent.press(screen.getByRole('button', { name: 'English' }));
    await fireEvent.press(screen.getByRole('button', { name: "Let's go" }));

    expect(useCoupleStore.getState().couple).toEqual({ nameA: 'Ana', nameB: 'Bia', language: 'en' });
    expect(screen).toHavePathname('/');
    expect(await screen.findByText('Scoreboard')).toBeOnTheScreen();
  });

  it.each([
    ['both empty', '', ''],
    ['one empty', 'Ana', '  '],
    ['the same name twice', 'Ana', 'ana'],
  ])('refuses %s', async (_case, a, b) => {
    await renderApp('/setup');
    await fireEvent.changeText(await screen.findByLabelText("First partner's name"), a);
    await fireEvent.changeText(screen.getByLabelText("Second partner's name"), b);
    await fireEvent.press(screen.getByRole('button', { name: "Let's go" }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter two different names.');
    expect(useCoupleStore.getState().couple).toBeNull();
  });

  it('switches the whole app to Portuguese when chosen', async () => {
    await renderApp('/setup');
    await fireEvent.press(await screen.findByRole('button', { name: 'Português' }));
    expect(await screen.findByText('Quem vai debater?')).toBeOnTheScreen();
  });

  it('edits existing names', async () => {
    await resetApp({ nameA: 'Ana', nameB: 'Bia', language: 'en' });
    await renderApp('/setup');
    const first = await screen.findByLabelText("First partner's name");
    expect(first).toHaveDisplayValue('Ana');
    await fireEvent.changeText(first, 'Carla');
    await fireEvent.press(screen.getByRole('button', { name: "Let's go" }));
    expect(useCoupleStore.getState().couple?.nameA).toBe('Carla');
  });
});

describe('History screen', () => {
  beforeEach(() => resetApp());

  it('shows an empty state', async () => {
    await renderApp('/history');
    expect(await screen.findByText('No debates yet. Start your first one!')).toBeOnTheScreen();
    expect(screen.getByTestId('illustration-empty-history')).toBeOnTheScreen();
  });

  it('lists past debates with their outcome and bar', async () => {
    useCoupleStore.setState({
      history: [
        {
          id: 'd2',
          createdAt: '2026-12-28T10:00:00.000Z',
          topic: 'Beach or mountains?',
          language: 'en',
          nameA: 'Ana',
          nameB: 'Bia',
          arguments: { a: 'x', b: 'y' },
          verdict: makeVerdict({ winner: 'b', percentA: 40, percentB: 60 }),
        },
        {
          id: 'd1',
          createdAt: '2026-12-27T10:00:00.000Z',
          topic: 'Pizza or sushi?',
          language: 'en',
          nameA: 'Ana',
          nameB: 'Bia',
          arguments: { a: 'x', b: 'y' },
          verdict: makeVerdict({ winner: 'draw', percentA: 50, percentB: 50 }),
        },
      ],
    });
    await renderApp('/history');
    expect(await screen.findByText('Beach or mountains?')).toBeOnTheScreen();
    expect(screen.getByText(/Bia won/)).toBeOnTheScreen();
    expect(screen.getByText(/Draw/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Ana 40%, Bia 60%')).toBeOnTheScreen();
  });

  it('goes back home', async () => {
    await renderApp('/history');
    await fireEvent.press(await screen.findByRole('button', { name: 'Back' }));
    expect(screen).toHavePathname('/');
  });
});
