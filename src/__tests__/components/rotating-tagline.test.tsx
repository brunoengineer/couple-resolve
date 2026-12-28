import { act, render, screen } from '@testing-library/react-native';

import { RotatingTagline, taglineDuration, TAGLINE_MAX_MS, TAGLINE_MIN_MS } from '@/components/rotating-tagline';
import en from '@/i18n/en.json';
import ptBR from '@/i18n/pt-BR.json';

const LINES = ['First joke', 'Second joke', 'Third joke'];

describe('RotatingTagline', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const next = async () =>
    act(async () => {
      jest.advanceTimersByTime(TAGLINE_MAX_MS);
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

  it('gives each line time to be read: longer lines stay longer, within 7–13 s', () => {
    expect(taglineDuration('Short one.')).toBe(TAGLINE_MIN_MS);
    expect(taglineDuration('x'.repeat(1000))).toBe(TAGLINE_MAX_MS);
    const short = 'Being right is free. The consequences are not.';
    const long = 'A happy relationship is built on trust, communication and occasionally pretending you didn\'t hear that.';
    expect(taglineDuration(long)).toBeGreaterThan(taglineDuration(short));
    for (const line of en.home.taglines) {
      expect(taglineDuration(line)).toBeGreaterThanOrEqual(7000);
      expect(taglineDuration(line)).toBeLessThanOrEqual(13_000);
    }
  });

  it('switches a short line after its own, shorter time', async () => {
    await render(<RotatingTagline lines={['Short joke', 'Next joke']} startAt={0} />);
    await act(async () => {
      jest.advanceTimersByTime(TAGLINE_MIN_MS - 500);
    });
    expect(screen.getByText('Short joke')).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(600);
    });
    expect(screen.getByText('Next joke')).toBeOnTheScreen();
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
