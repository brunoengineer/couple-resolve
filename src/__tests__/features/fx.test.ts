import { act, renderHook } from '@testing-library/react-native';
import { createAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

import { buzz, playSound, stopSound } from '@/features/fx';
import { useCountUp } from '@/features/fx/use-count-up';
import { useSettingsStore } from '@/features/settings/store';
import { clearEffects, playedSounds } from '@/test-utils';

beforeEach(() => {
  useSettingsStore.setState({ soundOn: true, hapticsOn: true });
  clearEffects();
});

describe('playSound', () => {
  it('plays the named sound from the start', () => {
    playSound('win');
    playSound('pop');
    expect(playedSounds()).toEqual(['win', 'pop']);
  });

  it('loads each sound once and replays it', () => {
    const before = (createAudioPlayer as jest.Mock).mock.calls.length;
    playSound('tie');
    playSound('tie');
    const created = (createAudioPlayer as jest.Mock).mock.calls.length - before;
    expect(created).toBeLessThanOrEqual(1);
    expect(playedSounds()).toEqual(['tie', 'tie']);
  });

  it('stays quiet when sound effects are off', () => {
    useSettingsStore.setState({ soundOn: false });
    playSound('win');
    expect(playedSounds()).toEqual([]);
  });

  it('never throws when the device cannot play audio', () => {
    (createAudioPlayer as jest.Mock).mockImplementationOnce(() => {
      throw new Error('no audio');
    });
    expect(() => playSound('ticket')).not.toThrow();
    expect(() => stopSound('ticket')).not.toThrow();
  });
});

describe('buzz', () => {
  it('maps kinds to haptic styles', () => {
    buzz('tap');
    buzz('beat');
    buzz('success');
    expect(Haptics.impactAsync).toHaveBeenNthCalledWith(1, 'light');
    expect(Haptics.impactAsync).toHaveBeenNthCalledWith(2, 'heavy');
    expect(Haptics.notificationAsync).toHaveBeenCalledWith('success');
  });

  it('does nothing when vibration is off', () => {
    useSettingsStore.setState({ hapticsOn: false });
    buzz('success');
    expect(Haptics.notificationAsync).not.toHaveBeenCalled();
  });
});

describe('useCountUp', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('counts from 0 up to the exact target', async () => {
    const { result } = await renderHook(() => useCountUp(55, 400));
    expect(result.current).toBe(0);
    await act(async () => {
      jest.advanceTimersByTime(200);
    });
    expect(result.current).toBeGreaterThan(0);
    expect(result.current).toBeLessThan(55);
    await act(async () => {
      jest.advanceTimersByTime(400);
    });
    expect(result.current).toBe(55);
  });

  it('shows the target at once when disabled (reduced motion)', async () => {
    const { result } = await renderHook(() => useCountUp(45, 400, false));
    expect(result.current).toBe(45);
  });
});
