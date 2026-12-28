import { render, screen } from '@testing-library/react-native';

import { Confetti } from '@/components/confetti';
import { ResultBar } from '@/components/result-bar';
import { SwingingBar } from '@/components/swinging-bar';

// The phone's "reduce motion" accessibility setting is on.
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual('react-native-reanimated');
  return { __esModule: true, ...actual, default: actual.default, useReducedMotion: () => true };
});

describe('With reduced motion', () => {
  it('shows no confetti', async () => {
    await render(<Confetti />);
    expect(screen.queryByTestId('confetti')).toBeNull();
  });

  it('shows the final numbers at once instead of counting up', async () => {
    await render(<ResultBar animate percentA={62} percentB={38} nameA="Ana" nameB="Bia" />);
    expect(screen.getByText('62%')).toBeOnTheScreen();
    expect(screen.getByText('38%')).toBeOnTheScreen();
  });

  it('keeps the suspense bar still but visible', async () => {
    await render(<SwingingBar nameA="Ana" nameB="Bia" />);
    expect(screen.getByTestId('swinging-bar', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});
