import { act, renderHook } from '@testing-library/react-native';
import { Appearance } from 'react-native';

import { useColorScheme } from '@/hooks/use-color-scheme.web';

describe('useColorScheme (web)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns the current scheme and updates when it changes', async () => {
    let listener: (() => void) | undefined;
    const remove = jest.fn();
    jest.spyOn(Appearance, 'addChangeListener').mockImplementation((cb) => {
      listener = cb as () => void;
      return { remove };
    });
    const getScheme = jest.spyOn(Appearance, 'getColorScheme').mockReturnValue('light');

    const { result, unmount } = await renderHook(() => useColorScheme());
    expect(result.current).toBe('light');

    getScheme.mockReturnValue('dark');
    await act(async () => listener?.());
    expect(result.current).toBe('dark');

    await unmount();
    expect(remove).toHaveBeenCalled();
  });
});
