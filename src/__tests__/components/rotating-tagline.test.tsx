import { act, render, screen } from '@testing-library/react-native';

import { RotatingTagline, TAGLINE_MS } from '@/components/rotating-tagline';
import en from '@/i18n/en.json';
import ptBR from '@/i18n/pt-BR.json';

const LINES = ['First joke', 'Second joke', 'Third joke'];

describe('RotatingTagline', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const next = async () =>
    act(async () => {
      jest.advanceTimersByTime(TAGLINE_MS);
    });

  it('shows one line, then the next every few seconds, and wraps around', async () => {
    await render(<RotatingTagline lines={LINES} startAt={1} />);
    expect(screen.getByText('Second joke')).toBeOnTheScreen();
    await next();
    expect(screen.getByText('Third joke')).toBeOnTheScreen();
    await next();
    expect(screen.getByText('First joke')).toBeOnTheScreen();
  });

  it('starts at a random line when none is given', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.99);
    await render(<RotatingTagline lines={LINES} />);
    expect(screen.getByText('Third joke')).toBeOnTheScreen();
    jest.restoreAllMocks();
  });

  it('stays on a single line when there is only one', async () => {
    await render(<RotatingTagline lines={['Only joke']} />);
    await next();
    expect(screen.getByText('Only joke')).toBeOnTheScreen();
  });

  it('changes slowly enough to read (about 20 s per line)', () => {
    expect(TAGLINE_MS).toBeGreaterThanOrEqual(18_000);
  });

  it('has plenty of funny lines in both languages, including the originals', () => {
    expect(en.home.taglines.length).toBeGreaterThanOrEqual(60);
    expect(ptBR.home.taglines).toHaveLength(en.home.taglines.length);
    expect(en.home.taglines).toEqual(
      expect.arrayContaining([
        expect.stringContaining("David's last words"),
        expect.stringContaining('Sara'),
        expect.stringContaining('7 business years'),
        expect.stringContaining('100% afraid of your partner'),
      ]),
    );
  });
});
