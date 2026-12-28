import { render, screen } from '@testing-library/react-native';

import { Illustration, type IllustrationName } from '@/components/illustration';

const ALL: IllustrationName[] = [
  'hero',
  'handoff',
  'judging',
  'jury',
  'suspense',
  'winner-a',
  'winner-b',
  'tie',
  'empty-history',
  'fight',
  'ticket-a',
  'ticket-b',
];

describe('Illustration', () => {
  it.each(ALL)('renders "%s" from a bundled image', async (name) => {
    await render(<Illustration name={name} />);
    expect(screen.getByTestId(`illustration-${name}`)).toBeOnTheScreen();
  });

  it('is decorative, so screen readers skip it', async () => {
    await render(<Illustration name="hero" />);
    expect(screen.queryByRole('image')).toBeNull();
  });
});
